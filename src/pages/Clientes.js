import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { cores } from '../lib/tema'

const URL_STORAGE = 'https://sdqslzpfbazehqcvibjy.supabase.co/storage/v1/object/comprovantes-mae/'

const STATUS_INFO = {
  aguardando_emissao:      { label: 'Aguardando emissão', cor: '#b45309', bg: 'rgba(251,191,36,.12)', icon: '⏳' },
  emitido:                 { label: 'Emitido', cor: '#2563eb', bg: 'rgba(96,165,250,.12)', icon: '📨' },
  assinado:                { label: 'Assinado', cor: '#15803d', bg: 'rgba(52,211,153,.14)', icon: '🏆' },
  aguardando_pos_venda:    { label: 'Assinou — pós-venda vai ligar', cor: '#2563eb', bg: 'rgba(96,165,250,.12)', icon: '📞' },
  em_contato_pos_venda:    { label: 'Pós-venda em contato', cor: '#b45309', bg: 'rgba(251,191,36,.12)', icon: '📞' },
  validado_pos_venda:      { label: 'Validado pós-venda', cor: '#15803d', bg: 'rgba(52,211,153,.14)', icon: '✓' },
  barrado_pos_venda:       { label: 'Barrado pós-venda', cor: '#dc2626', bg: 'rgba(248,113,113,.14)', icon: '❌' },
  em_validacao:            { label: 'Em validação', cor: '#15803d', bg: 'rgba(52,211,153,.14)', icon: '🔍' },
  validado:                { label: 'Validado', cor: '#15803d', bg: 'rgba(52,211,153,.14)', icon: '✅' },
  entregue:                { label: 'Entregue', cor: '#2563eb', bg: 'rgba(96,165,250,.12)', icon: '📦' },
  devolvido_correcao_doc:  { label: 'Devolvido — corrigir doc', cor: '#dc2626', bg: 'rgba(248,113,113,.14)', icon: '⚠️' },
  devolvido_reemissao:     { label: 'Devolvido — reemitir', cor: '#dc2626', bg: 'rgba(248,113,113,.14)', icon: '⚠️' },
  expirado:                { label: 'Expirou', cor: '#dc2626', bg: 'rgba(248,113,113,.14)', icon: '⌛' },
  cancelado:               { label: 'Cancelado', cor: '#475569', bg: 'rgba(15,23,42,.07)', icon: '❌' },
  aguardando_revisao_ia:   { label: 'Aguardando revisão IA', cor: '#7c3aed', bg: 'rgba(167,139,250,.14)', icon: '🤖' },
}

const PRODUTO_ESTILO = {
  'Maternidade': { cor: '#db2777', bg: 'rgba(244,114,182,.12)', label: 'Maternidade' },
  'Maternidade Mãe': { cor: '#b45309', bg: 'rgba(251,191,36,.12)', label: 'Maternidade Mãe' },
  'Gestante até 5 meses': { cor: '#2563eb', bg: 'rgba(96,165,250,.12)', label: 'Gestante até 5 meses' },
  'Pensão por Morte': { cor: '#475569', bg: 'rgba(15,23,42,.07)', label: 'Pensão por Morte' },
  'BPC': { cor: '#15803d', bg: 'rgba(52,211,153,.14)', label: 'BPC' },
  'Auxilio Acidente': { cor: '#b45309', bg: 'rgba(251,191,36,.12)', label: 'Auxílio Acidente' },
}

const DOC_LABELS = {
  rg_frente: '🆔 RG frente',
  rg_verso: '🆔 RG verso',
  comprovante_1: '📄 Comprovante 1',
  comprovante_2: '📄 Comprovante 2',
  comprovante_endereco: '🏠 Comp. endereço',
  comprovante_residencia: '🏠 Comp. residência',
  comprovante_gravidez: '🤰 Comp. gravidez/DPP',
  certidao_nascimento_bebe: '👶 Certidão nascimento',
  comprovante_bolsa_1: '🩷 Bolsa Família 1',
  comprovante_bolsa_2: '🩷 Bolsa Família 2',
  comprovante_bolsa_3: '🩷 Bolsa Família 3',
  cartao_sus: '💳 Cartão SUS',
  ctps_digital: '📘 CTPS digital',
  extrato_fgts: '💰 Extrato FGTS',
  outros: '📎 Outros',
  certidao_obito_frente: '📜 Óbito (frente)',
  certidao_obito_verso: '📜 Óbito (verso)',
  certidao_casamento_frente: '💍 Casamento (frente)',
  certidao_casamento_verso: '💍 Casamento (verso)',
  rgs_filhos: '👨‍👩‍👧 RGs dos filhos',
  rg_responsavel_legal_frente: '🆔 RG resp. legal (frente)',
  rg_responsavel_legal_verso: '🆔 RG resp. legal (verso)',
}

// 04/09 — CORRECAO. Este mapa listava chaves que ninguem grava
// (comprovante_residencia, comprovante_bolsa_*, cartao_sus, certidao_nascimento_bebe)
// e OMITIA justamente as que todo mundo grava (comprovante_1, comprovante_2,
// comprovante_endereco). Resultado medido no banco em 04/09: 8.574 arquivos
// anexados invisiveis nesta tela — 100% dos clientes de Maternidade (3.967),
// Gestante (617) e Maternidade Mae (340). O contador "x/y" e o filtro
// "so com documentos" erravam pelo mesmo motivo.
//
// A raiz: existem DUAS convencoes de nome no banco.
//   - tela Novo Cliente (humano) grava comprovante_1 / comprovante_2 / comprovante_endereco
//   - 🤖 IA Atendimento grava comprovante_1 + comprovante_gravidez, nunca comprovante_2
// A lista abaixo cobre as duas, e o que sobrar aparece mesmo assim (ver chavesDe).
// Referencia do que ja estava certo: components/FichaCliente.js (31/08).
const DOCS_POR_PRODUTO = {
  'Maternidade': ['rg_frente', 'rg_verso', 'comprovante_1', 'comprovante_2', 'comprovante_endereco', 'comprovante_gravidez', 'outros'],
  // CTPS digital e FGTS entraram como obrigatorios em 31/08
  'Maternidade Mãe': ['rg_frente', 'rg_verso', 'comprovante_1', 'comprovante_2', 'comprovante_endereco', 'ctps_digital', 'extrato_fgts', 'outros'],
  'Gestante até 5 meses': ['rg_frente', 'rg_verso', 'comprovante_1', 'comprovante_2', 'comprovante_endereco', 'comprovante_gravidez', 'outros'],
  // Pensao por Morte ja estava correto (0 arquivos invisiveis na conferencia de 04/09)
  'Pensão por Morte': ['rg_frente', 'rg_verso', 'certidao_obito_frente', 'certidao_obito_verso', 'certidao_casamento_frente', 'certidao_casamento_verso', 'rgs_filhos', 'rg_responsavel_legal_frente', 'rg_responsavel_legal_verso', 'comprovante_residencia', 'outros'],
}

