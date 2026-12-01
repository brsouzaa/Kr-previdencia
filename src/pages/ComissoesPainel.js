import { useEffect, useState, useCallback, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { fmtTel, fmtData, soDig, hojeISO, useIsMobile, useToast, copiarTexto, abrirArquivo, enviarArquivo } from './ProtocoloFicha'

// ===== PAINEL DE COMISSÕES (01/12/2026, Bruno) — abas dentro do Painel de vendas =====
// Só lê e grava pelas RPCs comissao_* (o banco confere quem pode o quê). NENHUM valor ou regra muda:
//   • comissão = contrato pago no Acompanhamento × valor ATUAL do time (fin_times, o mesmo do relatório de sexta);
//   • inadimplente = data do pagamento + 4 dias sem pagar (mesma regra do Acompanhamento);
//   • a vendedora INFORMA o pagamento; quem dá a baixa continua sendo o supervisor (ação "Cliente pagou").
// Quem vê: vendedora = só os dela; supervisor = só o time dele; admin (Bruno e Fábio) = todos;
// Haru = o mesmo time da Agatha, só consulta (app_config comissao_ver_como).
// Os dados do Protocolo começam em 28/10/2026: contrato mais antigo não aparece aqui.

const C = {
  texto: '#0f172a', suave: '#5b6b84', fraco: '#94a3b8', linha: 'rgba(15,23,42,0.08)', trilho: '#eef2f7',
  azul: '#2a78d6', verde: '#15803d', verdeBg: 'rgba(21,128,61,.10)', ambar: '#b45309', ambarBg: 'rgba(217,119,6,.12)',
  vermelho: '#b91c1c', vermelhoBg: 'rgba(220,38,38,.10)', cinza: '#64748b', cinzaBg: 'rgba(100,116,139,.10)',
  azulBg: 'rgba(37,99,235,.09)', time: '#0f172a',
}

// situação de cada contrato (status, não categoria): cor + rótulo sempre juntos
export const SIT = {
  ganha: { rot: 'Ganho', cor: C.verde, bg: C.verdeBg, icone: '✅' },
  a_caminho: { rot: 'A caminho', cor: '#1d4ed8', bg: C.azulBg, icone: '⏳' },
  em_risco: { rot: 'Em risco', cor: C.ambar, bg: C.ambarBg, icone: '⚠️' },
  perdida: { rot: 'Perdido', cor: C.vermelho, bg: C.vermelhoBg, icone: '✖' },
  em_analise: { rot: 'Em análise', cor: C.cinza, bg: C.cinzaBg, icone: '📨' },
  aguardando_protocolo: { rot: 'Aguardando protocolo', cor: C.cinza, bg: C.cinzaBg, icone: '📥' },
  outro_produto: { rot: 'Outro produto', cor: C.fraco, bg: 'rgba(148,163,184,.12)', icone: '·' },
}
const FORMAS = ['Desconto automático PrevSempre', 'PIX da cliente', 'Transferência', 'Boleto', 'Dinheiro', 'Outro']
const BUCKET_CONVERSAS = 'posdef-conversas'
const COMO_EXPORTAR = 'No WhatsApp do celular: abra a conversa da cliente → toque no nome dela (iPhone) ou em ⋮ › Mais (Android) → Exportar conversa → Sem mídia. Mande o arquivo para o computador e anexe aqui (.txt ou .zip).'
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// ------------------------------------------------------------------ formatos
const reais = (v) => 'R$ ' + Math.round(Number(v || 0)).toLocaleString('pt-BR')
const inteiro = (v) => Number(v || 0).toLocaleString('pt-BR')
const pct = (v) => (v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('pt-BR') + '%')
const ddmm = (iso) => (iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}` : '')
const mesCurto = (ym) => (ym ? `${MESES[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}` : '')
const primeiroNome = (n) => { const p = String(n || '').trim().split(/\s+/)[0] || ''; return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : '—' }
const telWa = (t) => { let d = soDig(t); if (d.startsWith('55') && d.length > 11) d = d.slice(2); return d.length >= 10 ? '55' + d : null }
const taxa = (a, b) => (b > 0 ? (100 * a) / b : null)
const corInad = (t) => (t == null ? C.suave : t >= 20 ? C.vermelho : t >= 15 ? C.ambar : C.verde)

// ------------------------------------------------------------------ período
const ymd = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const fimMes = (a, m) => ymd(a, m, new Date(a, m, 0).getDate())
const somaMes = (a, m, n) => { const t = a * 12 + (m - 1) + n; return [Math.floor(t / 12), (t % 12) + 1] }
const PERIODOS = [['mes', 'Este mês'], ['mes_ant', 'Mês passado'], ['3m', 'Últimos 3 meses'], ['custom', 'Escolher']]
function faixa(per, datas) {
  const hoje = hojeISO()
  const [a, m] = hoje.slice(0, 7).split('-').map(Number)
  if (per === 'mes_ant') { const [y, mm] = somaMes(a, m, -1); return [ymd(y, mm, 1), fimMes(y, mm)] }
  if (per === '3m') { const [y, mm] = somaMes(a, m, -2); return [ymd(y, mm, 1), hoje] }
  if (per === 'custom') return [datas.ini || ymd(a, m, 1), datas.fim || hoje]
  return [ymd(a, m, 1), hoje]
}

// ------------------------------------------------------------------ arquivos (mesmo bucket do Acompanhamento)
async function enviarConversa(arquivo, cpf) {
  const ext = /\.zip$/i.test(arquivo.name || '') ? 'zip' : 'txt'
  const caminho = `${soDig(cpf) || 'sem-cpf'}/${Date.now()}-conversa.${ext}`
  const { error } = await supabase.storage.from(BUCKET_CONVERSAS).upload(caminho, arquivo, { contentType: ext === 'zip' ? 'application/zip' : 'text/plain', upsert: false })
  if (error) throw new Error(error.message)
  return caminho
}
async function abrirConversa(caminho) {
  if (!caminho) return
  const w = window.open('', '_blank')
  const { data, error } = await supabase.storage.from(BUCKET_CONVERSAS).createSignedUrl(caminho, 900)
  if (error || !data?.signedUrl) { if (w) w.close(); window.alert('Não consegui abrir a conversa: ' + (error?.message || 'sem link')); return }
  if (w) w.location.href = data.signedUrl; else window.open(data.signedUrl, '_blank')
}

// ------------------------------------------------------------------ estilos
const s = {
  card: { background: '#fff', border: `0.5px solid ${C.linha}`, borderRadius: 14, padding: 16 },
  tit: { fontSize: 14, fontWeight: 650, color: C.texto },
  sub: { fontSize: 11.5, color: C.fraco, marginTop: 2 },
  chip: { padding: '6px 12px', fontSize: 12, fontWeight: 600, borderRadius: 999, border: `0.5px solid ${C.linha}`, background: '#fff', color: C.suave, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit' },
  chipOn: { background: C.texto, color: '#fff', borderColor: C.texto },
  data: { padding: '5px 8px', fontSize: 12, borderRadius: 8, border: `0.5px solid rgba(15,23,42,.18)`, fontFamily: 'inherit' },
  btn: (cor = C.texto, cheio = true) => ({ padding: '7px 12px', fontSize: 12.5, fontWeight: 650, borderRadius: 9, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', border: `1px solid ${cor}`, background: cheio ? cor : '#fff', color: cheio ? '#fff' : cor }),
  tag: (sit) => ({ fontSize: 10.5, fontWeight: 700, color: (SIT[sit] || SIT.em_analise).cor, background: (SIT[sit] || SIT.em_analise).bg, borderRadius: 6, padding: '2px 7px', whiteSpace: 'nowrap' }),
  th: { textAlign: 'left', fontSize: 10, color: C.fraco, fontWeight: 650, padding: '6px 8px', borderBottom: `0.5px solid ${C.linha}`, textTransform: 'uppercase', letterSpacing: '.4px', whiteSpace: 'nowrap', position: 'sticky', top: 0, background: '#fff' },
  td: { padding: '9px 8px', borderBottom: '0.5px solid rgba(15,23,42,.05)', color: C.texto, fontSize: 12.5, verticalAlign: 'middle' },
  num: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  vazio: { fontSize: 12.5, color: C.fraco, padding: '18px 6px', textAlign: 'center' },
  faixa: (tom) => ({ fontSize: 12.5, lineHeight: 1.55, borderRadius: 10, padding: '10px 13px', marginBottom: 12,
    color: tom === 'alerta' ? '#7c2d12' : tom === 'erro' ? '#7f1d1d' : C.suave,
    background: tom === 'alerta' ? 'rgba(237,161,0,.13)' : tom === 'erro' ? 'rgba(220,38,38,.08)' : '#f8fafc',
    border: `0.5px solid ${tom === 'alerta' ? 'rgba(237,161,0,.45)' : tom === 'erro' ? 'rgba(220,38,38,.3)' : C.linha}` }),
  secao: { scrollMarginTop: 86, marginBottom: 14 },
}

// ================================================================== MENU FLUTUANTE (cabeçalho fixo)
// Fica preso no topo enquanto rola: linha 1 = abas (+ atalhos das seções); linha 2 = filtros (período e, no time,
// time/vendedora). O período vale para todas as abas de comissão ao mesmo tempo.
export const SECOES = [['cm-resumo', 'Resumo'], ['cm-evolucao', 'Evolução'], ['cm-contratos', 'Clientes'], ['cm-comissoes', 'Comissões']]
export const FILTRO_INICIAL = { per: 'mes', datas: {}, time: '', vend: null }
export function MenuComissoes({ aba, setAba, abas, secoes, filtro, setFiltro, opcoes }) {
  const ir = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const comFiltro = aba !== 'vendas' && filtro && setFiltro
  const [ini, fim] = comFiltro ? faixa(filtro.per, filtro.datas) : []
  const ehTime = aba === 'time'
  const vends = (opcoes?.vendedoras || []).filter(v => !filtro?.time || v.time_chave === filtro.time)
  const sel = { ...s.data, padding: '5px 8px', fontSize: 12, background: '#fff', maxWidth: 210 }
  return (
    <div style={{ position: 'sticky', top: 8, zIndex: 30, marginBottom: 14 }}>
      <div style={{ borderRadius: 14, background: 'rgba(255,255,255,.95)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        border: `0.5px solid ${C.linha}`, boxShadow: '0 6px 22px rgba(15,23,42,.10)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: 5, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {abas.map(([k, rot, badge, corBadge]) => (
            <button key={k} onClick={() => { setAba(k); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              style={{ ...s.chip, border: 'none', padding: '8px 13px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6,
                ...(aba === k ? s.chipOn : { background: 'transparent' }) }}>
              {rot}
              {badge > 0 && <span style={{ minWidth: 18, height: 18, borderRadius: 9, padding: '0 5px', fontSize: 10.5, fontWeight: 800,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fff', background: corBadge || C.ambar }}>{badge}</span>}
            </button>
          ))}
          {secoes && secoes.length > 0 && <span style={{ width: 1, alignSelf: 'stretch', background: C.linha, margin: '4px 4px' }} />}
          {(secoes || []).map(([id, rot]) => (
            <button key={id} onClick={() => ir(id)} style={{ ...s.chip, border: 'none', background: 'transparent', color: C.suave, fontWeight: 600, padding: '8px 10px' }}>{rot}</button>
          ))}
        </div>
        {comFiltro && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', padding: '6px 10px 8px', borderTop: `0.5px solid ${C.linha}` }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.fraco, textTransform: 'uppercase', letterSpacing: '.4px', marginRight: 2 }}>Período</span>
            {PERIODOS.map(([v, l]) => (
              <button key={v} style={{ ...s.chip, padding: '4px 10px', fontSize: 11.5, ...(filtro.per === v ? s.chipOn : {}) }}
                onClick={() => setFiltro({ ...filtro, per: v })}>{l}</button>
            ))}
            {filtro.per === 'custom' && (<>
              <input type="date" style={sel} value={filtro.datas.ini || ini} onChange={e => setFiltro({ ...filtro, datas: { ...filtro.datas, ini: e.target.value } })} />
              <span style={{ color: C.fraco, fontSize: 12 }}>até</span>
              <input type="date" style={sel} value={filtro.datas.fim || fim} onChange={e => setFiltro({ ...filtro, datas: { ...filtro.datas, fim: e.target.value } })} />
            </>)}
            <span style={{ fontSize: 11.5, color: C.suave }}>{ddmm(ini)} a {ddmm(fim)}</span>
            {ehTime && (opcoes?.admin || vends.length > 0) && <span style={{ width: 1, height: 20, background: C.linha, margin: '0 4px' }} />}
            {ehTime && opcoes?.admin && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: C.fraco, textTransform: 'uppercase', letterSpacing: '.4px' }}>Time
                <select value={filtro.time} onChange={e => setFiltro({ ...filtro, time: e.target.value, vend: null })} style={sel}>
                  <option value="">Todos os times</option>
                  {(opcoes.times || []).filter(t => t.chave).map(t => <option key={t.chave} value={t.chave}>{t.nome}</option>)}
                </select></label>
            )}
            {ehTime && vends.length > 0 && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: C.fraco, textTransform: 'uppercase', letterSpacing: '.4px' }}>Vendedora
                <select value={filtro.vend || ''} onChange={e => setFiltro({ ...filtro, vend: e.target.value || null })} style={sel}>
                  <option value="">Todas (visão do time)</option>
                  {vends.map(v => <option key={v.vid} value={v.vid}>{v.nome}{opcoes?.admin && !filtro.time ? ` · ${v.time_nome}` : ''}</option>)}
                </select></label>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// sonda leve para o menu: tem contrato? tem time? quantas em risco / para conferir? (e as opções dos filtros)
export function useSondaComissao() {
  const [r, setR] = useState({ pronto: false })
  useEffect(() => {
    let vivo = true
    Promise.all([supabase.rpc('comissao_minha', {}), supabase.rpc('comissao_time', {})]).then(([m, t]) => {
      if (!vivo) return
      const mm = m.data?.ok ? m.data : null, tt = t.data?.ok ? t.data : null
      setR({ pronto: true, temContratos: (mm?.contratos || []).length > 0, emRisco: Number(mm?.quadros?.em_risco || 0),
        confirmar: Number(mm?.quadros?.confirmar_pendente || 0), temTime: !!tt, conferir: (tt?.conferir || []).filter(c => c.pode_conferir).length,
        admin: !!tt?.admin, times: tt?.times || [],
        vendedoras: (tt?.vendedoras || []).map(v => ({ vid: v.vid, nome: v.nome, time_chave: v.time_chave, time_nome: v.time_nome })).sort((a, b) => String(a.nome).localeCompare(String(b.nome))) })
    }, () => vivo && setR({ pronto: true }))
    return () => { vivo = false }
  }, [])
  return r
}

// ------------------------------------------------------------------ quadros (KPIs)
function Quadro({ rot, valor, pe, cor, onClick, destaque }) {
  return (
    <div onClick={onClick} style={{ ...s.card, padding: '13px 15px', cursor: onClick ? 'pointer' : 'default', minWidth: 0,
      borderLeft: `3px solid ${cor || C.linha}`, ...(destaque ? { boxShadow: '0 4px 16px rgba(15,23,42,.07)' } : {}) }}>
      <div style={{ fontSize: 11.5, color: C.suave, fontWeight: 600 }}>{rot}</div>
      <div style={{ fontSize: destaque ? 26 : 21, fontWeight: 750, color: C.texto, letterSpacing: '-.5px', marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>{valor}</div>
      {pe && <div style={{ fontSize: 11.5, color: C.suave, marginTop: 4, lineHeight: 1.45 }}>{pe}</div>}
    </div>
  )
}
const gradeQuadros = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 10, marginBottom: 12 }

// ================================================================== GRÁFICOS (SVG simples, sem biblioteca)
// Faturamento mês a mês: barra azul = faturado; verde ao lado = recebido (o que ela confirmou).
// HTML com altura fixa: não estica no monitor largo. O mês corrente aparece como "até hoje".
function GraficoFaturamento({ meses, valorContrato, comRecebido = true }) {
  const semValor = valorContrato == null
  const mAtual = hojeISO().slice(0, 7)
  const serie = meses.map(m => ({ mes: m.mes, a: semValor ? Number(m.minha.pagos || 0) : Number(m.minha.faturado || 0), b: semValor || !comRecebido ? null : Number(m.minha.recebido_valor || 0) }))
  const max = Math.max(1, ...serie.map(x => Math.max(x.a, x.b || 0)))
  const fmt = (v) => (semValor ? inteiro(v) : reais(v))
  const barra = (v, cor, rot) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.texto, marginBottom: 3, whiteSpace: 'nowrap' }}>{v ? fmt(v) : ''}</div>
      <div title={rot} style={{ width: 34, height: v ? Math.max(3, (118 * v) / max) : 2, background: v ? cor : C.trilho, borderRadius: '5px 5px 0 0' }} />
    </div>
  )
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 150, padding: '0 6px', borderBottom: `1px solid ${C.linha}` }}>
        {serie.map(x => (
          <div key={x.mes} style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 4, height: '100%', opacity: x.mes === mAtual ? 0.75 : 1 }}>
            {barra(x.a, C.azul, `${mesCurto(x.mes)}: ${fmt(x.a)} ${semValor ? 'contratos pagos' : 'faturado'}`)}
            {x.b != null && barra(x.b, '#1baf7a', `${mesCurto(x.mes)}: ${reais(x.b)} recebido`)}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, padding: '6px 6px 0' }}>
        {serie.map(x => <div key={x.mes} style={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 11.5, color: C.suave }}>{mesCurto(x.mes)}{x.mes === mAtual && <div style={{ fontSize: 10, color: C.fraco }}>até hoje</div>}</div>)}
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 11.5, color: C.suave, marginTop: 8 }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: C.azul, marginRight: 5 }} />{semValor ? 'contratos pagos' : 'faturado (contratos pagos × valor do time)'}</span>
        {!semValor && comRecebido && <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#1baf7a', marginRight: 5 }} />recebido (confirmado pela vendedora)</span>}
      </div>
    </div>
  )
}

// compara os dois últimos meses FECHADOS (o mês corrente ainda está andando: comparar com ele engana)
function mesesFechados(serie) {
  const mAtual = hojeISO().slice(0, 7)
  const f = serie.filter(x => x.mes < mAtual)
  return [f[f.length - 1], f[f.length - 2]]
}

// Um quadradinho por indicador: barras = você; traço = média por vendedora do time.
function MiniEvolucao({ titulo, meses, campo, cor, ruim, comTime = true }) {
  const serie = meses.map(m => {
    const nv = Math.max(1, Number(m.vendedoras_time || 1))
    return { mes: m.mes, v: Number(m.minha?.[campo] || 0), t: m.time ? Number(m.time[campo] || 0) / nv : null }
  })
  const max = Math.max(1, ...serie.map(x => Math.max(x.v, x.t || 0)))
  const W = 240, H = 112, base = 88, topo = 18, n = serie.length || 1, slot = (W - 10) / n
  const [ult, pen] = mesesFechados(serie)
  const sobe = ult && pen ? ult.v - pen.v : 0
  const corDelta = sobe === 0 ? C.suave : (sobe > 0) === !!ruim ? C.vermelho : C.verde
  return (
    <div style={{ ...s.card, padding: 12, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <div style={{ fontSize: 12.5, fontWeight: 650, color: C.texto }}>{titulo}</div>
        {pen && <div style={{ fontSize: 11, fontWeight: 700, color: corDelta, whiteSpace: 'nowrap' }}>
          {sobe === 0 ? 'igual' : (sobe > 0 ? '▲ ' : '▼ ') + Math.abs(sobe)} <span style={{ color: C.fraco, fontWeight: 500 }}>{mesCurto(ult.mes)} vs {mesCurto(pen.mes)}</span>
        </div>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 118, display: 'block', marginTop: 4 }} role="img" aria-label={titulo}>
        <line x1="5" x2={W - 5} y1={base} y2={base} stroke={C.linha} />
        {serie.map((x, i) => {
          const cx = 5 + slot * i + slot / 2, bw = Math.min(22, slot * 0.5)
          const h = ((base - topo) * x.v) / max, ht = x.t == null ? null : base - ((base - topo) * x.t) / max
          return (
            <g key={x.mes}>
              <title>{`${mesCurto(x.mes)}: você ${x.v}${x.t != null ? ` · média do time ${(Math.round(x.t * 10) / 10).toLocaleString('pt-BR')}` : ''}`}</title>
              <rect x={cx - bw / 2} y={base - h} width={bw} height={Math.max(h, 0)} rx="3" fill={cor} />
              {comTime && ht != null && x.t > 0 && <line x1={cx - bw / 2 - 4} x2={cx + bw / 2 + 4} y1={ht} y2={ht} stroke={C.time} strokeWidth="2" strokeDasharray="3 2" opacity=".6" />}
              <text x={cx} y={base - h - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={C.texto}>{x.v || ''}</text>
              <text x={cx} y={base + 15} textAnchor="middle" fontSize="10" fill={C.fraco}>{mesCurto(x.mes)}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function GraficoSemanas({ semanas, valorContrato }) {
  const max = Math.max(1, ...semanas.map(x => Number(x.pagos || 0)))
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 92 }}>
        {semanas.map(x => {
          const n = Number(x.pagos || 0)
          return (
            <div key={x.sexta} title={`sexta ${ddmm(x.sexta)}: ${n} pago(s)${valorContrato != null ? ' · ' + reais(n * valorContrato) : ''}`}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.texto, height: 12 }}>{n || ''}</div>
              <div style={{ width: '100%', maxWidth: 20, height: Math.max(2, (64 * n) / max), background: n ? C.azul : C.trilho, borderRadius: '4px 4px 0 0' }} />
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: C.fraco, marginTop: 4 }}>
        <span>sexta {ddmm(semanas[0]?.sexta)}</span><span>sexta {ddmm(semanas[semanas.length - 1]?.sexta)}</span>
      </div>
    </div>
  )
}

function Funil({ minha, time }) {
  const etapas = [['assinados', 'Assinados'], ['protocolados', 'Protocolados'], ['deferidos', 'Deferidos'], ['pagos', 'Pagos']]
  const base = Number(minha?.assinados || 0), baseT = Number(time?.assinados || 0)
  if (!base) return <div style={s.vazio}>Nenhum contrato assinado no período.</div>
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {etapas.map(([k, rot]) => {
        const n = Number(minha?.[k] || 0), p = (100 * n) / base, pt = baseT ? (100 * Number(time?.[k] || 0)) / baseT : null
        return (
          <div key={k} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 72px', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 12, color: C.texto }}>{rot}</div>
            <div style={{ position: 'relative', height: 16, background: C.trilho, borderRadius: 4 }} title={pt != null ? `time: ${pct(pt)}` : ''}>
              <div style={{ width: p + '%', height: '100%', background: C.azul, borderRadius: 4 }} />
              {pt != null && <div style={{ position: 'absolute', left: `calc(${Math.min(pt, 100)}% - 1px)`, top: -3, width: 2, height: 22, background: C.time, opacity: 0.55 }} />}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.texto, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{n} <span style={{ color: C.fraco, fontWeight: 500 }}>{Math.round(p)}%</span></div>
          </div>
        )
      })}
      <div style={{ fontSize: 11, color: C.fraco }}>Barra = você · traço = time ({inteiro(baseT)} assinados no período)</div>
    </div>
  )
}

function Taxas({ minha, time }) {
  const def = taxa(Number(minha?.deferidos || 0), Number(minha?.deferidos || 0) + Number(minha?.indeferidos || 0))
  const defT = taxa(Number(time?.deferidos || 0), Number(time?.deferidos || 0) + Number(time?.indeferidos || 0))
  const inad = taxa(Number(minha?.inadimplentes || 0), Number(minha?.pagos || 0) + Number(minha?.inadimplentes || 0))
  const inadT = taxa(Number(time?.inadimplentes || 0), Number(time?.pagos || 0) + Number(time?.inadimplentes || 0))
  const linha = (rot, v, vt, cor, nota) => (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
        <span style={{ color: C.texto, fontWeight: 600 }}>{rot}</span>
        <span><b style={{ color: cor, fontSize: 14 }}>{pct(v)}</b> <span style={{ color: C.fraco }}>· time {pct(vt)}</span></span>
      </div>
      <div style={{ position: 'relative', height: 8, background: C.trilho, borderRadius: 4 }}>
        <div style={{ width: Math.min(v || 0, 100) + '%', height: '100%', background: cor, borderRadius: 4 }} />
        {vt != null && <div style={{ position: 'absolute', left: `calc(${Math.min(vt, 100)}% - 1px)`, top: -3, width: 2, height: 14, background: C.time, opacity: 0.55 }} />}
      </div>
      <div style={{ fontSize: 11, color: C.fraco }}>{nota}</div>
    </div>
  )
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {linha('Deferimento', def, defT, C.verde, `${inteiro(minha?.deferidos)} deferidos · ${inteiro(minha?.indeferidos)} indeferidos`)}
      {linha('Inadimplência', inad, inadT, corInad(inad), `${inteiro(minha?.inadimplentes)} em atraso · ${inteiro(minha?.pagos)} pagos · limite 20%`)}
    </div>
  )
}

function Tempos({ minha, time }) {
  const it = [['ate_protocolo', 'Assinatura → protocolo'], ['ate_resultado', 'Protocolo → resultado do INSS'], ['ate_pagar', 'Resultado → cliente pagar']]
  const d = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + (Number(v) === 1 ? ' dia' : ' dias'))
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {it.map(([k, rot]) => (
        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, borderBottom: '0.5px solid rgba(15,23,42,.05)', paddingBottom: 6 }}>
          <span style={{ color: C.suave }}>{rot}</span>
          <span><b style={{ color: C.texto }}>{d(minha?.[k])}</b> <span style={{ color: C.fraco }}>· time {d(time?.[k])}</span></span>
        </div>
      ))}
    </div>
  )
}

// ================================================================== MODAL "CLIENTE PAGOU" (a vendedora informa)
function ModalPagou({ contrato, onClose, onFeito }) {
  const [v, setV] = useState({ data: hojeISO(), forma: '', valor: '', obs: '' })
  const [arquivo, setArquivo] = useState(null)
  const [conversa, setConversa] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const pode = v.data && v.forma && arquivo && conversa && !salvando
  async function salvar() {
    if (!pode) return
    setSalvando(true); setErro('')
    try {
      const p = { data: v.data, forma: v.forma, valor: v.valor, obs: v.obs }
      p.anexo = await enviarArquivo(arquivo, contrato.cpf)
      p.conversa = await enviarConversa(conversa, contrato.cpf)
      p.conversa_nome = conversa.name || ''
      if (!/\.zip$/i.test(conversa.name || '')) { try { p.conversa_texto = (await conversa.text()).slice(0, 2000000) } catch (_) { /* fica só o arquivo */ } }
      const { data, error } = await supabase.rpc('comissao_informar_pagamento', { p_posdef: contrato.posdef_id, p })
      if (error) throw new Error(error.message)
      if (!data?.ok) throw new Error(data?.erro || 'não salvou')
      onFeito && onFeito()
    } catch (e) { setErro(String(e.message || e)); setSalvando(false) }
  }
  const st = { width: '100%', padding: '9px 11px', borderRadius: 9, border: '1px solid rgba(15,23,42,.14)', fontSize: 13.5, boxSizing: 'border-box', fontFamily: 'inherit', background: '#fff' }
  const rot = (t, obrig) => <div style={{ fontSize: 12, fontWeight: 700, color: C.suave, margin: '0 0 5px' }}>{t}{obrig && <span style={{ color: C.vermelho }}> *</span>}</div>
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ ...s.card, width: 'min(480px, 100%)', maxHeight: '90vh', overflowY: 'auto', padding: 20 }}>
        <div style={{ fontSize: 16, fontWeight: 750, color: C.texto }}>🤝 Cliente pagou</div>
        <div style={{ fontSize: 12.5, color: C.suave, margin: '4px 0 14px', lineHeight: 1.5 }}>
          <b>{contrato.nome}</b> · o supervisor confere o comprovante e dá a baixa. Até lá ela aparece como <b>aguardando conferência</b>.
        </div>
        <div style={{ display: 'grid', gap: 12 }}>
          <div>{rot('Data em que a cliente pagou', true)}<input type="date" style={st} value={v.data} max={hojeISO()} onChange={e => setV({ ...v, data: e.target.value })} /></div>
          <div>{rot('Como pagou o honorário', true)}
            <select style={st} value={v.forma} onChange={e => setV({ ...v, forma: e.target.value })}>
              <option value="">Escolha...</option>{FORMAS.map(f => <option key={f} value={f}>{f}</option>)}
            </select></div>
          <div>{rot('Valor do honorário')}<input style={st} inputMode="decimal" placeholder="ex.: 2.400,00" value={v.valor} onChange={e => setV({ ...v, valor: e.target.value })} /></div>
          <div>{rot('Comprovante do pagamento', true)}<input type="file" accept="image/*,application/pdf" onChange={e => setArquivo(e.target.files?.[0] || null)} /></div>
          <div>{rot('Conversa do WhatsApp exportada (.txt ou .zip)', true)}
            <input type="file" accept=".txt,.zip,text/plain,application/zip" onChange={e => setConversa(e.target.files?.[0] || null)} />
            <div style={{ fontSize: 11, color: C.fraco, marginTop: 4, lineHeight: 1.45 }}>{COMO_EXPORTAR}</div></div>
          <div>{rot('Observação')}<textarea rows={2} style={{ ...st, resize: 'vertical' }} value={v.obs} onChange={e => setV({ ...v, obs: e.target.value })} /></div>
        </div>
        {erro && <div style={{ ...s.faixa('erro'), marginTop: 12, marginBottom: 0 }}>{erro}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button style={s.btn(C.suave, false)} onClick={onClose}>Cancelar</button>
          <button style={{ ...s.btn(C.verde), opacity: pode ? 1 : 0.45, cursor: pode ? 'pointer' : 'not-allowed' }} disabled={!pode} onClick={salvar}>{salvando ? 'Enviando...' : 'Enviar para conferência'}</button>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ texto do "onde está" de cada contrato
function detalhe(c, hoje) {
  if (c.situacao === 'ganha') return `pago em ${ddmm(c.baixa_dia)} · comissão na sexta ${ddmm(c.sexta)}`
  if (c.situacao === 'em_risco') return `${c.dias_atraso} dias de atraso · pagamento era ${ddmm(c.data_pagamento)}`
  if (c.situacao === 'a_caminho') {
    if (!c.data_pagamento) return `deferido${c.data_deferimento ? ' em ' + ddmm(c.data_deferimento) : ''} · aguardando a data do pagamento`
    const dias = Math.round((new Date(c.data_pagamento + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 86400000)
    return `pagamento marcado ${ddmm(c.data_pagamento)}` + (dias > 0 ? ` · em ${dias} dia(s)` : dias === 0 ? ' · hoje' : ` · venceu há ${-dias} dia(s)`)
  }
  if (c.situacao === 'perdida') return (c.etapa_protocolo === 'indeferido' ? 'indeferido' : c.etapa_protocolo === 'cancelado_inss' ? 'cancelado no INSS' : 'cancelado') + (c.perda_dia ? ' em ' + ddmm(c.perda_dia) : '')
  const e = { aguardando_protocolo: 'aguardando protocolo', pendencia_docs: 'pendência de documentos', protocolado: 'no INSS', exigencia: 'exigência do INSS' }[c.etapa_protocolo] || c.etapa_protocolo
  return e + (c.data_protocolo ? ` · protocolado ${ddmm(c.data_protocolo)}` : '')
}

function BotaoWhats({ tel }) {
  const w = telWa(tel)
  if (!w) return <span style={{ color: C.fraco }}>—</span>
  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', whiteSpace: 'nowrap' }}>
      <a href={`https://wa.me/${w}`} target="_blank" rel="noreferrer" style={{ ...s.btn('#16a34a', false), padding: '4px 9px', fontSize: 11.5, textDecoration: 'none' }}>WhatsApp</a>
      <span style={{ fontSize: 12, color: C.suave, cursor: 'copy' }} title="copiar" onClick={() => copiarTexto(soDig(tel))}>{fmtTel(tel)}</span>
    </span>
  )
}

