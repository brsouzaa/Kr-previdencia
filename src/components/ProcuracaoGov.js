import { useState } from 'react'
import { supabase } from '../lib/supabase'
import UploadDocumento from './UploadDocumento'

// 14/12/2026 (Bruno): procuracao para a cliente assinar tambem no gov.br.
// O PDF e o MESMO da procuracao que foi para o ZapSign (mesmo advogado, mesmo modelo), sem assinatura.
// Vem da funcao procuracao-gov. A vendedora baixa e manda para a cliente logo depois do link do ZapSign.
// A procuracao assinada no gov.br volta como PDF e fica em clientes.documentos.procuracao_gov
// (a vendedora ou a Lerine anexam). NAO trava nada: a Lerine valida com ou sem ela.
// So vale daqui pra frente: contratos emitidos a partir de PROC_GOV_DESDE.
export const PROC_GOV_DESDE = '2026-12-14T00:00:00-03:00'
export const CHAVE_PROC_GOV = 'procuracao_gov'

export function exigeProcGov(cliente) {
  if (!cliente || !cliente.emitido_em) return false
  return new Date(cliente.emitido_em) >= new Date(PROC_GOV_DESDE)
}

function nomeArquivo(nome) {
  const limpo = String(nome || 'cliente').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim()
  return `Procuracao gov.br - ${limpo || 'cliente'}.pdf`
}

export function BotaoBaixarProcuracaoGov({ clienteId, nome, estilo }) {
  const [baixando, setBaixando] = useState(false)
  const [erro, setErro] = useState(null)

  async function baixar() {
    setErro(null); setBaixando(true)
    try {
      const { data, error } = await supabase.functions.invoke('procuracao-gov', { body: { cliente_id: clienteId } })
      if (error) {
        let msg = null
        try { const j = await error.context.json(); msg = j && j.erro } catch (_) {}
        throw new Error(msg || 'Não foi possível pegar a procuração agora. Tente de novo em 1 minuto.')
      }
      if (!(data instanceof Blob) || !data.size) throw new Error('A procuração veio vazia. Tente de novo em 1 minuto.')
      const url = URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url; a.download = nomeArquivo(nome)
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (e) {
      setErro(e.message || 'Erro ao baixar')
    }
    setBaixando(false)
  }

  return (
    <div>
      <button onClick={baixar} disabled={baixando}
        style={{ width: '100%', padding: '8px', background: baixando ? '#94a3b8' : '#1e3a8a', color: '#ffffff', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: baixando ? 'wait' : 'pointer', ...(estilo || {}) }}>
        {baixando ? '⏳ Gerando PDF...' : '📄 Baixar procuração para assinar no gov.br'}
      </button>
      {erro && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 4 }}>{erro}</div>}
    </div>
  )
}

// Selo curto: "✓ Procuração gov.br" / "⚠ Sem procuração gov.br"
export function SeloProcGov({ cliente }) {
  if (!exigeProcGov(cliente)) return null
  const tem = !!(cliente.documentos || {})[CHAVE_PROC_GOV]
  return (
    <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 10, fontSize: 11, fontWeight: 500,
      color: tem ? '#059669' : '#b45309', background: tem ? 'rgba(52,211,153,.14)' : 'rgba(251,191,36,.14)' }}>
      {tem ? '✓ Procuração gov.br' : '⚠ Sem procuração gov.br'}
    </span>
  )
}

// Bloco completo: baixar o PDF (vendedora) + anexar a assinada.
// onAnexar(url|null) grava em clientes.documentos.procuracao_gov (cada tela usa a sua funcao de salvar).
export function BlocoProcuracaoGov({ cliente, onAnexar, mostrarBaixar = true, mostrarSelo = true, texto }) {
  if (!exigeProcGov(cliente)) return null
  const atual = (cliente.documentos || {})[CHAVE_PROC_GOV] || null
  return (
    <div style={{ marginTop: 10, padding: 10, background: 'rgba(30,58,138,.06)', border: '0.5px solid rgba(30,58,138,.18)', borderRadius: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 11, color: '#1e3a8a', fontWeight: 600 }}>🏛️ Procuração gov.br</div>
        {mostrarSelo && <SeloProcGov cliente={cliente} />}
      </div>
      {texto && <div style={{ fontSize: 11, color: '#5b6b84', marginBottom: 8, lineHeight: 1.45 }}>{texto}</div>}
      {mostrarBaixar && <div style={{ marginBottom: 8 }}><BotaoBaixarProcuracaoGov clienteId={cliente.id} nome={cliente.nome} /></div>}
      <UploadDocumento key={`${cliente.id}_${atual || 'vazio'}`}
        label="Procuração assinada no gov.br (PDF)" somentePdf
        clienteId={cliente.id} chave={CHAVE_PROC_GOV}
        valorInicial={atual}
        onChange={onAnexar} />
    </div>
  )
}