const DOCS_BASE = ['rg_frente', 'rg_verso', 'comprovante_1', 'comprovante_2', 'comprovante_endereco']

const PERIODOS = [
  { chave: 'todos', label: 'Todo o período' },
  { chave: '30', label: 'Últimos 30 dias' },
  { chave: '90', label: 'Últimos 90 dias' },
  { chave: '180', label: 'Últimos 6 meses' },
]

// Os slots do produto MAIS qualquer chave que exista de fato no cliente e nao
// esteja na lista. E isso que impede o bug de voltar: se a IA, o n8n ou uma tela
// nova passarem a gravar uma chave que ninguem previu aqui, ela aparece do mesmo
// jeito em vez de sumir em silencio.
function chavesDe(produto, docs) {
  const base = DOCS_POR_PRODUTO[produto] || DOCS_BASE
  if (!docs) return base
  const extras = Object.keys(docs).filter(k => docs[k] && !base.includes(k))
  return extras.length ? [...base, ...extras] : base
}

// 08/09 — advogado para quem o cliente com link de assinatura foi direcionado.
// Caminho: clientes.contrato_producao_id -> contratos_producao.advogado_id -> advogados.
// Medido em 08/09: 3.698 de 3.706 clientes com link resolvem o advogado por aqui (99,8%).
// O lote tambem tem advogado_id, mas cobre menos (3.689) e nao acrescenta nenhum caso
// que o contrato ja nao resolva — por isso uma fonte so, sem fallback que confunda.
//
// 25/09 (Bruno) — agora PRECISA de fallback, e o motivo e novo. Quando o cliente
// e barrado ou cancelado, o backend zera clientes.contrato_producao_id (e certo:
// e isso que desliga o cliente do lote e impede o sincronizador de pega-lo de
// novo). So que o caminho acima passa por esse ponteiro — ele arrebenta no meio
// e o nome some, mesmo com o advogado gravado ali no proprio cadastro.
// Medido em 25/09: 1.019 cadastros nessa situacao (777 barrado_pos_venda, que e
// 100% dos barrados, e 242 cancelados).
// O contrato continua sendo a fonte preferida — so cai pro campo do cliente
// quando o contrato nao responde.
function advogadoDe(c) {
  const cp = c?.contratos_producao
  const doContrato = Array.isArray(cp) ? cp[0]?.advogados : cp?.advogados
  const a = (doContrato && doContrato.nome_completo) ? doContrato : c?.advogados
  if (!a || !a.nome_completo) return null
  return {
    nome: a.nome_completo,
    oab: a.oab || null,
    uf: a.estado || null,
    cidade: a.cidade || null,
  }
}