// ================================================================== VISÃO DA VENDEDORA (Minhas comissões)
// Também é o que o supervisor/admin/Haru vê ao abrir uma vendedora do time (vend + somenteLeitura).
function useMinha(ini, fim, vend) {
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    const { data, error } = await supabase.rpc('comissao_minha', { p_ini: ini, p_fim: fim, p_vend: vend || null })
    if (error) setErro(error.message); else if (!data?.ok) setErro(data?.erro || 'não carregou'); else setD(data)
    setCarregando(false)
  }, [ini, fim, vend])
  useEffect(() => { carregar() }, [carregar])
  return { d, erro, carregando, carregar }
}

const FILTROS_SIT = [['todos', 'Todos'], ['ganha', 'Ganho'], ['a_caminho', 'A caminho'], ['em_risco', 'Em risco'], ['perdida', 'Perdido'], ['em_analise', 'Em análise']]

function ListaContratos({ contratos, valor, hoje, sit, setSit, podeAgir, onPagou }) {
  const [busca, setBusca] = useState('')
  const cont = useMemo(() => { const o = { todos: contratos.length }; contratos.forEach(c => { o[c.situacao] = (o[c.situacao] || 0) + 1 }); return o }, [contratos])
  const t = busca.trim().toLowerCase(), td = soDig(busca)
  const vis = contratos.filter(c => (sit === 'todos' || c.situacao === sit)
    && (!t || String(c.nome || '').toLowerCase().includes(t) || (td.length >= 3 && (soDig(c.cpf).includes(td) || soDig(c.telefone).includes(td)))))
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        {FILTROS_SIT.map(([k, rot]) => (
          <button key={k} onClick={() => setSit(k)} style={{ ...s.chip, ...(sit === k ? s.chipOn : {}) }}>{rot} <span style={{ opacity: 0.7 }}>{cont[k] || 0}</span></button>
        ))}
        <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar nome, CPF ou telefone..."
          style={{ ...s.data, flex: '1 1 200px', minWidth: 160, padding: '7px 10px', fontSize: 12.5 }} />
      </div>
      {vis.length === 0 ? <div style={s.vazio}>Nenhum contrato com esse filtro.</div> : (
        <div style={{ overflowX: 'auto', maxHeight: '60vh', overflowY: 'auto', scrollbarWidth: 'thin' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>
              <th style={s.th}>Cliente</th><th style={s.th}>Situação</th><th style={s.th}>Onde está</th>
              <th style={{ ...s.th, textAlign: 'right' }}>Comissão</th><th style={s.th}>Contato</th>{podeAgir && <th style={s.th}></th>}
            </tr></thead>
            <tbody>
              {vis.map(c => (
                <tr key={c.caso_id}>
                  <td style={{ ...s.td, fontWeight: 600, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.nome}>{c.nome}</td>
                  <td style={s.td}><span style={s.tag(c.situacao)}>{SIT[c.situacao]?.rot || c.situacao}</span>
                    {c.informado?.status === 'aguardando' && <span style={{ ...s.tag('a_caminho'), marginLeft: 5 }}>aguardando conferência</span>}
                    {c.informado?.status === 'recusado' && c.situacao === 'em_risco' && <span style={{ ...s.tag('perdida'), marginLeft: 5 }} title={c.informado.motivo}>pagamento recusado</span>}
                    {c.recuperado && <span style={{ ...s.tag('ganha'), marginLeft: 5 }}>recuperado</span>}</td>
                  <td style={{ ...s.td, color: c.situacao === 'em_risco' ? C.ambar : C.suave, whiteSpace: 'nowrap' }}>{detalhe(c, hoje)}</td>
                  <td style={{ ...s.td, ...s.num, color: c.situacao === 'perdida' ? C.fraco : C.texto, textDecoration: c.situacao === 'perdida' ? 'line-through' : 'none' }}>
                    {valor == null ? '—' : reais(valor)}</td>
                  <td style={s.td}><BotaoWhats tel={c.telefone} /></td>
                  {podeAgir && <td style={{ ...s.td, textAlign: 'right' }}>
                    {c.pode_informar && c.informado?.status !== 'aguardando' && (c.situacao === 'em_risco' || c.situacao === 'a_caminho') &&
                      <button style={{ ...s.btn(C.verde, false), padding: '4px 9px', fontSize: 11.5 }} onClick={() => onPagou(c)}>Cliente pagou</button>}
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function ListaRecebimentos({ contratos, valor, ini, fim, podeAgir, onFeito, toast }) {
  const lista = contratos.filter(c => c.situacao === 'ganha' && ((c.baixa_dia >= ini && c.baixa_dia <= fim) || c.recebido == null))
  const [sel, setSel] = useState(() => new Set())
  const [salvando, setSalvando] = useState(false)
  const pendentes = lista.filter(c => c.recebido == null)
  async function marcar(ids, recebido) {
    let motivo = null
    if (!recebido) { motivo = window.prompt('O que aconteceu? (ex.: não caiu na sexta, valor diferente)'); if (!motivo) return }
    setSalvando(true)
    const { data, error } = await supabase.rpc('comissao_confirmar_recebido', { p_posdefs: ids, p_recebido: recebido, p_motivo: motivo })
    setSalvando(false)
    if (error || !data?.ok) { toast((error?.message || data?.erro || 'não salvou'), 'erro'); return }
    toast(recebido ? `${data.marcados} comissão(ões) confirmada(s)` : 'Avisado: não recebida'); setSel(new Set()); onFeito()
  }
  if (!lista.length) return <div style={s.vazio}>Nenhum contrato pago no período.</div>
  return (
    <div>
      {podeAgir && pendentes.length > 0 && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
          <label style={{ fontSize: 12.5, color: C.suave, display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
            <input type="checkbox" checked={sel.size === pendentes.length} onChange={e => setSel(e.target.checked ? new Set(pendentes.map(c => c.posdef_id)) : new Set())} />
            marcar todas as {pendentes.length} a confirmar</label>
          <span style={{ flex: 1 }} />
          <button disabled={!sel.size || salvando} style={{ ...s.btn(C.verde), opacity: sel.size ? 1 : 0.45 }} onClick={() => marcar([...sel], true)}>✓ Recebi {sel.size ? `(${sel.size})` : ''}</button>
          <button disabled={!sel.size || salvando} style={{ ...s.btn(C.vermelho, false), opacity: sel.size ? 1 : 0.45 }} onClick={() => marcar([...sel], false)}>Não recebi</button>
        </div>
      )}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>{podeAgir && <th style={s.th}></th>}<th style={s.th}>Cliente</th><th style={s.th}>Pagou em</th><th style={s.th}>Sexta da comissão</th>
            <th style={{ ...s.th, textAlign: 'right' }}>Valor</th><th style={s.th}>Situação</th></tr></thead>
          <tbody>
            {lista.map(c => (
              <tr key={c.posdef_id}>
                {podeAgir && <td style={s.td}>{c.recebido == null && <input type="checkbox" checked={sel.has(c.posdef_id)}
                  onChange={e => { const n = new Set(sel); e.target.checked ? n.add(c.posdef_id) : n.delete(c.posdef_id); setSel(n) }} />}</td>}
                <td style={{ ...s.td, fontWeight: 600 }}>{c.nome}</td>
                <td style={s.td}>{fmtData(c.baixa_dia)}</td>
                <td style={s.td}>{fmtData(c.sexta)}</td>
                <td style={{ ...s.td, ...s.num, fontWeight: 700 }}>{c.recebido_valor != null ? reais(c.recebido_valor) : valor == null ? '—' : reais(valor)}</td>
                <td style={s.td}>{c.recebido === true ? <span style={s.tag('ganha')}>recebido</span>
                  : c.recebido === false ? <span style={s.tag('perdida')} title={c.recebido_motivo}>não recebi: {c.recebido_motivo}</span>
                  : <span style={s.tag(c.sexta < hojeISO() ? 'em_risco' : 'a_caminho')}>{c.sexta < hojeISO() ? 'confirmar' : 'a receber'}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function VisaoVendedora({ vend, filtro, somenteLeitura, irCobrar, trilha }) {
  const [ini, fim] = faixa(filtro.per, filtro.datas)
  const { d, erro, carregando, carregar } = useMinha(ini, fim, vend)
  const [sit, setSit] = useState('todos')
  const [pagou, setPagou] = useState(null)
  const [toastNode, toast] = useToast()
  const isMobile = useIsMobile()
  if (erro) return <div style={s.faixa('erro')}>Não consegui carregar: {erro}</div>
  if (!d) return <div style={s.vazio}>{carregando ? 'Carregando...' : ''}</div>
  const q = d.quadros || {}, valor = d.vendedora?.valor_contrato, hoje = d.hoje
  const podeAgir = !somenteLeitura && !d.somente_ver && !vend
  const R = (n) => (valor == null ? `${inteiro(n)} contrato(s)` : reais(Number(n || 0) * valor))
  const desdeMes = String(d.desde || '').slice(0, 7)
  const meses = (d.meses || []).filter(m => m.mes >= desdeMes)
  const atual = meses.find(m => m.mes === String(hoje).slice(0, 7))
  const [ant, retr] = mesesFechados(meses)
  const fat = (m) => (m ? (valor == null ? Number(m.minha.pagos || 0) : Number(m.minha.faturado || 0)) : null)
  const variacao = ant && retr && fat(retr) > 0 ? Math.round((100 * (fat(ant) - fat(retr))) / fat(retr)) : null
  const fmtFat = (m) => (m == null ? '—' : valor == null ? `${inteiro(fat(m))} pagos` : reais(fat(m)))
  const aReceber = Math.max(0, Number(q.ganho || 0) - Number(q.recebido || 0) - Number(q.nao_recebido || 0))

  return (
    <div>
      {toastNode}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <div>
          {trilha}
          <div style={{ fontSize: 19, fontWeight: 650, color: C.texto }}>{vend ? `💰 ${d.vendedora?.nome}` : '💰 Minhas comissões'}</div>
          <div style={{ fontSize: 12.5, color: C.suave, marginTop: 3 }}>
            {d.vendedora?.time} · {valor == null ? 'sem valor de comissão definido' : <><b>{reais(valor)}</b> por contrato pago (o mesmo do relatório de sexta)</>}
            <span style={{ color: C.fraco }}> · contratos desde {fmtData(d.desde)}</span>
          </div>
        </div>
      </div>
      {podeAgir && Number(q.confirmar_pendente) > 0 && (
        <div style={s.faixa('alerta')}>Você tem <b>{q.confirmar_pendente}</b> comissão(ões) de sexta que já passou sem confirmar.
          <button style={{ ...s.chip, marginLeft: 8 }} onClick={() => document.getElementById('cm-comissoes')?.scrollIntoView({ behavior: 'smooth' })}>confirmar agora</button></div>
      )}

      {/* ---------------- RESUMO ---------------- */}
      <div id="cm-resumo" style={s.secao}>
        <div style={gradeQuadros}>
          <Quadro destaque cor={C.verde} rot="Faturado no período" valor={R(q.ganho)}
            pe={<>{inteiro(q.ganho)} contrato(s) pago(s){valor != null && <> · <b style={{ color: C.verde }}>{reais(q.recebido_valor)}</b> recebido · {reais(aReceber * valor)} a receber</>}
              {Number(q.nao_recebido) > 0 && <><br /><span style={{ color: C.vermelho }}>{q.nao_recebido} marcado(s) como não recebido</span></>}</>} />
          <Quadro cor="#1d4ed8" rot="A caminho" valor={R(q.a_caminho)} pe={`${inteiro(q.a_caminho)} deferido(s) esperando a cliente pagar`} />
          <Quadro cor={C.ambar} rot="Em risco (inadimplentes)" valor={R(q.em_risco)}
            pe={<>{inteiro(q.em_risco)} cliente(s) com mais de 4 dias de atraso{Number(q.em_risco) > 0 && irCobrar && <> · <b style={{ color: C.ambar }}>cobrar →</b></>}</>}
            onClick={Number(q.em_risco) > 0 && irCobrar ? irCobrar : undefined} />
          <Quadro cor={C.vermelho} rot="Deixou de receber" valor={R(Number(q.indeferidos || 0) + Number(q.cancelados || 0))}
            pe={`${inteiro(q.indeferidos)} indeferido(s) · ${inteiro(q.cancelados)} cancelado(s) no período`} />
          <Quadro cor={C.cinza} rot="Em análise no INSS" valor={inteiro(q.em_analise)} pe={valor != null ? `${reais(Number(q.em_analise || 0) * valor)} se todos forem pagos` : 'contratos ainda sem resultado'} />
          {Number(q.recuperado) > 0 && <Quadro cor={C.verde} rot="Recuperado" valor={R(q.recuperado)} pe={`${inteiro(q.recuperado)} pagaram depois de vencer`} />}
          {Number(q.aguardando_conferencia) > 0 && <Quadro cor="#1d4ed8" rot="Aguardando conferência" valor={inteiro(q.aguardando_conferencia)} pe={vend ? "pagamentos que ela informou" : "pagamentos que você informou"} />}
        </div>
      </div>

      {/* ---------------- EVOLUÇÃO ---------------- */}
      <div id="cm-evolucao" style={s.secao}>
        <div style={{ ...s.card, marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
            <div><div style={s.tit}>Faturamento mês a mês</div><div style={s.sub}>contratos pagos em cada mês × valor do time</div></div>
            <div style={{ fontSize: 12.5, color: C.suave, textAlign: 'right', lineHeight: 1.6 }}>
              Este mês (até hoje): <b style={{ color: C.texto }}>{fmtFat(atual)}</b><br />
              {ant && <>{mesCurto(ant.mes)}: <b style={{ color: C.texto }}>{fmtFat(ant)}</b>
                {variacao != null && <b style={{ color: variacao >= 0 ? C.verde : C.vermelho, marginLeft: 5 }}>{variacao >= 0 ? '▲' : '▼'} {Math.abs(variacao)}%</b>}</>}
              {retr && <> · {mesCurto(retr.mes)}: <b style={{ color: C.texto }}>{fmtFat(retr)}</b></>}
            </div>
          </div>
          <GraficoFaturamento meses={meses} valorContrato={valor} />
        </div>
        <div style={{ fontSize: 11.5, color: C.suave, margin: '2px 2px 8px' }}>{vend ? 'Casos dela mês a mês — barra = ela' : 'Seus casos mês a mês — barra = você'} · traço = média por vendedora do time</div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 10, marginBottom: 10 }}>
          <MiniEvolucao titulo="Deferidos" meses={meses} campo="deferidos" cor={C.verde} />
          <MiniEvolucao titulo="Indeferidos" meses={meses} campo="indeferidos" cor={C.vermelho} ruim />
          <MiniEvolucao titulo="Cancelados" meses={meses} campo="cancelados" cor="#9f1239" ruim />
          <MiniEvolucao titulo="Inadimplentes" meses={meses} campo="inadimplentes" cor={C.ambar} ruim />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 10 }}>
          <div style={s.card}><div style={s.tit}>Contratos pagos por semana</div><div style={{ ...s.sub, marginBottom: 10 }}>de sábado a sexta, igual ao pagamento</div>
            <GraficoSemanas semanas={d.semanas || []} valorContrato={valor} /></div>
          <div style={s.card}><div style={s.tit}>Funil do período</div><div style={{ ...s.sub, marginBottom: 10 }}>contratos assinados no período e até onde chegaram</div>
            <Funil minha={d.funil?.minha} time={d.funil?.time} /></div>
          <div style={s.card}><div style={s.tit}>{vend ? 'Taxas dela' : 'Suas taxas'}</div><div style={{ ...s.sub, marginBottom: 10 }}>desde {fmtData(d.desde)} · traço = time</div>
            <Taxas minha={d.taxas?.minha} time={d.taxas?.time} /></div>
          <div style={s.card}><div style={s.tit}>Tempo até receber</div><div style={{ ...s.sub, marginBottom: 10 }}>média em dias</div>
            <Tempos minha={d.tempos?.minha} time={d.tempos?.time} /></div>
        </div>
      </div>

      {/* ---------------- CLIENTES ---------------- */}
      <div id="cm-contratos" style={{ ...s.card, ...s.secao }}>
        <div style={s.tit}>Clientes e contratos</div><div style={{ ...s.sub, marginBottom: 10 }}>todos os contratos no Protocolo · filtre pela situação</div>
        <ListaContratos contratos={d.contratos || []} valor={valor} hoje={hoje} sit={sit} setSit={setSit} podeAgir={podeAgir} onPagou={setPagou} />
      </div>

      {/* ---------------- COMISSÕES (recebimento) ---------------- */}
      <div id="cm-comissoes" style={{ ...s.card, ...s.secao }}>
        <div style={s.tit}>Comissões e recebimento</div>
        <div style={{ ...s.sub, marginBottom: 10 }}>contratos pagos no período e os que ainda faltam confirmar · marque "Recebi" depois do pagamento de sexta</div>
        <ListaRecebimentos contratos={d.contratos || []} valor={valor} ini={ini} fim={fim} podeAgir={podeAgir} onFeito={carregar} toast={toast} />
      </div>

      {pagou && <ModalPagou contrato={pagou} onClose={() => setPagou(null)} onFeito={() => { setPagou(null); toast('Enviado para conferência'); carregar() }} />}
    </div>
  )
}

// ================================================================== COBRAR CLIENTES
function AbaCobrar({ filtro }) {
  const [ini, fim] = faixa(filtro.per, filtro.datas)
  const { d, erro, carregar } = useMinha(ini, fim, null)
  const [pagou, setPagou] = useState(null)
  const [toastNode, toast] = useToast()
  if (erro) return <div style={s.faixa('erro')}>Não consegui carregar: {erro}</div>
  if (!d) return <div style={s.vazio}>Carregando...</div>
  const valor = d.vendedora?.valor_contrato, q = d.quadros || {}, hoje = d.hoje
  const cont = d.contratos || []
  const inad = cont.filter(c => c.situacao === 'em_risco').sort((a, b) => b.dias_atraso - a.dias_atraso)
  const agend = cont.filter(c => c.situacao === 'a_caminho' && c.data_pagamento).sort((a, b) => (a.data_pagamento < b.data_pagamento ? -1 : 1))
  const R = (n) => (valor == null ? `${inteiro(n)}` : reais(Number(n || 0) * valor))
  const linha = (c, atraso) => (
    <div key={c.caso_id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr) 150px', gap: 10, alignItems: 'center', padding: '11px 4px', borderBottom: '0.5px solid rgba(15,23,42,.06)' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 650, fontSize: 13.5, color: C.texto, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nome}</div>
        <div style={{ fontSize: 12, color: atraso ? C.ambar : C.suave, marginTop: 2 }}>{detalhe(c, hoje)}{c.banco ? ` · ${String(c.banco).replace(/^Banco\s+/i, '')}` : ''}</div>
        {c.informado?.status === 'aguardando' && <div style={{ marginTop: 4 }}><span style={s.tag('a_caminho')}>pagamento informado · aguardando conferência</span></div>}
        {c.informado?.status === 'recusado' && <div style={{ marginTop: 4, fontSize: 11.5, color: C.vermelho }}>Pagamento recusado pelo supervisor: {c.informado.motivo}</div>}
      </div>
      <div style={{ minWidth: 0 }}><BotaoWhats tel={c.telefone} />
        {valor != null && <div style={{ fontSize: 11.5, color: C.suave, marginTop: 4 }}>comissão em jogo: <b style={{ color: C.texto }}>{reais(valor)}</b></div>}</div>
      <div style={{ textAlign: 'right' }}>{c.pode_informar && c.informado?.status !== 'aguardando'
        ? <button style={s.btn(C.verde)} onClick={() => setPagou(c)}>🤝 Cliente pagou</button>
        : !c.pode_informar ? <span style={{ fontSize: 11.5, color: C.fraco }}>fale com o supervisor</span> : null}</div>
    </div>
  )
  return (
    <div>
      {toastNode}
      <div style={{ fontSize: 19, fontWeight: 650, color: C.texto }}>📞 Cobrar clientes</div>
      <div style={{ fontSize: 12.5, color: C.suave, margin: '3px 0 12px' }}>Inadimplente = passou 4 dias da data do pagamento sem pagar. Cobrou e ela pagou? Clique em <b>Cliente pagou</b> e anexe o comprovante.</div>
      <div style={gradeQuadros}>
        <Quadro destaque cor={C.ambar} rot="Em risco agora" valor={R(q.em_risco)} pe={`${inteiro(inad.length)} cliente(s) inadimplente(s)`} />
        <Quadro cor={C.verde} rot="Recuperado no período" valor={R(q.recuperado)} pe="pagaram depois de vencer" />
        <Quadro cor="#1d4ed8" rot="Pagamentos marcados" valor={inteiro(agend.length)} pe="clientes com data para receber" />
      </div>
      <div style={{ ...s.card, marginBottom: 12 }}>
        <div style={s.tit}>Inadimplentes</div><div style={{ ...s.sub, marginBottom: 6 }}>da mais atrasada para a menos atrasada</div>
        {inad.length ? inad.map(c => linha(c, true)) : <div style={s.vazio}>Nenhuma cliente inadimplente. 👏</div>}
      </div>
      <div style={s.card}>
        <div style={s.tit}>Próximos pagamentos</div><div style={{ ...s.sub, marginBottom: 6 }}>fale com a cliente antes da data para ela não atrasar</div>
        {agend.length ? agend.map(c => linha(c, false)) : <div style={s.vazio}>Nenhum pagamento marcado.</div>}
      </div>
      {pagou && <ModalPagou contrato={pagou} onClose={() => setPagou(null)} onFeito={() => { setPagou(null); toast('Enviado para conferência'); carregar() }} />}
    </div>
  )
}

// ================================================================== MEU TIME (supervisor / admin / Haru)
// Caminho para o detalhe: cabeçalho (Time ▸ Vendedora) OU clique na linha do time / da vendedora. A trilha no topo
// ("Todos os times › Call center › Gislaine") mostra onde está e volta um nível com um clique.
function linhaTaxas(v) {
  return { def: taxa(v.deferidos_total, v.deferidos_total + v.indeferidos_total), ina: taxa(v.em_risco, v.pagos_total + v.em_risco) }
}
function AbaTime({ filtro, setFiltro, opcoes }) {
  const [ini, fim] = faixa(filtro.per, filtro.datas)
  const time = filtro.time || ''
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [recusa, setRecusa] = useState(null)
  const [toastNode, toast] = useToast()
  const isMobile = useIsMobile()
  const carregar = useCallback(async () => {
    setErro('')
    const { data, error } = await supabase.rpc('comissao_time', { p_ini: ini, p_fim: fim, p_time: time || null })
    if (error) setErro(error.message); else if (!data?.ok) setErro(data?.erro || 'não carregou'); else setD(data)
  }, [ini, fim, time])
  useEffect(() => { carregar() }, [carregar])

  async function conferir(item, aprovar, motivo) {
    const { data, error } = await supabase.rpc('comissao_conferir_pagamento', { p_id: item.id, p_aprovar: aprovar, p_motivo: motivo || null })
    if (error || !data?.ok) { toast(error?.message || data?.erro || 'não salvou', 'erro'); return false }
    toast(aprovar ? 'Aprovado: baixa feita no Acompanhamento' : 'Recusado: voltou para a vendedora'); setRecusa(null); carregar(); return true
  }

  const admin = !!(d?.admin || opcoes?.admin)
  const nomeTime = (opcoes?.times || []).find(t => t.chave === time)?.nome || time
  const nomeVend = (opcoes?.vendedoras || []).find(v => v.vid === filtro.vend)?.nome
  const elo = (rot, onClick, ativo) => <button onClick={onClick} disabled={ativo} style={{ ...s.chip, padding: '4px 10px', fontSize: 12, ...(ativo ? { background: C.texto, color: '#fff', borderColor: C.texto, cursor: 'default' } : {}) }}>{rot}</button>
  const trilha = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10, fontSize: 12, color: C.fraco }}>
      {elo(admin ? '👥 Todos os times' : '👥 Meu time', () => setFiltro({ ...filtro, time: '', vend: null }), !time && !filtro.vend)}
      {admin && time && <>›{elo(nomeTime, () => setFiltro({ ...filtro, vend: null }), !filtro.vend)}</>}
      {filtro.vend && <>›{elo(nomeVend || 'vendedora', () => {}, true)}</>}
    </div>
  )

  if (filtro.vend) return <VisaoVendedora vend={filtro.vend} filtro={filtro} somenteLeitura trilha={trilha} />
  if (erro) return <div style={s.faixa('erro')}>Não consegui carregar: {erro}</div>
  if (!d) return <div style={s.vazio}>Carregando...</div>

  const vs = d.vendedoras || []
  const soma = (k, l = vs) => l.reduce((a, v) => a + Number(v[k] || 0), 0)
  const somaR = (k, l = vs) => l.reduce((a, v) => a + Number(v[k] || 0) * Number(v.valor || 0), 0)
  const desdeMes = String(d.desde || '').slice(0, 7)
  const meses = (d.meses || []).filter(m => m.mes >= desdeMes).map(m => ({ ...m, minha: m.time, time: null }))
  const [ant, retr] = mesesFechados(meses)
  const variacao = ant && retr && Number(retr.minha.faturado) > 0 ? Math.round((100 * (Number(ant.minha.faturado) - Number(retr.minha.faturado))) / Number(retr.minha.faturado)) : null
  const conf = d.conferir || []
  // resumo por time (só admin, sem time escolhido)
  const porTime = admin && !time ? Object.values(vs.reduce((o, v) => { const k = v.time_chave || 'sem'; (o[k] = o[k] || { chave: v.time_chave, nome: v.time_nome, l: [] }).l.push(v); return o }, {}))
    .sort((a, b) => somaR('ganho', b.l) - somaR('ganho', a.l) || soma('contratos', b.l) - soma('contratos', a.l)) : []
  const abrir = (vid) => setFiltro({ ...filtro, vend: vid })
  const numero = (x, cor) => <td style={{ ...s.td, ...s.num, color: Number(x) ? (cor || C.texto) : '#cbd5e1', fontWeight: cor && Number(x) ? 700 : 400 }}>{inteiro(x)}</td>
  const btnAbrir = (onClick, rot = 'Abrir →') => <button onClick={e => { e.stopPropagation(); onClick() }} style={{ ...s.btn('#1d4ed8', false), padding: '4px 10px', fontSize: 11.5 }}>{rot}</button>

  return (
    <div>
      {toastNode}
      {trilha}
      <div style={{ fontSize: 19, fontWeight: 650, color: C.texto }}>{admin ? (time ? `👥 ${nomeTime}` : '👥 Todos os times') : '👥 Meu time'}</div>
      <div style={{ fontSize: 12.5, color: C.suave, margin: '3px 0 12px' }}>
        {admin ? (time ? 'Vendedoras deste time.' : 'Escolha um time ou uma vendedora no cabeçalho, ou clique na linha da tabela.') : 'Só as vendedoras ligadas a você no Acompanhamento. Para ver uma vendedora, escolha no cabeçalho ou clique na linha.'} Comissão = contrato pago × valor do time.
        {d.somente_ver && <b style={{ color: C.ambar }}> · Só consulta: você vê o time da Agatha, mas não confere pagamentos.</b>}
      </div>

      <div id="cm-resumo" style={gradeQuadros}>
        <Quadro destaque cor={C.verde} rot="Faturado no período" valor={reais(somaR('ganho'))} pe={`${inteiro(soma('ganho'))} contrato(s) pago(s)`} />
        <Quadro cor="#1d4ed8" rot="A caminho" valor={reais(somaR('a_caminho'))} pe={`${inteiro(soma('a_caminho'))} deferido(s)`} />
        <Quadro cor={C.ambar} rot="Em risco" valor={reais(somaR('em_risco'))} pe={`${inteiro(soma('em_risco'))} inadimplente(s)`} />
        <Quadro cor={C.vermelho} rot="Deixou de receber" valor={reais(somaR('indeferidos') + somaR('cancelados'))} pe={`${inteiro(soma('indeferidos'))} indeferido(s) · ${inteiro(soma('cancelados'))} cancelado(s)`} />
        <Quadro cor={C.cinza} rot="Em análise" valor={inteiro(soma('em_analise'))} pe="contratos no INSS" />
        <Quadro cor="#1d4ed8" rot="Pagamentos para conferir" valor={inteiro(conf.length)} pe={d.somente_ver ? 'só consulta' : 'informados pelas vendedoras'} />
      </div>

      {porTime.length > 0 && (
        <div style={{ ...s.card, marginBottom: 12 }}>
          <div style={s.tit}>Por time</div><div style={{ ...s.sub, marginBottom: 8 }}>clique no time para ver as vendedoras dele</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={s.th}>Time</th>
                {['Vendedoras', 'Contratos', 'Faturado', 'A caminho', 'Em risco', 'Indef.', 'Canc.', 'Em análise', 'Deferimento', 'Inadimpl.'].map(h => <th key={h} style={{ ...s.th, textAlign: 'right' }}>{h}</th>)}<th style={s.th}></th></tr></thead>
              <tbody>
                {porTime.map(t => {
                  const tx = linhaTaxas({ deferidos_total: soma('deferidos_total', t.l), indeferidos_total: soma('indeferidos_total', t.l), em_risco: soma('em_risco', t.l), pagos_total: soma('pagos_total', t.l) })
                  const semValor = t.l.every(v => v.valor == null)
                  return (
                    <tr key={t.nome} onClick={() => t.chave && setFiltro({ ...filtro, time: t.chave, vend: null })} style={{ cursor: t.chave ? 'pointer' : 'default' }}>
                      <td style={{ ...s.td, fontWeight: 650, whiteSpace: 'nowrap' }}>{t.nome}</td>
                      {numero(t.l.length)}{numero(soma('contratos', t.l))}
                      <td style={{ ...s.td, ...s.num, fontWeight: 700 }}>{semValor ? `${inteiro(soma('ganho', t.l))} pg` : reais(somaR('ganho', t.l))}</td>
                      <td style={{ ...s.td, ...s.num }}>{semValor ? inteiro(soma('a_caminho', t.l)) : reais(somaR('a_caminho', t.l))}</td>
                      {numero(soma('em_risco', t.l), C.ambar)}{numero(soma('indeferidos', t.l))}{numero(soma('cancelados', t.l))}{numero(soma('em_analise', t.l))}
                      <td style={{ ...s.td, ...s.num }}>{pct(tx.def)}</td>
                      <td style={{ ...s.td, ...s.num, color: corInad(tx.ina), fontWeight: 700 }}>{pct(tx.ina)}</td>
                      <td style={{ ...s.td, textAlign: 'right' }}>{t.chave && btnAbrir(() => setFiltro({ ...filtro, time: t.chave, vend: null }), 'Ver time →')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {conf.length > 0 && (
        <div style={{ ...s.card, marginBottom: 12, border: '1px solid rgba(37,99,235,.35)' }}>
          <div style={s.tit}>Pagamentos para conferir</div>
          <div style={{ ...s.sub, marginBottom: 8 }}>abra o comprovante e a conversa · aprovar faz a baixa no Acompanhamento (ação "Cliente pagou")</div>
          {conf.map(c => (
            <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 2px', borderBottom: '0.5px solid rgba(15,23,42,.06)' }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ fontWeight: 650, fontSize: 13.5 }}>{c.cliente} <span style={{ color: C.suave, fontWeight: 500 }}>· {primeiroNome(c.vendedora)}</span></div>
                <div style={{ fontSize: 12, color: C.suave, marginTop: 2 }}>pagou {fmtData(c.data_pagamento)} · {c.forma}{c.valor ? ` · ${reais(c.valor)}` : ''}{c.dias_atraso > 4 ? ` · estava ${c.dias_atraso} dias atrasada` : ''}</div>
                {c.obs && <div style={{ fontSize: 12, color: C.suave, marginTop: 2 }}>“{c.obs}”</div>}
              </div>
              <button style={s.btn(C.texto, false)} onClick={() => abrirArquivo(c.comprovante_url)}>Comprovante</button>
              <button style={s.btn(C.texto, false)} onClick={() => abrirConversa(c.conversa_url)}>Conversa</button>
              {c.pode_conferir && !d.somente_ver && (<>
                <button style={s.btn(C.verde)} onClick={() => conferir(c, true)}>Aprovar</button>
                {recusa === c.id ? (
                  <span style={{ display: 'inline-flex', gap: 6 }}>
                    <input autoFocus id={`rec-${c.id}`} placeholder="motivo da recusa" style={{ ...s.data, padding: '6px 9px' }} />
                    <button style={s.btn(C.vermelho)} onClick={() => conferir(c, false, document.getElementById(`rec-${c.id}`)?.value)}>Recusar</button>
                  </span>
                ) : <button style={s.btn(C.vermelho, false)} onClick={() => setRecusa(c.id)}>Recusar</button>}
              </>)}
            </div>
          ))}
        </div>
      )}

      <div style={{ ...s.card, marginBottom: 12 }}>
        <div style={s.tit}>Por vendedora</div><div style={{ ...s.sub, marginBottom: 8 }}>clique na linha ou em "Abrir" para ver o painel completo dela</div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>
              <th style={s.th}>Vendedora</th>{admin && !time && <th style={s.th}>Time</th>}
              {['Contratos', 'Faturado', 'A caminho', 'Em risco', 'Indef.', 'Canc.', 'Em análise', 'Deferimento', 'Inadimpl.', 'Confirmar'].map(h => <th key={h} style={{ ...s.th, textAlign: 'right' }}>{h}</th>)}<th style={s.th}></th>
            </tr></thead>
            <tbody>
              {vs.map(v => {
                const { def, ina } = linhaTaxas(v)
                return (
                  <tr key={v.vid} onClick={() => abrir(v.vid)} style={{ cursor: 'pointer' }}>
                    <td style={{ ...s.td, fontWeight: 650, whiteSpace: 'nowrap' }}>{v.nome}</td>
                    {admin && !time && <td style={{ ...s.td, color: C.suave, whiteSpace: 'nowrap' }}>{v.time_nome}</td>}
                    {numero(v.contratos)}
                    <td style={{ ...s.td, ...s.num, fontWeight: 700 }}>{v.valor == null ? `${inteiro(v.ganho)} pg` : reais(v.ganho * v.valor)}</td>
                    <td style={{ ...s.td, ...s.num }}>{v.valor == null ? inteiro(v.a_caminho) : reais(v.a_caminho * v.valor)}</td>
                    {numero(v.em_risco, C.ambar)}{numero(v.indeferidos)}{numero(v.cancelados)}{numero(v.em_analise)}
                    <td style={{ ...s.td, ...s.num }}>{pct(def)}</td>
                    <td style={{ ...s.td, ...s.num, color: corInad(ina), fontWeight: 700 }}>{pct(ina)}</td>
                    <td style={{ ...s.td, ...s.num, color: v.confirmar_pendente || v.nao_recebido ? C.vermelho : '#cbd5e1' }} title={v.nao_recebido ? `${v.nao_recebido} marcado(s) como não recebido` : ''}>
                      {inteiro(Number(v.confirmar_pendente || 0) + Number(v.nao_recebido || 0))}</td>
                    <td style={{ ...s.td, textAlign: 'right' }}>{btnAbrir(() => abrir(v.vid))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {(d.nao_recebidos || []).length > 0 && (
          <div style={{ ...s.faixa('alerta'), marginTop: 12, marginBottom: 0 }}>
            <b>Comissão marcada como não recebida:</b>{(d.nao_recebidos || []).map(x => <span key={x.posdef_id}> · {primeiroNome(x.vendedora)} ({x.cliente}): {x.motivo}</span>)}
          </div>
        )}
      </div>

      <div id="cm-evolucao" style={{ ...s.card, marginBottom: 10, scrollMarginTop: 120 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
          <div><div style={s.tit}>Faturamento {admin && !time ? 'da empresa' : 'do time'} mês a mês</div><div style={s.sub}>contratos pagos × valor de cada time</div></div>
          {variacao != null && <div style={{ fontSize: 12.5, color: C.suave }}>{mesCurto(ant.mes)} vs {mesCurto(retr.mes)}: <b style={{ color: variacao >= 0 ? C.verde : C.vermelho }}>{variacao >= 0 ? '▲' : '▼'} {Math.abs(variacao)}%</b></div>}
        </div>
        <GraficoFaturamento meses={meses} valorContrato={0} comRecebido={false} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 10, marginBottom: 12 }}>
        <MiniEvolucao titulo="Deferidos" meses={meses} campo="deferidos" cor={C.verde} comTime={false} />
        <MiniEvolucao titulo="Indeferidos" meses={meses} campo="indeferidos" cor={C.vermelho} ruim comTime={false} />
        <MiniEvolucao titulo="Cancelados" meses={meses} campo="cancelados" cor="#9f1239" ruim comTime={false} />
        <MiniEvolucao titulo="Inadimplentes" meses={meses} campo="inadimplentes" cor={C.ambar} ruim comTime={false} />
      </div>
    </div>
  )
}

// ================================================================== CÉLULA DA ABA DE VENDAS
// No lugar da comissão antiga (desatualizada): valor do time + situação do contrato daquela venda.
export function useMapaComissao(lista) {
  const [mapa, setMapa] = useState({})
  const chave = (lista || []).map(v => v.id).join(',')
  useEffect(() => {
    let vivo = true
    const ids = chave ? chave.split(',').map(Number).filter(Boolean) : []
    if (!ids.length) { setMapa({}); return }
    supabase.rpc('comissao_das_vendas', { p_ids: ids.slice(0, 3000) }).then(({ data }) => { if (vivo) setMapa(data || {}) })
    return () => { vivo = false }
  }, [chave])
  return mapa
}
export function CelulaComissao({ info }) {
  if (!info) return <span style={{ color: '#cbd5e1' }}>—</span>
  const st = SIT[info.situacao] || SIT.em_analise
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
      <span style={{ fontWeight: 700, color: info.situacao === 'perdida' ? C.fraco : C.texto, textDecoration: info.situacao === 'perdida' ? 'line-through' : 'none' }}>
        {info.valor == null ? '—' : reais(info.valor)}</span>
      <span style={{ fontSize: 10, fontWeight: 700, color: st.cor }}>{st.rot.toLowerCase()}</span>
    </span>
  )
}
// cards da aba de vendas: faturado (contratos pagos no período) e o que está a caminho
export function useResumoComissao(ehAdmin, ini, fim) {
  const [r, setR] = useState(null)
  useEffect(() => {
    let vivo = true
    const q = ehAdmin ? supabase.rpc('comissao_time', { p_ini: ini, p_fim: fim }) : supabase.rpc('comissao_minha', { p_ini: ini, p_fim: fim })
    q.then(({ data }) => {
      if (!vivo || !data?.ok) { vivo && setR(null); return }
      if (ehAdmin) {
        const vs = data.vendedoras || []
        setR({ faturado: vs.reduce((a, v) => a + Number(v.ganho || 0) * Number(v.valor || 0), 0), aCaminho: vs.reduce((a, v) => a + Number(v.a_caminho || 0) * Number(v.valor || 0), 0), pagos: vs.reduce((a, v) => a + Number(v.ganho || 0), 0) })
      } else {
        const val = Number(data.vendedora?.valor_contrato || 0), q2 = data.quadros || {}
        setR({ faturado: Number(q2.ganho || 0) * val, aCaminho: Number(q2.a_caminho || 0) * val, pagos: Number(q2.ganho || 0) })
      }
    })
    return () => { vivo = false }
  }, [ehAdmin, ini, fim])
  return r
}

// ================================================================== ABAS
export default function ComissoesPainel({ aba, setAba, filtro, setFiltro, opcoes }) {
  const f = filtro || FILTRO_INICIAL
  if (aba === 'cobrar') return <AbaCobrar filtro={f} />
  if (aba === 'time') return <AbaTime filtro={f} setFiltro={setFiltro} opcoes={opcoes} />
  return <VisaoVendedora filtro={f} irCobrar={() => setAba && setAba('cobrar')} />
}