function tempoRelativo(dt) {
  if (!dt) return ''
  const ms = Date.now() - new Date(dt).getTime()
  const min = Math.floor(ms / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min}min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h}h`
  const d = Math.floor(h / 24)
  if (d < 30) return `há ${d}d`
  return new Date(dt).toLocaleDateString('pt-BR')
}

function formatarDataBr(dt) {
  if (!dt) return '—'
  const d = new Date(dt.includes('T') ? dt : dt + 'T12:00:00')
  if (isNaN(d.getTime())) return dt
  return d.toLocaleDateString('pt-BR')
}

function Campo({ label, valor, cor }) {
  if (valor === undefined || valor === null || valor === '') return null
  return (
    <div style={{ fontSize: 13, color: cor || '#334155', minWidth: 0 }}>
      <div style={{ color: cores.suave, fontSize: 11, marginBottom: 1 }}>{label}</div>
      <div style={{ wordBreak: 'break-word' }}>{valor}</div>
    </div>
  )
}

function SubstituirDocumento({ label, url, clienteId, chave, onSalvarDoc }) {
  const [enviando, setEnviando] = useState(false)
  const inputRef = useRef(null)

  async function trocar(file) {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { alert('Arquivo muito grande (máx 10MB)'); return }
    const tipos = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
    if (!tipos.includes(file.type)) { alert('Use JPG, PNG ou PDF'); return }
    setEnviando(true)
    try {
      const ext = file.name.split('.').pop().toLowerCase()
      const nome = `${clienteId}/${chave}_${Date.now()}.${ext}`
      const { error: eUp } = await supabase.storage.from('documentos-clientes').upload(nome, file, { upsert: true, contentType: file.type })
      if (eUp) throw new Error(eUp.message)
      const { data: pub } = supabase.storage.from('documentos-clientes').getPublicUrl(nome)
      await onSalvarDoc(clienteId, chave, pub.publicUrl)
    } catch (e) {
      alert('Erro ao subir documento: ' + (e.message || e))
    }
    setEnviando(false)
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7, fontSize: 12 }}>
      <span style={{ color: cores.suave, minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      {url ? (
        <>
          <a href={url} target="_blank" rel="noreferrer" style={{ color: '#15803d', textDecoration: 'underline', whiteSpace: 'nowrap' }}>✓ ver</a>
          <button onClick={() => inputRef.current?.click()} disabled={enviando}
            style={{ background: 'none', border: 'none', color: '#2563eb', cursor: enviando ? 'wait' : 'pointer', fontSize: 11, textDecoration: 'underline', whiteSpace: 'nowrap' }}>
            {enviando ? '⏳ subindo...' : '🔄 substituir'}
          </button>
        </>
      ) : (
        <button onClick={() => inputRef.current?.click()} disabled={enviando}
          style={{ background: 'rgba(96,165,250,.12)', border: '1px solid rgba(96,165,250,.30)', color: '#2563eb', borderRadius: 6, padding: '3px 8px', cursor: enviando ? 'wait' : 'pointer', fontSize: 11, whiteSpace: 'nowrap' }}>
          {enviando ? '⏳ subindo...' : '➕ anexar'}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp,application/pdf" style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) trocar(f) }} />
    </div>
  )
}

function DetalhesModal({ c, prints, onClose, onSalvarDoc }) {
  if (!c) return null
  const info = STATUS_INFO[c.status] || { cor: '#5b6b84', bg: 'rgba(15,23,42,.07)', label: c.status, icon: '' }
  const prod = PRODUTO_ESTILO[c.produto] || { cor: '#5b6b84', bg: 'rgba(15,23,42,.07)', label: c.produto }
  const docs = c.documentos || {}
  const chaves = chavesDe(c.produto, docs)
  const anexados = chaves.filter(k => docs[k])
  const printsCli = prints[c.id] || []
  const temPrints = printsCli.some(p => p.gerid || p.cnis)
  const endereco = [c.rua, c.numero, c.bairro].filter(Boolean).join(', ') || c.endereco || ''
  const adv = advogadoDe(c)
  const dadosProd = c.dados_produto && typeof c.dados_produto === 'object' ? c.dados_produto : {}
  const refsCli = (Array.isArray(c.contatos_referencia) ? c.contatos_referencia : []).filter(r => r && (r.nome || r.telefone))
  const LABELS_DADOS = {
    data_nascimento_bebe: '👶 Nascimento do bebê',
    ja_trabalhou_clt: '💼 Já trabalhou CLT',
    trabalhava_no_nascimento: '💼 Trabalhava no nascimento',
    nome_mae: '👩 Mãe',
    cpf_mae: '🪪 CPF da mãe',
    data_nascimento_mae: '🎂 Nascimento da mãe',
    nome_pai: '👨 Pai',
    cpf_pai: '🪪 CPF do pai',
    nome_conjuge: '💍 Cônjuge',
    quantidade_filhos: '👨‍👩‍👧 Filhos',
  }

  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  const badge = (cor, bg, txt) => (
    <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 10, fontSize: 11, fontWeight: 500, color: cor, background: bg, whiteSpace: 'nowrap' }}>{txt}</span>
  )

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(6,10,18,.72)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: cores.card, border: `1px solid ${cores.cardBorda}`, borderRadius: 16, maxWidth: 780, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: '1.25rem', boxShadow: '0 20px 60px rgba(0,0,0,.5)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: cores.texto }}>{c.nome}</div>
            <div style={{ fontSize: 12.5, color: cores.suave, marginTop: 2 }}>{c.cpf} · {c.telefone}</div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {badge(prod.cor, prod.bg, prod.label)}
            {badge(info.cor, info.bg, `${info.icon} ${info.label}`)}
          </div>
        </div>

        <div style={{ fontSize: 11, fontWeight: 700, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em', margin: '6px 0 8px' }}>👤 Informações do cliente</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px 16px' }}>
          <Campo label="CPF" valor={c.cpf} />
          <Campo label="Telefone" valor={c.telefone} />
          <Campo label="E-mail" valor={c.email} />
          <Campo label="NIS" valor={c.nis} />
          <Campo label="Data do cadastro" valor={formatarDataBr(c.created_at)} />
          <Campo label="Vendedor" valor={c.profiles?.nome} />
          <Campo label="Parto previsto" valor={formatarDataBr(c.data_prevista_parto)} />
          <Campo label="Produto" valor={prod.label} />
          {endereco && (
            <div style={{ gridColumn: '1 / -1' }}>
              <Campo label="Endereço" valor={endereco} />
            </div>
          )}
          <Campo label="Cidade/UF" valor={[c.cidade, c.uf].filter(Boolean).join('/')} />
          <Campo label="CEP" valor={c.cep} />
          {(adv || c.link_assinatura) && (
            <div style={{ gridColumn: '1 / -1' }}>
              <Campo
                label="⚖️ Advogado do contrato"
                cor={adv ? '#7c3aed' : cores.suave}
                valor={adv
                  ? [adv.nome, adv.oab ? `OAB ${adv.oab}${adv.uf ? '/' + adv.uf : ''}` : null, adv.cidade]
                      .filter(Boolean).join(' · ')
                  : 'contrato emitido, mas sem advogado registrado'} />
            </div>
          )}
        </div>

        {/* 28/10 (Bruno) — contatos de referencia (obrigatorios no Novo cliente desde 28/10) */}
        <div style={{ fontSize: 11, fontWeight: 700, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em', margin: '16px 0 8px' }}>📞 Contatos de referência</div>
        {refsCli.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px 16px' }}>
            {refsCli.map((r, i) => {
              const tel = String(r.telefone || '').replace(/\D/g, '')
              const telFmt = tel.length === 11 ? tel.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
                : tel.length === 10 ? tel.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3') : (r.telefone || '—')
              const parent = (r.parentesco === 'Outro' && r.parentesco_outro ? r.parentesco_outro : r.parentesco) || 'parentesco não informado'
              return (
                <div key={i} style={{ fontSize: 13, color: '#334155', minWidth: 0 }}>
                  <div style={{ color: cores.suave, fontSize: 11, marginBottom: 1 }}>Referência {i + 1} · {parent}</div>
                  <div style={{ wordBreak: 'break-word', fontWeight: 600 }}>{r.nome || '—'}</div>
                  <div>
                    {telFmt}
                    {tel.length >= 10 && (
                      <a href={`https://wa.me/55${tel}`} target="_blank" rel="noreferrer"
                        style={{ marginLeft: 8, fontSize: 12, color: '#16a34a', fontWeight: 600 }}>WhatsApp</a>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: cores.suave }}>Sem referências — cadastro feito antes da regra de 28/10.</div>
        )}

        {Object.keys(dadosProd).length > 0 && (
          <>
            <div style={{ fontSize: 11, fontWeight: 700, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em', margin: '16px 0 8px' }}>📋 Dados do produto</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px 16px' }}>
              {Object.entries(dadosProd).map(([k, v]) => (
                <Campo key={k} label={LABELS_DADOS[k] || k.replace(/_/g, ' ')} valor={String(v)} />
              ))}
            </div>
          </>
        )}

        {(c.observacao || c.pos_venda_observacao) && (
          <>
            <div style={{ fontSize: 11, fontWeight: 700, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em', margin: '16px 0 8px' }}>💬 Observações</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {c.observacao && <div style={{ fontSize: 12.5, color: '#334155', padding: '6px 10px', background: 'rgba(255,255,255,.04)', borderRadius: 6, fontStyle: 'italic' }}>"{c.observacao}"</div>}
              {c.pos_venda_observacao && <div style={{ fontSize: 12.5, color: '#334155', padding: '6px 10px', background: 'rgba(251,191,36,.08)', borderRadius: 6 }}>🛎️ Pós-venda: {c.pos_venda_observacao}</div>}
            </div>
          </>
        )}

        <div style={{ fontSize: 11, fontWeight: 700, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em', margin: '16px 0 8px' }}>
          📎 Documentos · {anexados.length}/{chaves.length}
        </div>
        <div>
          {chaves.map(k => (
            <SubstituirDocumento key={k} label={DOC_LABELS[k] || k} url={docs[k]} clienteId={c.id} chave={k} onSalvarDoc={onSalvarDoc} />
          ))}
        </div>

        {(temPrints || c.link_assinatura) && (
          <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {temPrints && printsCli.filter(p => p.gerid || p.cnis).map((p, i) => (
              <span key={i} style={{ display: 'inline-flex', gap: 6 }}>
                {p.gerid && (
                  <a href={URL_STORAGE + p.gerid} target="_blank" rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 12, borderRadius: 8, background: 'rgba(96,165,250,.10)', color: '#2563eb', textDecoration: 'none', border: '1px solid rgba(96,165,250,.25)' }}>
                    🖨️ Print GERID
                  </a>
                )}
                {p.cnis && (
                  <a href={URL_STORAGE + p.cnis} target="_blank" rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 12, borderRadius: 8, background: 'rgba(96,165,250,.10)', color: '#2563eb', textDecoration: 'none', border: '1px solid rgba(96,165,250,.25)' }}>
                    🖨️ Print CNIS
                  </a>
                )}
              </span>
            ))}
            {c.link_assinatura && (
              <a href={c.link_assinatura} target="_blank" rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 12, borderRadius: 8, background: 'rgba(167,139,250,.12)', color: '#7c3aed', textDecoration: 'none', border: '1px solid rgba(167,139,250,.30)' }}>
                📨 Contrato de assinatura
              </a>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18, gap: 8 }}>
          <button onClick={onClose} style={{ padding: '8px 18px', fontSize: 13, background: 'rgba(255,255,255,.06)', border: `1px solid ${cores.cardBorda}`, borderRadius: 8, cursor: 'pointer', color: cores.texto }}>
            ✕ Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// 08/09 — filtros de Periodo, Produto e Advogado viraram menu flutuante.
// Antes eram fileiras de chips ocupando ~200px de altura antes do primeiro
// cliente aparecer. Agora e uma barra de tres botoes; o painel abre por cima.
//
// Nota de implementacao: e dropdown classico (position:absolute + clique fora +
// ESC), nao a Popover API. A Popover API daria light-dismiss e camada de topo de
// graca, mas as props `popover`/`popovertarget` so viraram nativas no React 19 e
// este projeto esta no React 18.2 — usa-las aqui exigiria mexer via ref. Trinta
// linhas previsiveis valem mais que a gambiarra.
function MenuFiltro({ rotulo, icone, resumo, ativo, children, largura = 260 }) {
  const [aberto, setAberto] = useState(false)
  const caixaRef = useRef(null)

  useEffect(() => {
    if (!aberto) return
    const clicouFora = e => { if (caixaRef.current && !caixaRef.current.contains(e.target)) setAberto(false) }
    const apertouEsc = e => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', clicouFora)
    document.addEventListener('keydown', apertouEsc)
    return () => {
      document.removeEventListener('mousedown', clicouFora)
      document.removeEventListener('keydown', apertouEsc)
    }
  }, [aberto])

  return (
    <div ref={caixaRef} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setAberto(a => !a)}
        aria-expanded={aberto}
        style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '9px 13px',
          borderRadius: 10, cursor: 'pointer', fontSize: 12.5, maxWidth: 300,
          background: ativo ? 'rgba(37,99,235,.08)' : cores.card,
          border: `1px solid ${ativo ? '#2563eb' : 'rgba(15,23,42,.14)'}`,
          color: ativo ? '#1d4ed8' : cores.texto,
          fontWeight: ativo ? 600 : 500,
        }}>
        <span style={{ color: cores.suave, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em' }}>
          {icone} {rotulo}
        </span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{resumo}</span>
        <span style={{ color: cores.suave, fontSize: 10 }}>{aberto ? '▲' : '▼'}</span>
      </button>

      {aberto && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 60,
          width: largura, maxWidth: '90vw', maxHeight: 380, overflowY: 'auto',
          background: cores.card, border: '1px solid rgba(15,23,42,.14)',
          borderRadius: 12, boxShadow: '0 12px 32px rgba(15,23,42,.16)', padding: 6,
        }}
          onClick={e => { if (e.target.dataset?.fecha === '1') setAberto(false) }}>
          {children}
        </div>
      )}
    </div>
  )
}

function ItemMenu({ ativo, onClick, children, cor }) {
  return (
    <button type="button" onClick={onClick} data-fecha="1"
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        width: '100%', textAlign: 'left', padding: '9px 10px', borderRadius: 8,
        border: 'none', cursor: 'pointer', fontSize: 12.5,
        background: ativo ? 'rgba(37,99,235,.10)' : 'transparent',
        color: ativo ? '#1d4ed8' : (cor || cores.texto),
        fontWeight: ativo ? 600 : 500,
      }}
      onMouseEnter={e => { if (!ativo) e.currentTarget.style.background = 'rgba(15,23,42,.05)' }}
      onMouseLeave={e => { if (!ativo) e.currentTarget.style.background = 'transparent' }}>
      {children}
    </button>
  )
}

export default function Clientes() {
  const { profile } = useAuth()
  const [clientes, setClientes] = useState([])
  const [prints, setPrints] = useState({})
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [periodo, setPeriodo] = useState('todos')
  const [total, setTotal] = useState(0)
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroProduto, setFiltroProduto] = useState('todos')
  const [filtroAdvogado, setFiltroAdvogado] = useState('todos')
  const [buscaAdvogado, setBuscaAdvogado] = useState('')
  const [soDocumentos, setSoDocumentos] = useState(false)
  const [selecionado, setSelecionado] = useState(null)
  const [limite, setLimite] = useState(80)
  const carregouRef = useRef(false)

  const periodoRef = useRef(periodo)
  periodoRef.current = periodo

  const fetchTudo = useCallback(async () => {
    if (!carregouRef.current) setLoading(true)
    const p = periodoRef.current
    const desde = p === 'todos' ? null : new Date(Date.now() - parseInt(p, 10) * 86400000)

    let qCount = supabase.from('clientes').select('id', { count: 'exact', head: true })
    // 08/09: traz junto o advogado do contrato de assinatura. Se a RLS de
    // contratos_producao bloquear quem esta logado, o embed volta null e o resto
    // da tela segue igual — nada quebra, so nao aparece o advogado.
    // 25/09 — alem do advogado do contrato, traz o advogado gravado no proprio
    // cliente. E a unica fonte que sobra para barrado/cancelado, que perdem o
    // contrato_producao_id (ver advogadoDe). Embed a mais, nenhuma query a mais.
    let q = supabase.from('clientes').select(
      '*, profiles!clientes_vendedor_operador_id_fkey(nome),' +
      ' advogados!clientes_advogado_id_fkey(nome_completo, oab, cidade, estado),' +
      ' contratos_producao!clientes_contrato_producao_id_fkey(status, data_assinatura, advogados(nome_completo, oab, cidade, estado))'
    )
    if (desde) {
      qCount = qCount.gte('created_at', desde.toISOString())
      q = q.gte('created_at', desde.toISOString())
    }
    const { count } = await qCount
    setTotal(count || 0)

    // Carrega TODOS os clientes do período em blocos (Supabase limita a 1000 por consulta)
    const todos = []
    const TAM = 1000
    let from = 0
    for (;;) {
      const { data } = await q.order('created_at', { ascending: false }).range(from, from + TAM - 1)
      todos.push(...(data || []))
      if (!data || data.length < TAM) break
      from += TAM
    }
    setClientes(todos)
    carregouRef.current = true

    const { data: ac } = await supabase
      .from('acompanhamento_mae')
      .select('cliente_id, print_gerid_url, print_cnis_url')
    const mapa = {}
    ;(ac || []).forEach(a => {
      if (!a.cliente_id) return
      if (!mapa[a.cliente_id]) mapa[a.cliente_id] = []
      if (a.print_gerid_url || a.print_cnis_url) {
        mapa[a.cliente_id].push({ gerid: a.print_gerid_url, cnis: a.print_cnis_url })
      }
    })
    setPrints(mapa)
    setLoading(false)
  }, [])

  useEffect(() => { carregouRef.current = false; setLimite(80) }, [periodo])
  useEffect(() => { fetchTudo() }, [fetchTudo, periodo])
  useEffect(() => {
    // Refresca só quando a aba está visível, pra não pesar no background
    const id = setInterval(() => {
      if (!document.hidden) fetchTudo()
    }, 60000)
    return () => clearInterval(id)
  }, [fetchTudo])

  const salvarDocumento = async (clienteId, chave, url) => {
    if (!url) return
    const cli = clientes.find(x => x.id === clienteId)
    if (!cli) return
    const novosDocs = { ...(cli.documentos || {}), [chave]: url }
    const { error } = await supabase.from('clientes').update({ documentos: novosDocs }).eq('id', clienteId)
    if (error) { alert('Erro ao salvar documento: ' + error.message); return }
    await fetchTudo()
    setSelecionado(prev => prev && prev.id === clienteId ? { ...prev, documentos: novosDocs } : prev)
  }

  const temDoc = useCallback((c) => {
    const docs = c.documentos || {}
    const anexados = chavesDe(c.produto, docs).filter(k => docs[k])
    const temPrints = (prints[c.id] || []).some(p => p.gerid || p.cnis)
    return anexados.length > 0 || temPrints || !!c.link_assinatura
  }, [prints])

  const produtos = useMemo(
    () => Array.from(new Set(clientes.map(c => c.produto).filter(Boolean))).sort(),
    [clientes]
  )
  const statuses = useMemo(
    () => Array.from(new Set(clientes.map(c => c.status).filter(Boolean))),
    [clientes]
  )
  const countsStatus = useMemo(() => {
    const m = {}
    statuses.forEach(st => { m[st] = clientes.filter(c => c.status === st).length })
    return m
  }, [clientes, statuses])

  // 08/09 — filtro por advogado. Sao ~190 advogados no cadastro, mas so alguns
  // aparecem nos clientes do periodo: a lista sai do que esta em tela, ja com a
  // contagem, e vai ordenada por volume — quem tem mais cliente aparece primeiro.
  const advogados = useMemo(() => {
    const m = new Map()
    clientes.forEach(c => {
      const a = advogadoDe(c)
      if (!a) return
      m.set(a.nome, (m.get(a.nome) || 0) + 1)
    })
    return Array.from(m.entries()).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
  }, [clientes])
  const semAdvogado = useMemo(
    () => clientes.filter(c => c.link_assinatura && !advogadoDe(c)).length,
    [clientes]
  )
  const advogadosFiltrados = useMemo(() => {
    const t = buscaAdvogado.trim().toLowerCase()
    if (!t) return advogados
    // sem acento: "gabriela moraes" acha "Gabriela Barbosa Morães"
    const limpo = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    return advogados.filter(([nome]) => limpo(nome).includes(limpo(t)))
  }, [advogados, buscaAdvogado])
  const countComDoc = useMemo(() => clientes.filter(temDoc).length, [clientes, temDoc])

  // 21/12/2026 (Bruno): achar a cliente pelo telefone ANTIGO ou pelo NOVO (o que a vendedora colocou na
  // mesa do retroativo). O banco devolve so os ids dos clientes cujo lead tem esse numero; a tela cruza
  // com a lista que ja carregou (a RLS de clientes continua valendo).
  const [idsTel, setIdsTel] = useState(() => new Set())
  useEffect(() => {
    const b = busca.trim()
    const d = b.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
    if (/[a-zA-ZÀ-ÿ]/.test(b) || d.length < 10) { setIdsTel(new Set()); return }
    let vivo = true
    const t = setTimeout(() => {
      supabase.rpc('clientes_ids_por_telefone', { p_tel: d }).then(({ data, error }) => {
        if (vivo) setIdsTel(new Set(!error && Array.isArray(data) ? data : []))
      })
    }, 400)
    return () => { vivo = false; clearTimeout(t) }
  }, [busca])

  const filtrados = useMemo(() => {
    return clientes
      .filter(c => {
        if (filtroStatus !== 'todos' && c.status !== filtroStatus) return false
        if (filtroProduto !== 'todos' && c.produto !== filtroProduto) return false
        if (filtroAdvogado !== 'todos') {
          const a = advogadoDe(c)
          if (filtroAdvogado === '__sem__') {
            // "emitiu sem advogado": so faz sentido para quem tem contrato
            if (a || !c.link_assinatura) return false
          } else if (!a || a.nome !== filtroAdvogado) return false
        }
        if (soDocumentos && !temDoc(c)) return false
        if (busca.trim()) {
          // 17/11/2026 (Bruno): nome, CPF ou telefone em QUALQUER formato. Antes, CPF com ponto/traco
          // caia na busca por nome e nao achava. Sem letra = compara so os digitos (CPF e telefone;
          // telefone com/sem 55 e com/sem o 9). Com letra = nome, sem acento, todas as palavras.
          const b = busca.trim()
          const bDig = b.replace(/\D/g, '')
          if (!/[a-zA-ZÀ-ÿ]/.test(b) && bDig.length >= 3) {
            const tira55 = d => d.replace(/^55(?=\d{10,11}$)/, '')
            const q = tira55(bDig)
            const cpfDig = (c.cpf || '').replace(/\D/g, '')
            const telDig = tira55((c.telefone || '').replace(/\D/g, ''))
            if (cpfDig.includes(bDig) || telDig.includes(q)) return true
            if (idsTel.has(c.id)) return true
            // telefone sem o 9 (ou com o 9 a mais): DDD + 8 ultimos digitos
            return q.length >= 8 && telDig.slice(-8) === q.slice(-8)
              && (q.length < 10 || telDig.slice(0, 2) === q.slice(0, 2))
          }
          const semAcento = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
          const nome = semAcento(c.nome || '')
          return semAcento(b).split(/\s+/).filter(Boolean).every(p => nome.includes(p))
        }
        return true
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }, [clientes, prints, busca, filtroStatus, filtroProduto, filtroAdvogado, soDocumentos, temDoc, idsTel])

  useEffect(() => { setLimite(80) }, [busca, filtroStatus, filtroProduto, filtroAdvogado, soDocumentos, periodo])

  const filtrosAtivos = (filtroStatus !== 'todos' ? 1 : 0) + (filtroProduto !== 'todos' ? 1 : 0)
    + (filtroAdvogado !== 'todos' ? 1 : 0) + (soDocumentos ? 1 : 0) + (busca.trim() ? 1 : 0)
  const limparFiltros = () => {
    setFiltroStatus('todos'); setFiltroProduto('todos'); setFiltroAdvogado('todos')
    setSoDocumentos(false); setBusca(''); setBuscaAdvogado('')
  }

  const visiveis = filtrados.slice(0, limite)
  const restantes = filtrados.length - visiveis.length

  const s = {
    // 08/09 — contraste. O conteudo do CRM e claro (tema.js: fundo #f2f5fa,
    // card #ffffff) mas esta tela ainda usava a paleta "Viva" do tema escuro:
    // #34d399, #60a5fa, #a78bfa, #fbbf24, #cbd5e1. Sobre branco isso da de
    // 1,6:1 a 3:1 — abaixo do minimo legivel (4,5:1). Trocado pelos tons
    // escuros equivalentes (#15803d, #2563eb, #7c3aed, #b45309, #334155),
    // todos acima de 4,5:1. O chip ativo tambem inverteu: antes pintava o
    // fundo com a cor e escrevia em #0b1220 — com cor escura ficava escuro
    // sobre escuro. Agora ativo = fundo colorido + texto branco.
    chip: (ativo, cor, bg) => ({
      padding: '6px 12px', fontSize: 12, borderRadius: 16,
      background: ativo ? cor : bg, color: ativo ? '#ffffff' : cor,
      border: `1px solid ${ativo ? cor : cor + '55'}`, cursor: 'pointer',
      fontWeight: ativo ? 600 : 500, whiteSpace: 'nowrap',
    }),
    badge: (cor, bg) => ({
      display: 'inline-block', padding: '3px 8px', borderRadius: 10, fontSize: 11,
      fontWeight: 600, color: cor, background: bg, whiteSpace: 'nowrap',
      boxShadow: `inset 0 0 0 1px ${cor}33`,
    }),
    // 08/09 — os filtros viraram um painel unico com rotulo em cada grupo.
    // Antes eram tres fileiras de chips soltas, sem dizer o que cada uma filtrava.
    painel: {
      background: cores.card, border: `1px solid ${cores.cardBorda}`,
      borderRadius: 14, padding: '14px 16px', marginBottom: 14,
    },
    grupo: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0' },
    rotulo: {
      fontSize: 10.5, fontWeight: 700, color: cores.suave, textTransform: 'uppercase',
      letterSpacing: '.06em', minWidth: 74, paddingTop: 7, flexShrink: 0,
    },
    linhaChips: { display: 'flex', flexWrap: 'wrap', gap: 7, flex: 1, minWidth: 0 },
    divisor: { height: 1, background: cores.cardBorda, opacity: .6, margin: '2px 0' },
    select: {
      padding: '7px 10px', fontSize: 12.5, borderRadius: 8, background: cores.card,
      color: cores.texto, border: `1px solid ${cores.cardBorda}`, cursor: 'pointer',
      maxWidth: 360, minWidth: 200, outline: 'none',
    },
  }

  return (
    <div>
      <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 600, color: cores.texto, marginBottom: 4 }}>📋 Clientes</div>
          <div style={{ fontSize: 13, color: cores.suave }}>
            📊 {total} cliente{total !== 1 ? 's' : ''} no período{periodo !== 'todos' ? ' selecionado' : ''} · {countComDoc} com doc{countComDoc !== 1 ? 's' : ''}
            {profile?.nome ? ` · visto por ${profile.nome}` : ''}
          </div>
        </div>
        <button onClick={fetchTudo} style={{ padding: '8px 14px', fontSize: 13, background: cores.card, border: `1px solid ${cores.cardBorda}`, borderRadius: 8, cursor: 'pointer', color: cores.texto }}>
          ↻ Atualizar
        </button>
      </div>

      <input
        style={{ width: '100%', padding: '11px 13px', fontSize: 14, border: `1px solid ${cores.cardBorda}`, borderRadius: 10, background: cores.card, outline: 'none', boxSizing: 'border-box', marginBottom: 12, color: cores.texto }}
        placeholder="🔍 Buscar por nome, CPF ou telefone..."
        value={busca} onChange={e => setBusca(e.target.value)} />

      <div style={s.painel}>
        {/* barra de menus flutuantes: Periodo, Produto, Advogado */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingBottom: 4 }}>
          <MenuFiltro rotulo="Período" icone="🗓️" largura={230}
            ativo={periodo !== 'todos'}
            resumo={(PERIODOS.find(p => p.chave === periodo) || PERIODOS[0]).label}>
            {PERIODOS.map(p => (
              <ItemMenu key={p.chave} ativo={periodo === p.chave} onClick={() => setPeriodo(p.chave)}>
                <span>{p.label}</span>
                {periodo === p.chave && <span>✓</span>}
              </ItemMenu>
            ))}
          </MenuFiltro>

          <MenuFiltro rotulo="Produto" icone="📦" largura={250}
            ativo={filtroProduto !== 'todos'}
            resumo={filtroProduto === 'todos' ? 'Todos' : (PRODUTO_ESTILO[filtroProduto]?.label || filtroProduto)}>
            <ItemMenu ativo={filtroProduto === 'todos'} onClick={() => setFiltroProduto('todos')}>
              <span>Todos os produtos</span>
              <span style={{ color: cores.suave, fontSize: 11 }}>{clientes.length}</span>
            </ItemMenu>
            {produtos.map(p => {
              const st = PRODUTO_ESTILO[p] || { cor: cores.texto, label: p }
              const n = clientes.filter(c => c.produto === p).length
              return (
                <ItemMenu key={p} ativo={filtroProduto === p} cor={st.cor} onClick={() => setFiltroProduto(p)}>
                  <span>{st.label}</span>
                  <span style={{ color: cores.suave, fontSize: 11 }}>{n}</span>
                </ItemMenu>
              )
            })}
          </MenuFiltro>

          {/* Advogado tem ~126 nomes: o menu traz busca e rolagem, coisa que a
              lista de chips nao aguentava e o select nativo nao oferece. */}
          <MenuFiltro rotulo="Advogado" icone="⚖️" largura={330}
            ativo={filtroAdvogado !== 'todos'}
            resumo={filtroAdvogado === 'todos'
              ? `Todos${advogados.length ? ` (${advogados.length})` : ''}`
              : (filtroAdvogado === '__sem__' ? 'Sem advogado registrado' : filtroAdvogado)}>
            <input autoFocus value={buscaAdvogado} onChange={e => setBuscaAdvogado(e.target.value)}
              placeholder="🔍 Buscar advogado..."
              onClick={e => e.stopPropagation()}
              style={{ width: '100%', padding: '8px 10px', fontSize: 12.5, marginBottom: 4, boxSizing: 'border-box' }} />
            <ItemMenu ativo={filtroAdvogado === 'todos'} onClick={() => { setFiltroAdvogado('todos'); setBuscaAdvogado('') }}>
              <span>Todos os advogados</span>
              <span style={{ color: cores.suave, fontSize: 11 }}>{advogados.length}</span>
            </ItemMenu>
            {semAdvogado > 0 && (
              <ItemMenu ativo={filtroAdvogado === '__sem__'} cor="#b45309"
                onClick={() => { setFiltroAdvogado('__sem__'); setBuscaAdvogado('') }}>
                <span>⚠️ Emitiu sem advogado</span>
                <span style={{ color: cores.suave, fontSize: 11 }}>{semAdvogado}</span>
              </ItemMenu>
            )}
            {advogadosFiltrados.map(([nome, n]) => (
              <ItemMenu key={nome} ativo={filtroAdvogado === nome}
                onClick={() => { setFiltroAdvogado(nome); setBuscaAdvogado('') }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nome}</span>
                <span style={{ color: cores.suave, fontSize: 11, flexShrink: 0 }}>{n}</span>
              </ItemMenu>
            ))}
            {advogados.length === 0 && (
              <div style={{ padding: '10px', fontSize: 12, color: cores.suave }}>Nenhum contrato emitido no período.</div>
            )}
            {advogados.length > 0 && advogadosFiltrados.length === 0 && (
              <div style={{ padding: '10px', fontSize: 12, color: cores.suave }}>Nenhum advogado com esse nome.</div>
            )}
          </MenuFiltro>
        </div>

        <div style={s.divisor} />

        <div style={s.grupo}>
          <div style={s.rotulo}>Status</div>
          <div style={s.linhaChips}>
            <button style={s.chip(filtroStatus === 'todos', '#2563eb', 'rgba(96,165,250,.10)')} onClick={() => setFiltroStatus('todos')}>
              Todos · {clientes.length}
            </button>
            {statuses.map(st => {
              const info = STATUS_INFO[st] || { cor: '#5b6b84', bg: 'rgba(15,23,42,.07)', label: st }
              return (
                <button key={st} style={s.chip(filtroStatus === st, info.cor, info.bg)} onClick={() => setFiltroStatus(st)}>
                  {info.icon} {info.label} · {countsStatus[st]}
                </button>
              )
            })}
          </div>
        </div>

        <div style={s.divisor} />

        <div style={{ ...s.grupo, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <button style={s.chip(soDocumentos, '#15803d', 'rgba(52,211,153,.12)')} onClick={() => setSoDocumentos(v => !v)}>
            📎 Só com documentos
          </button>
          {filtrosAtivos > 0 && (
            <button onClick={limparFiltros}
              style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: 12, cursor: 'pointer', textDecoration: 'underline', padding: '6px 2px' }}>
              limpar {filtrosAtivos} filtro{filtrosAtivos !== 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: cores.suave }}>Carregando...</div>
      ) : filtrados.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: cores.suave, background: cores.card, borderRadius: 14, border: `1px solid ${cores.cardBorda}` }}>
          <div style={{ fontSize: 14, marginBottom: filtrosAtivos ? 10 : 0 }}>
            {clientes.length === 0 ? '📭 Nenhum cliente cadastrado ainda.' : '🔍 Nenhum cliente com esses filtros.'}
          </div>
          {filtrosAtivos > 0 && (
            <button onClick={limparFiltros} style={s.chip(false, '#dc2626', 'rgba(248,113,113,.10)')}>
              limpar {filtrosAtivos} filtro{filtrosAtivos !== 1 ? 's' : ''}
            </button>
          )}
        </div>
      ) : <><div style={{ fontSize: 11.5, color: cores.suave, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span>Mostrando <strong style={{ color: cores.texto }}>{visiveis.length}</strong> de <strong style={{ color: cores.texto }}>{filtrados.length}</strong> cliente{filtrados.length !== 1 ? 's' : ''}</span>
        {filtroAdvogado !== 'todos' && (
          <span style={s.badge('#7c3aed', 'rgba(167,139,250,.12)')}>
            ⚖️ {filtroAdvogado === '__sem__' ? 'sem advogado registrado' : filtroAdvogado}
          </span>
        )}
      </div>
      {visiveis.map(c => {
        const info = STATUS_INFO[c.status] || { cor: '#5b6b84', bg: 'rgba(15,23,42,.07)', label: c.status, icon: '' }
        const prod = PRODUTO_ESTILO[c.produto] || { cor: '#5b6b84', bg: 'rgba(15,23,42,.07)', label: c.produto }
        const docs = c.documentos || {}
        const chaves = chavesDe(c.produto, docs)
        const anexados = chaves.filter(k => docs[k])
        const adv = advogadoDe(c)
        const printsCli = prints[c.id] || []
        const temPrints = printsCli.some(p => p.gerid || p.cnis)
        const totalDocs = anexados.length + printsCli.filter(p => p.gerid && p.cnis).length * 2 + (printsCli.some(p => p.gerid && !p.cnis) || printsCli.some(p => p.cnis && !p.gerid) ? 1 : 0) + (c.link_assinatura ? 1 : 0)

        return (
          <div key={c.id} onClick={() => setSelecionado(c)} style={{ background: cores.card, border: `1px solid ${cores.cardBorda}`, borderLeft: `3px solid ${info.cor}`, borderRadius: 14, padding: '1rem', marginBottom: 10, cursor: 'pointer', transition: 'border-color .15s, transform .1s' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,.18)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = cores.cardBorda }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6, gap: 10, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 600, color: cores.texto, marginBottom: 3, lineHeight: 1.25 }}>{c.nome}</div>
                <div style={{ fontSize: 12, color: cores.suave, fontVariantNumeric: 'tabular-nums' }}>{c.cpf} · {c.telefone}</div>
              </div>
              {/* "Ver detalhes" saiu: era um badge repetido em todo card, competindo
                  com produto e status. O card inteiro ja e clicavel. */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={s.badge(prod.cor, prod.bg)}>{prod.label}</span>
                <span style={s.badge(info.cor, info.bg)}>{info.icon} {info.label}</span>
                <span style={{ color: cores.suave, fontSize: 16, lineHeight: 1, paddingLeft: 2 }}>›</span>
              </div>
            </div>

            <div style={{ fontSize: 11, color: cores.suave, marginTop: 4 }}>
              {c.cidade && c.uf ? `${c.cidade}/${c.uf}` : (c.cidade || c.uf || '')}
              {' · '}cadastro {tempoRelativo(c.created_at)}
              {c.profiles?.nome && <> · 👤 <span style={{ color: '#334155' }}>{c.profiles.nome}</span></>}
              {adv && <> · ⚖️ <span style={{ color: '#7c3aed' }}>{adv.nome}</span></>}
            </div>

            {c.produto === 'Maternidade Mãe' && (
              <div style={{ fontSize: 12, color: '#334155', marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
                {c.dados_produto?.data_nascimento_bebe && <span>👶 Nascimento: {c.dados_produto.data_nascimento_bebe}</span>}
                {c.dados_produto?.ja_trabalhou_clt && <span>💼 Já trabalhou CLT: {c.dados_produto.ja_trabalhou_clt}</span>}
                {c.dados_produto?.trabalhava_no_nascimento && <span>💼 Trabalhava no nascimento: {c.dados_produto.trabalhava_no_nascimento}</span>}
              </div>
            )}
            {(c.produto === 'Gestante até 5 meses' || c.produto === 'Maternidade') && (
              <div style={{ fontSize: 12, color: '#334155', marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
                {c.data_prevista_parto && <span>🤰 Parto previsto: {c.data_prevista_parto}</span>}
                {c.nis && <span>🪪 NIS: {c.nis}</span>}
              </div>
            )}

            {/* Barra de documentos: da pra ler o quanto falta sem contar chip por
                chip. Zero anexo fica ambar, nao cinza — e uma pendencia, nao um
                estado neutro. */}
            <div style={{ marginTop: 11, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <div style={{ width: 46, height: 4, borderRadius: 3, background: 'rgba(255,255,255,.09)', overflow: 'hidden' }}>
                  <div style={{
                    width: `${chaves.length ? Math.round(100 * anexados.length / chaves.length) : 0}%`,
                    height: '100%', borderRadius: 3,
                    background: anexados.length === 0 ? '#b45309' : '#15803d',
                  }} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: anexados.length === 0 ? '#b45309' : '#15803d' }}>
                  {anexados.length === 0 ? 'sem documentos' : `${anexados.length}/${chaves.length} documentos`}
                </span>
              </div>
              {temPrints && <span style={{ fontSize: 11, fontWeight: 600, color: '#2563eb' }}>🖨️ prints GERID/CNIS</span>}
              {c.link_assinatura && <span style={{ fontSize: 11, fontWeight: 600, color: '#7c3aed' }}>📨 contrato emitido</span>}
            </div>

            {(anexados.length > 0 || temPrints || c.link_assinatura) ? (
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {anexados.map(k => (
                  <a key={k} href={docs[k]} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 11.5, borderRadius: 8, background: 'rgba(52,211,153,.10)', color: '#15803d', textDecoration: 'none', border: '1px solid rgba(52,211,153,.25)' }}>
                    {DOC_LABELS[k] || k}
                  </a>
                ))}
                {printsCli.filter(p => p.gerid || p.cnis).map((p, i) => (
                  <span key={i} style={{ display: 'inline-flex', gap: 6 }}>
                    {p.gerid && (
                      <a href={URL_STORAGE + p.gerid} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 11.5, borderRadius: 8, background: 'rgba(96,165,250,.10)', color: '#2563eb', textDecoration: 'none', border: '1px solid rgba(96,165,250,.25)' }}>
                        🖨️ Print GERID
                      </a>
                    )}
                    {p.cnis && (
                      <a href={URL_STORAGE + p.cnis} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 11.5, borderRadius: 8, background: 'rgba(96,165,250,.10)', color: '#2563eb', textDecoration: 'none', border: '1px solid rgba(96,165,250,.25)' }}>
                        🖨️ Print CNIS
                      </a>
                    )}
                  </span>
                ))}
                {c.link_assinatura && (
                  <a href={c.link_assinatura} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 11.5, borderRadius: 8, background: 'rgba(167,139,250,.12)', color: '#7c3aed', textDecoration: 'none', border: '1px solid rgba(167,139,250,.30)' }}>
                    📨 Contrato de assinatura
                  </a>
                )}
              </div>
            ) : (
              <div style={{ marginTop: 8, fontSize: 11.5, color: cores.suave }}>Sem documentos anexados.</div>
            )}

            {c.observacao && (
              <div style={{ fontSize: 12, color: '#334155', marginTop: 8, padding: '6px 10px', background: 'rgba(255,255,255,.04)', borderRadius: 6, fontStyle: 'italic' }}>
                "{c.observacao}"
              </div>
            )}
          </div>
        )
      })}
      {restantes > 0 && (
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button onClick={() => setLimite(l => l + 200)} style={{ padding: '10px 20px', fontSize: 13, background: 'rgba(56,189,248,.10)', color: '#0369a1', border: '1px solid rgba(56,189,248,.30)', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>
            Ver mais {Math.min(restantes, 200)} cliente{Math.min(restantes, 200) !== 1 ? 's' : ''} ({restantes} restante{restantes !== 1 ? 's' : ''})
          </button>
        </div>
      )}</>}
      {selecionado && (
        <DetalhesModal c={selecionado} prints={prints} onClose={() => setSelecionado(null)} onSalvarDoc={salvarDocumento} />
      )}
    </div>
  )
}
