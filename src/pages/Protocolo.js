import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { cores, sombras } from '../lib/tema'
import {
  ETAPAS, etapaInfo, FichaProtocolo, ModalAcao, podeErrado, ACOES, ACOES_POR_ETAPA, Chip, hexA,
  estiloBotao as btn, estiloCard as card, fmtCpf, fmtData, fmtDataHora, diasDesde, diaBR, hojeISO,
  iniciais, useIsMobile, useToast, abrirArquivo, soDig,
  perguntarIA, catPend, rotResolucao, RESOLUCOES_NEGATIVAS, Markdown, copiarTexto, MOTIVOS_EXIG, rotMotivoExig,
} from './ProtocoloFicha'

// ===== SETOR DE PROTOCOLO E ACOMPANHAMENTO (28/10/2026, Bruno) =====
// Quem usa: Dra. Jessica (advogada, protocola) e Sthefany (acompanha e cobra).
// Quem entra: contrato ASSINADO em nome dos advogados de app_config.protocolo_advogados_ids
// (trigger no contrato + cron de 10 em 10 min). Tabelas proprias: protocolo_casos,
// protocolo_eventos e protocolo_pendencias. O Acompanhamento Mae antigo ficou intocado.
// Arrastar um card de coluna abre o formulario da acao — a regra (imagem do INSS
// obrigatoria etc.) e do banco, entao arrastar nao pula nenhuma exigencia.

const COLUNAS = [
  { key: 'aguardando_protocolo', etapas: ['aguardando_protocolo'] },
  { key: 'pendencia_docs', etapas: ['pendencia_docs'] },
  { key: 'protocolado', etapas: ['protocolado'] },
  { key: 'exigencia', etapas: ['exigencia'] },
  { key: 'recurso', etapas: ['recurso'] },
  { key: 'deferido', etapas: ['deferido', 'recurso_deferido'] },
  { key: 'indeferido', etapas: ['indeferido', 'recurso_indeferido'] },
  { key: 'cancelado_inss', etapas: ['cancelado_inss'] },   // 18/11/2026 (Bruno): cancelado pelo INSS -> reprotocolar
]

const ABAS = [
  ['inicio', '🏠 Início'], ['quadro', '▦ Quadro'], ['conferir', '🔴 Conferir resultado'],   // 05/11 (Bruno): Quadro logo depois do Inicio ['hoje', 'Chegou hoje'], ['fila', 'Fila de protocolo'], ['protocolados', 'Protocolados'],
  ['pendencias', 'Pendências e exigências'], ['guia', '🧾 Complementação de guia'], ['refazer', '✅ Resolvidas · refazer'], ['deferidos', 'Deferidos'], ['indeferidos', 'Indeferidos'], ['cancelados_inss', '🔁 Cancelados INSS'], ['acompanhamento', 'Acompanhamento'], ['painel', 'Painel'],
]

const ROTULO_EVENTO = {
  entrada: 'Entrada', protocolado: 'Protocolado', exigencia: 'Exigência', deferido: 'Deferido', indeferido: 'Indeferido',
  recurso: 'Recurso', recurso_deferido: 'Recurso deferido', recurso_indeferido: 'Recurso indeferido',
  pendencia_aberta: 'Pendência aberta', pendencia_resolvida: 'Pendência resolvida', responsavel_avisado: 'Responsável avisado',
  observacao: 'Observação', mudanca_etapa: 'Mudança de etapa',
}
const ICONE_EVENTO = {
  entrada: '📥', protocolado: '📨', exigencia: '⚠️', deferido: '✅', indeferido: '⛔', recurso: '⚖️',
  recurso_deferido: '🏆', recurso_indeferido: '✖️', pendencia_aberta: '📌', pendencia_resolvida: '✔️',
  responsavel_avisado: '📣', observacao: '💬', mudanca_etapa: '🔀',
}

// soltar um card numa coluna = qual acao abrir
function acaoDoDrop(caso, col) {
  if (col === 'aguardando_protocolo') return ['voltar_fila']
  if (col === 'pendencia_docs') return ['falta_documento']
  if (col === 'protocolado') return ['protocolado']
  if (col === 'exigencia') return ['exigencia']
  if (col === 'recurso') return ['recurso']
  if (col === 'deferido') return caso.etapa === 'recurso' ? ['recurso_resultado', { resultado: 'recurso_deferido' }] : ['deferido']
  if (col === 'indeferido') return caso.etapa === 'recurso' ? ['recurso_resultado', { resultado: 'recurso_indeferido' }] : ['indeferido']
  if (col === 'cancelado_inss') return ['cancelado_inss']
  return [null]
}

const LIMITE_AGUARDANDO = 3
// 27/11/2026 (Bruno): protocolado sem NENHUM movimento no INSS (visto pela extensao) ha mais disso = cobrar retorno
const LIMITE_SEM_RETORNO = 20
// 27/11/2026 (Bruno): periodos do "Resultado por vendedora" (data em que o caso entrou no setor = contrato assinado)
const PERIODOS_VEND = [['tudo', 'Todo o período'], ['mes', 'Este mês'], ['mes_ant', 'Mês passado'], ['30d', 'Últimos 30 dias'], ['90d', 'Últimos 90 dias'], ['datas', 'Escolher datas']]
const intervaloVend = (per, de, ate) => {
  const h = hojeISO()
  const menos = (n) => { const d = new Date(h + 'T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
  const [a, m] = h.split('-').map(Number)
  const ini = (y, mm) => `${y}-${String(mm).padStart(2, '0')}-01`
  if (per === 'mes') return [ini(a, m), h]
  if (per === 'mes_ant') { const y = m === 1 ? a - 1 : a; const mm = m === 1 ? 12 : m - 1; return [ini(y, mm), menos(Number(h.slice(8, 10)))] }
  if (per === '30d') return [menos(29), h]
  if (per === '90d') return [menos(89), h]
  if (per === 'datas') return [de || null, ate || null]
  return [null, null]
}
const COLS_VEND = [
  ['total', 'Casos', 'Clientes da vendedora que entraram no Protocolo (contrato assinado), sem os cancelados pela KR. É a soma de Aguardando + No INSS + Conferir + Deferidos + Indeferidos + Canc. INSS.'],
  ['aguardando', 'Aguardando', 'Ainda não protocolados: na fila de protocolo ou com pendência de documento.'],
  ['no_inss', 'No INSS', 'Protocolados e em análise no INSS agora (inclui os em exigência e em recurso), ainda sem resultado.'],
  ['em_exigencia', 'Em exigência', 'Parte do "No INSS" que está em exigência AGORA.'],
  ['conferir', 'Conferir', 'O INSS já concluiu e a advogada ainda precisa conferir se foi deferido ou indeferido.'],
  ['deferidos', 'Deferidos', 'Deferidos (inclui recurso deferido), já conferidos.'],
  ['indeferidos', 'Indeferidos', 'Indeferidos (inclui recurso indeferido), já conferidos.'],
  ['canc_inss', 'Canc. INSS', 'O INSS cancelou o pedido (vai reprotocolar).'],
  ['taxa', '% def.', 'Deferidos ÷ (Deferidos + Indeferidos). Só conta quem já teve resultado.'],
  ['protocolados', 'Protocolados', 'Quantos dos Casos já foram protocolados alguma vez (qualquer situação depois do protocolo).'],
  ['ressalva', 'Ressalva', 'Venda liberada com ressalva/exceção (direito com ponto de atenção).'],
  ['sem_ia', 'Sem I.A', 'Contrato assinado sem a validação aprovada da I.A.'],
]
// 18/11/2026 (Bruno): dias ate a data (negativo = ja passou)
const diasAte = (iso) => (iso ? Math.round((new Date(String(iso).slice(0, 10) + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 86400000) : null)
const txtReprotocolar = (c) => {
  const d = diasAte(c.reprotocolar_em)
  if (d == null) return 'sem data para reprotocolar'
  return d > 0 ? `reprotocolar em ${fmtData(c.reprotocolar_em)} (faltam ${d} dia${d === 1 ? '' : 's'})` : `já pode reprotocolar (desde ${fmtData(c.reprotocolar_em)})`
}
const reais = (v) => (v == null || v === '' ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const hojeExtensoBR = () => { const t = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }); return t.charAt(0).toUpperCase() + t.slice(1) }

// 04/11 (Bruno): o INSS marcou CONCLUÍDA mas a extensão não conseguiu cravar deferido/indeferido
// (ex.: carta com nome fora do padrão "carta.concessao", ou sem despacho escrito). Concluído é SEMPRE
// deferido ou indeferido — então sobe com DESTAQUE FORTE pra a advogada consultar manual e marcar.
const ETAPAS_DECIDIDAS = ['deferido', 'indeferido', 'recurso_deferido', 'recurso_indeferido', 'cancelado']
// 04/11 (Bruno): o que a extensao nao leu com certeza SOBE como deferido (ou indeferido, se leu a carta de
// indeferimento) com marca conferir_resultado. O pos-deferimento so abre depois do "Conferido" da advogada.
const aConferir = (c) => !!c?.conferir_resultado || (/conclu/i.test(c?.situacao_inss || '') && !ETAPAS_DECIDIDAS.includes(c?.etapa))
// 05/11 (Bruno): o que esta em "Conferir resultado" NAO aparece em Deferidos/Indeferidos (nem conta).
// So entra la quando a advogada disser se e deferido ou indeferido.
const ehDef = (c) => ['deferido', 'recurso_deferido'].includes(c?.etapa) && !c?.conferir_resultado
const ehIndef = (c) => ['indeferido', 'recurso_indeferido'].includes(c?.etapa) && !c?.conferir_resultado
const rotuloConferir = (c) => c?.conferir_resultado
  ? (c.etapa === 'indeferido' ? 'INDEFERIDO · CONFERIR' : 'DEFERIDO · CONFERIR')
  : 'CONCLUÍDO · VER RESULTADO'

// 02/11 (Bruno): filtro pelo dia em que o caso SUBIU na situacao atual aqui no CRM (etapa_desde:
// a extensao/advogada marcou deferido, indeferido, exigencia...). Ex.: deferido que subiu hoje aparece
// em "Subiu hoje", mesmo que o INSS tenha anotado de madrugada do dia anterior.
const PERIODOS_ANOT = [['', 'Subiu: qualquer data'], ['hoje', 'Subiu hoje'], ['ontem', 'Subiu ontem'], ['semana', 'Subiu esta semana'], ['mes', 'Subiu este mês']]
// 02/11 (Bruno): nas abas de resultado so vale o "Subiu"; o filtro "Entrada" (dia em que o contrato
// entrou no setor) confundia ("Entrou hoje" em Deferidos nao mostra o que deferiu hoje) e some nessas abas.
const ABAS_RESULTADO = ['deferidos', 'indeferidos', 'pendencias']
// 09/11 (Bruno): uma regra so de pendencia — aberta (nao resolvida) e cliente em etapa ativa, em 4 grupos
// 09/11 (Bruno): pendencia = cliente que NAO deu pra protocolar (pendencia_docs) ou em exigencia; fila/protocolado nao contam
const ETAPAS_PEND_ATIVAS = ['pendencia_docs', 'exigencia']
const GRUPOS_PEND = [
  { k: 'documento', rot: '📄 Documento', cor: '#b45309' },
  { k: 'requerimento_aberto', rot: '📂 Pedido em aberto no INSS', cor: '#7c3aed' },
  { k: 'exigencia_inss', rot: '⚠️ Exigência do INSS', cor: '#ea580c' },
  { k: 'complementacao_guia', rot: '🧾 Complementação de guia', cor: '#0d9488' },
]
const grupoPend = (p) => p.categoria === 'complementacao_guia' ? 'complementacao_guia' : p.categoria === 'requerimento_aberto' ? 'requerimento_aberto'
  : (p.tipo === 'exigencia_inss' || p.categoria === 'exigencia_inss') ? 'exigencia_inss' : 'documento'
const pendAbertaAtiva = (p) => p.status !== 'resolvida' && ETAPAS_PEND_ATIVAS.includes(p.etapa)
const dataAnotacao = (c) => c.etapa_desde || c.ultima_movimentacao_em || null
function noPeriodo(ts, per) {
  if (!per) return true
  const d = diaBR(ts)
  if (!d) return false
  const hoje = hojeISO()
  if (per === 'hoje') return d === hoje
  if (per === 'ontem') return d === somaHoje(-1)
  if (per === 'mes') return d.slice(0, 7) === hoje.slice(0, 7) && d <= hoje
  // 07/12/2026 (Bruno): semana do INSS = SABADO a SEXTA (mesma regra do protocolo_painel)
  if (per === 'semana') { const dow = new Date(hoje + 'T12:00:00').getDay(); return d >= somaHoje(-((dow + 1) % 7)) && d <= hoje }
  return true
}

export default function Protocolo() {
  const { profile } = useAuth()
  const isMobile = useIsMobile()
  const [toast, mostrar] = useToast()
  const [lista, setLista] = useState(null)
  const [alertas, setAlertas] = useState([])
  const [pend, setPend] = useState([])
  const [pendGrupo, setPendGrupo] = useState('todas')   // 09/11: filtro da aba Pendencias
  const [feed, setFeed] = useState([])
  const [painel, setPainel] = useState(null)
  // 27/11/2026 (Bruno): "Resultado por vendedora" com periodo (data de entrada no setor) e contas que fecham
  const [perVend, setPerVend] = useState('tudo')
  const [vendDe, setVendDe] = useState('')
  const [vendAte, setVendAte] = useState('')
  const [porVend, setPorVend] = useState(null)
  const [verLegenda, setVerLegenda] = useState(false)
  const pedidoVend = useRef(0)
  const [aba, setAba] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 860 ? 'inicio' : 'inicio'))   // 05/11 (Bruno): abre no Inicio

  // 04/11 (Bruno): abas que nao cabem na tela — alem das setas do teclado, agora da para ARRASTAR com o mouse
  // e clicar nas setas ‹ › das pontas. Sem re-render no arrasto (mexe direto no scroll); seta so muda quando precisa.
  const abasEl = useRef(null)
  const abasDrag = useRef(null)
  const colEls = useRef({})   // 01/12/2026: atalhos do Quadro (ir direto pra coluna)
  const [abasLado, setAbasLado] = useState('')   // '' | 'e' | 'd' | 'ed' = tem aba escondida a esquerda/direita
  const abasRef = useCallback((el) => {
    if (abasEl.current && abasEl.current._sair) abasEl.current._sair()
    abasEl.current = el
    if (!el) return
    let raf = 0
    const medir = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const v = (el.scrollLeft > 2 ? 'e' : '') + (el.scrollLeft + el.clientWidth < el.scrollWidth - 2 ? 'd' : '')
        setAbasLado(o => (o === v ? o : v))
      })
    }
    el._medir = medir
    el.addEventListener('scroll', medir, { passive: true })
    window.addEventListener('resize', medir)
    medir()
    el._sair = () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', medir); window.removeEventListener('resize', medir) }
  }, [])
  useEffect(() => {   // a aba escolhida sempre fica a vista
    const el = abasEl.current
    if (!el) return
    const on = el.querySelector('[data-on="1"]')
    if (on && (on.offsetLeft < el.scrollLeft || on.offsetLeft + on.offsetWidth > el.scrollLeft + el.clientWidth)) {
      el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' })
    }
    if (el._medir) el._medir()
  }, [aba])
  const abasArrasto = {
    onPointerDown: (e) => { if (e.pointerType === 'mouse' && e.button === 0) abasDrag.current = { x: e.clientX, s: e.currentTarget.scrollLeft, moveu: false } },
    onPointerMove: (e) => {
      const d = abasDrag.current
      if (!d) return
      const dx = e.clientX - d.x
      if (!d.moveu && Math.abs(dx) < 5) return
      if (!d.moveu) { d.moveu = true; try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_) { /* ok */ } }
      e.currentTarget.scrollLeft = d.s - dx
    },
    onPointerUp: () => { setTimeout(() => { abasDrag.current = null }, 0) },
    onPointerLeave: () => { if (abasDrag.current && !abasDrag.current.moveu) abasDrag.current = null; else setTimeout(() => { abasDrag.current = null }, 0) },
    onClickCapture: (e) => { if (abasDrag.current && abasDrag.current.moveu) { e.preventDefault(); e.stopPropagation() } },
  }
  const abasRolar = (s) => { const el = abasEl.current; if (el) el.scrollBy({ left: s * Math.max(180, el.clientWidth * 0.7), behavior: 'smooth' }) }
  const abasSeta = (lado) => (
    <button type="button" aria-label={lado === 'e' ? 'Ver abas anteriores' : 'Ver mais abas'} onClick={() => abasRolar(lado === 'e' ? -1 : 1)}
      style={{ position: 'absolute', top: 1, bottom: 1, [lado === 'e' ? 'left' : 'right']: 1, width: 46, border: 'none', cursor: 'pointer', padding: '0 7px', zIndex: 2,
        display: 'flex', alignItems: 'center', justifyContent: lado === 'e' ? 'flex-start' : 'flex-end',
        background: `linear-gradient(${lado === 'e' ? 90 : 270}deg, #fff 55%, rgba(255,255,255,0))`, borderRadius: lado === 'e' ? '13px 0 0 13px' : '0 13px 13px 0' }}>
      <span style={{ width: 26, height: 26, borderRadius: 999, display: 'grid', placeItems: 'center', background: '#fff', boxShadow: '0 1px 4px rgba(15,23,42,.28)', color: '#0f172a', fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{lado === 'e' ? '‹' : '›'}</span>
    </button>
  )
  const [busca, setBusca] = useState('')
  const [fPerfil, setFPerfil] = useState('')
  const [fVend, setFVend] = useState('')
  const [fPeriodo, setFPeriodo] = useState('')
  const [fAnot, setFAnot] = useState('')   // 02/11: Hoje / Ontem / Semana / Mes pela ultima anotacao
  const [verCancelados, setVerCancelados] = useState(false)
  const [cpfAberto, setCpfAberto] = useState(null)
  // 26/11/2026 (Bruno): cliente com dois filhos tem um caso por filho -> abre o caso certo pelo id (quando a lista traz)
  const [casoAberto, setCasoAberto] = useState(null)
  const abrir = (cpf, casoId) => { setCasoAberto(casoId || null); setCpfAberto(cpf) }
  const [modal, setModal] = useState(null)
  const [arrastando, setArrastando] = useState(null)
  const [colHover, setColHover] = useState(null)
  const [feedDias, setFeedDias] = useState(7)
  const [feedTipo, setFeedTipo] = useState('')
  const [importAberto, setImportAberto] = useState(false)
  const [atualizadoEm, setAtualizadoEm] = useState(null)
  const [carregando, setCarregando] = useState(false)
  // 29/10 — pendencias resolvidas pelo Acompanhamento de clientes, para a advogada refazer
  const [refazer, setRefazer] = useState([])
  const [guias, setGuias] = useState([])   // 05/11: aba Complementacao de guia
  const [gerando, setGerando] = useState({})   // id -> 'gerando' | mensagem de erro
  const [inicioAberto, setInicioAberto] = useState({ conferir: true })   // 05/11: grupos abertos no Inicio
  // 14/12/2026 (Bruno): prazo de 30 dias do INSS (venceu / vence nos proximos dias). So leitura: protocolo_prazo_30d_lista.
  // Conta desde o protocolo ou desde a ultima exigencia resolvida; exigencia aberta fica fora. Limites em app_config.
  const [prazo30, setPrazo30] = useState({ limite: 30, aviso: 7, itens: [] })

  const souAcomp = profile?.role === 'admin' || profile?.protocolo_papel === 'acompanhamento'

  const carregar = useCallback(async () => {
    setCarregando(true)
    const [l, a, p, rf, gu] = await Promise.all([
      supabase.rpc('protocolo_lista'),
      supabase.rpc('protocolo_alertas'),
      supabase.rpc('protocolo_pendencias_lista'),
      supabase.rpc('protocolo_refazer_lista'),
      supabase.rpc('protocolo_complementacao_lista'),
    ])
    setRefazer(Array.isArray(rf.data) ? rf.data : [])
    setGuias(Array.isArray(gu.data) ? gu.data : [])
    if (l.error) mostrar('Erro ao carregar: ' + l.error.message, 'erro')
    setLista(Array.isArray(l.data) ? l.data : [])
    setAlertas(Array.isArray(a.data) ? a.data : [])
    setPend(Array.isArray(p.data) ? p.data : [])
    setAtualizadoEm(new Date())
    setCarregando(false)
  }, [mostrar])

  const carregarFeed = useCallback(async () => {
    const { data } = await supabase.rpc('protocolo_feed', { p_dias: feedDias, p_tipo: feedTipo || null })
    setFeed(Array.isArray(data) ? data : [])
  }, [feedDias, feedTipo])

  const carregarPainel = useCallback(async () => {
    const { data } = await supabase.rpc('protocolo_painel')
    setPainel(data || {})
  }, [])

  useEffect(() => { carregar() }, [carregar])
  const carregarPrazo30 = useCallback(async () => {
    try {
      const { data } = await supabase.rpc('protocolo_prazo_30d_lista')
      if (data && data.ok) setPrazo30({ limite: data.limite || 30, aviso: data.aviso || 7, itens: Array.isArray(data.itens) ? data.itens : [] })
    } catch (_) { /* sem o prazo de 30 dias o Inicio segue normal */ }
  }, [])
  useEffect(() => { carregarPrazo30(); const t = setInterval(carregarPrazo30, 300000); return () => clearInterval(t) }, [carregarPrazo30])
  useEffect(() => { const t = setInterval(carregar, 60000); return () => clearInterval(t) }, [carregar])
  useEffect(() => { if (aba === 'acompanhamento') carregarFeed() }, [aba, carregarFeed])
  useEffect(() => { if (aba === 'painel') carregarPainel() }, [aba, carregarPainel])
  useEffect(() => {
    if (aba !== 'painel') return
    const [de, ate] = intervaloVend(perVend, vendDe, vendAte)
    if (perVend === 'datas' && (!de || !ate)) return
    const n = ++pedidoVend.current
    setPorVend(null)
    supabase.rpc('protocolo_painel_vendedoras', { p_de: de, p_ate: ate }).then(({ data }) => {
      if (n === pedidoVend.current) setPorVend(Array.isArray(data) ? data : [])
    })
  }, [aba, perVend, vendDe, vendAte, painel])
  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape' && !modal) setCpfAberto(null) }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [modal])

  const tudoMudou = useCallback(() => {
    carregar()
    carregarPrazo30()
    if (aba === 'acompanhamento') carregarFeed()
    if (aba === 'painel') carregarPainel()
  }, [carregar, carregarPrazo30, carregarFeed, carregarPainel, aba])

  useEffect(() => { if (!cpfAberto) setCasoAberto(null) }, [cpfAberto])
  // CPFs com mais de um caso (um por filho) -> chip no card
  const cpfMultiFilho = useMemo(() => { const n = {}; (lista || []).forEach(c => { n[c.cpf] = (n[c.cpf] || 0) + 1 }); return new Set(Object.keys(n).filter(k => n[k] > 1)) }, [lista])
  const perfis = useMemo(() => [...new Set((lista || []).map(c => c.perfil_label).filter(Boolean))].sort(), [lista])
  const vendedoras = useMemo(() => [...new Set((lista || []).map(c => c.vendedora_nome).filter(Boolean))].sort(), [lista])

  const filtrada = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const qd = soDig(busca)
    const hoje = hojeISO()
    return (lista || []).filter(c => {
      if (q && !(String(c.nome || '').toLowerCase().includes(q) || (qd.length >= 3 && c.cpf.includes(qd)))) return false
      if (fPerfil && c.perfil_label !== fPerfil) return false
      if (fVend && c.vendedora_nome !== fVend) return false
      if (fPeriodo && !ABAS_RESULTADO.includes(aba)) {
        const d = diaBR(c.entrou_setor_em)
        if (fPeriodo === 'hoje' && d !== hoje) return false
        if (fPeriodo === '7' && diasDesde(c.entrou_setor_em) > 7) return false
        if (fPeriodo === '30' && diasDesde(c.entrou_setor_em) > 30) return false
      }
      if (fAnot && !noPeriodo(dataAnotacao(c), fAnot)) return false
      return true
    })
  }, [lista, busca, fPerfil, fVend, fPeriodo, fAnot, aba])

  // 09/11: clientes com pendencia aberta em etapa ativa -> grupos de cada um
  const gruposDoCaso = useMemo(() => {
    const m = {}
    ;(pend || []).filter(pendAbertaAtiva).forEach(p => { (m[p.caso_id] = m[p.caso_id] || {})[grupoPend(p)] = ((m[p.caso_id] || {})[grupoPend(p)] || 0) + 1 })
    return m
  }, [pend])
  const temPend = (c) => !!gruposDoCaso[c.id]

  const conta = useMemo(() => {
    const L = lista || []
    const hoje = hojeISO()
    return {
      hoje: L.filter(c => diaBR(c.entrou_setor_em) === hoje).length,
      fila: L.filter(c => c.etapa === 'aguardando_protocolo').length,
      protocolados: L.filter(c => c.etapa === 'protocolado' || c.etapa === 'recurso').length,
      pendencias: L.filter(temPend).length,
      deferidos: L.filter(ehDef).length,
      indeferidos: L.filter(ehIndef).length,
      conferir: L.filter(aConferir).length,
      canceladosInss: L.filter(c => c.etapa === 'cancelado_inss').length,
      indefSemMotivo: L.filter(c => ehIndef(c) && !c.motivo).length,
      atrasados: L.filter(c => c.etapa === 'aguardando_protocolo' && diasDesde(c.etapa_desde) > LIMITE_AGUARDANDO).length,
    }
  }, [lista, gruposDoCaso])

  // 02/11: com "Subiu" escolhido, o numero das abas segue o periodo (os cards do topo continuam o total)
  const contaAba = useMemo(() => {
    if (!fAnot) return conta
    const L = filtrada
    return {
      ...conta,
      hoje: L.filter(c => diaBR(c.entrou_setor_em) === hojeISO()).length,
      fila: L.filter(c => c.etapa === 'aguardando_protocolo').length,
      protocolados: L.filter(c => c.etapa === 'protocolado' || c.etapa === 'recurso').length,
      pendencias: L.filter(temPend).length,
      deferidos: L.filter(ehDef).length,
      indeferidos: L.filter(ehIndef).length,
      conferir: L.filter(aConferir).length,
      canceladosInss: L.filter(c => c.etapa === 'cancelado_inss').length,
    }
  }, [fAnot, filtrada, conta, gruposDoCaso])

  const abrirAcao = (caso, acao, inicial) => setModal({ caso, acao, inicial })

  function soltar(col) {
    const c = (lista || []).find(x => x.id === arrastando)
    setArrastando(null); setColHover(null)
    if (!c) return
    const colAtual = COLUNAS.find(k => k.etapas.includes(c.etapa))?.key
    if (colAtual === col) return
    const [acao, inicial] = acaoDoDrop(c, col)
    if (acao) abrirAcao(c, acao, inicial)
  }

  async function acaoPendencia(id, acao) {
    const { data, error } = await supabase.rpc('protocolo_pendencia_acao', { p_id: id, p_acao: acao, p_obs: null })
    if (error || !data?.ok) { mostrar(error?.message || data?.erro || 'erro', 'erro'); return }
    mostrar(acao === 'avisado' ? 'Responsável avisado — registrado' : 'Pendência resolvida')
    tudoMudou()
  }

  // 04/11: advogada conferiu no INSS que o resultado lido pela extensao esta certo -> tira a marca
  // (se for deferido, ai sim abre o pos-deferimento). Se estiver errado, e so arrastar pra coluna certa.
  async function confirmarResultado(c) {
    const { data, error } = await supabase.rpc('protocolo_confirmar_resultado', { p_caso: c.id })
    if (error || !data?.ok) { mostrar(error?.message || data?.erro || 'erro', 'erro'); return }
    mostrar(`${c.nome?.split(' ')[0] || 'Caso'}: ${c.etapa === 'indeferido' ? 'indeferido' : 'deferido'} conferido`)
    tudoMudou()
  }

  // 05/11 (Bruno): em "Conferir resultado" a advogada diz ONDE o caso fica.
  //  - ja marcado como deferido e e deferido  -> confirma (abre o Acompanhamento na hora)
  //  - ja marcado como indeferido             -> escolhe o motivo (isso confirma)
  //  - qualquer outro caso                    -> formulario normal de deferido/indeferido (com o print do INSS)
  function conferirComo(c, res) {
    const rec = c.etapa === 'recurso' || c.etapa === 'recurso_deferido' || c.etapa === 'recurso_indeferido'
    if (res === 'def') {
      if (c.conferir_resultado && ['deferido', 'recurso_deferido'].includes(c.etapa)) return confirmarResultado(c)
      return rec ? abrirAcao(c, 'recurso_resultado', { resultado: 'recurso_deferido' }) : abrirAcao(c, 'deferido')
    }
    if (['indeferido', 'recurso_indeferido'].includes(c.etapa)) return abrirAcao(c, 'definir_motivo')
    return rec ? abrirAcao(c, 'recurso_resultado', { resultado: 'recurso_indeferido' }) : abrirAcao(c, 'indeferido')
  }
  const botoesConferir = (c, larguraTotal) => (
    <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', width: larguraTotal ? '100%' : undefined }}>
      <button onClick={(e) => { e.stopPropagation(); conferirComo(c, 'def') }} title="Conferi no INSS: é DEFERIDO" style={{ ...btn(cores.ok), padding: '7px 10px', fontSize: 12, flex: larguraTotal ? 1 : undefined, justifyContent: 'center' }}>✅ Deferido</button>
      <button onClick={(e) => { e.stopPropagation(); conferirComo(c, 'ind') }} title="Conferi no INSS: é INDEFERIDO" style={{ ...btn(cores.perigo), padding: '7px 10px', fontSize: 12, flex: larguraTotal ? 1 : undefined, justifyContent: 'center' }}>⛔ Indeferido</button>
    </span>
  )

  // ------------------------------------------------------------ pecas
  const kpi = ({ rot, n, sub, cor, alvo, icone }) => (
    <button key={rot} onClick={() => alvo && setAba(alvo)} style={{
      ...card, padding: '14px 16px', textAlign: 'left', cursor: alvo ? 'pointer' : 'default', fontFamily: 'inherit',
      border: aba === alvo ? `1.5px solid ${hexA(cor, 0.6)}` : card.border, position: 'relative', overflow: 'hidden', minWidth: 0,
    }}>
      <div style={{ position: 'absolute', right: -14, top: -14, width: 70, height: 70, borderRadius: 999, background: hexA(cor, 0.09) }} />
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: cores.suave }}>{icone} {rot}</div>
      <div style={{ fontSize: 30, fontWeight: 800, color: cor, lineHeight: 1.1, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{lista ? n : '—'}</div>
      {sub && <div style={{ fontSize: 12, color: cores.suave, marginTop: 2 }}>{sub}</div>}
    </button>
  )

  const cartao = (c, compacto) => {
    const et = etapaInfo(c.etapa)
    const dias = diasDesde(c.etapa_desde)
    const conferir = aConferir(c)
    const atrasado = (c.etapa === 'aguardando_protocolo' && dias > LIMITE_AGUARDANDO) || (c.etapa === 'exigencia' && !!c.exigencia_prazo && c.exigencia_prazo <= somaHoje(5))
      || (c.etapa === 'cancelado_inss' && !!c.reprotocolar_em && diasAte(c.reprotocolar_em) <= 0)
    return (
      <div
        key={c.id}
        draggable={!isMobile}
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; setArrastando(c.id) }}
        onDragEnd={() => { setArrastando(null); setColHover(null) }}
        onClick={() => abrir(c.cpf, c.id)}
        className="kr-cartao"
        style={{
          background: conferir ? '#fff5f5' : '#fff', borderRadius: 14,
          border: conferir ? `2px solid ${cores.perigo}` : `1px solid ${cores.cardBorda}`, padding: compacto ? 11 : 13,
          boxShadow: conferir ? `0 0 0 3px ${hexA(cores.perigo, 0.18)}` : (arrastando === c.id ? sombras.cardHover : '0 1px 2px rgba(15,23,42,.05)'),
          cursor: isMobile ? 'pointer' : 'grab',
          opacity: arrastando === c.id ? 0.55 : 1, transition: 'box-shadow .15s, transform .15s', position: 'relative',
        }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ width: 34, height: 34, borderRadius: 11, background: hexA(et.cor, 0.12), color: et.cor, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 12.5, flexShrink: 0 }}>{iniciais(c.nome)}</div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 750, color: cores.texto, lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.nome || 'Sem nome'}</div>
            <div style={{ fontSize: 11.5, color: cores.suave, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{fmtCpf(c.cpf)} · 👶 {fmtData(c.filho_dn)}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 9 }}>
          {conferir && <Chip cor={cores.perigo} forte>🔴 {rotuloConferir(c)}</Chip>}
          {c.conferir_resultado && (
            <button onClick={(e) => { e.stopPropagation(); confirmarResultado(c) }} title="Já conferi no INSS: o resultado está certo"
              style={{ ...btn(cores.perigo, false), padding: '2px 9px', fontSize: 11.5, fontWeight: 800 }}>✔ Conferido</button>
          )}
          <Chip cor="#475569">{c.perfil_label}</Chip>
          {cpfMultiFilho.has(c.cpf) && <Chip cor="#7c3aed" forte>👶 2 filhos</Chip>}
          {c.sem_validacao_ia && <Chip cor={cores.perigo} forte>SEM I.A</Chip>}
          {c.tem_ressalva && <Chip cor="#b45309">ressalva</Chip>}
          {c.pend_abertas > 0 && <Chip cor={cores.alerta}>📌 {c.pend_abertas}</Chip>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 9, fontSize: 11.5, color: cores.suave, gap: 6 }}>
          <span style={{ color: atrasado ? cores.perigo : cores.suave, fontWeight: atrasado ? 800 : 500 }}>
            {c.etapa === 'exigencia' && c.exigencia_prazo ? `prazo ${fmtData(c.exigencia_prazo)}`
              : c.etapa === 'cancelado_inss' ? txtReprotocolar(c)
              : c.numero_protocolo && c.etapa === 'protocolado' ? `nº ${c.numero_protocolo}`
              : `há ${dias} dia${dias === 1 ? '' : 's'}`}
          </span>
          <span style={{ display: 'flex', gap: 8 }}>
            {c.n_alertas > 0 && <span title="alertas da I.A">⚠ {c.n_alertas}</span>}
            <span title="documentos">📎 {c.n_docs}</span>
            {c.tem_parecer && <span title="parecer da I.A pronto" style={{ color: cores.roxo }}>✦</span>}
          </span>
        </div>
      </div>
    )
  }

  const filtros = (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 0 }}>
        <span style={{ position: 'absolute', left: 11, top: 9, color: cores.suave, fontSize: 14 }}>⌕</span>
        <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar nome ou CPF"
          style={{ width: '100%', padding: '9px 12px 9px 30px', borderRadius: 11, border: `1px solid ${hexA('#0f172a', 0.12)}`, fontSize: 13.5, boxSizing: 'border-box', background: '#fff' }} />
      </div>
      {[[fPerfil, setFPerfil, 'Todos os perfis', perfis], [fVend, setFVend, 'Todas as vendedoras', vendedoras]].map(([val, set, ph, ops], i) => (
        <select key={i} value={val} onChange={e => set(e.target.value)} style={{ padding: '9px 10px', borderRadius: 11, border: `1px solid ${hexA('#0f172a', 0.12)}`, fontSize: 13, background: '#fff', maxWidth: 220 }}>
          <option value="">{ph}</option>
          {ops.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ))}
      {!ABAS_RESULTADO.includes(aba) && (
        <select value={fPeriodo} onChange={e => setFPeriodo(e.target.value)} style={{ padding: '9px 10px', borderRadius: 11, border: `1px solid ${hexA('#0f172a', 0.12)}`, fontSize: 13, background: '#fff' }}>
          <option value="">Entrada: qualquer data</option>
          <option value="hoje">Entrou hoje</option>
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
        </select>
      )}
      <select value={fAnot} onChange={e => setFAnot(e.target.value)} title="Filtra pelo dia em que o caso subiu nesta situação aqui no CRM" style={{ padding: '9px 10px', borderRadius: 11, border: `1px solid ${fAnot ? cores.azul : hexA('#0f172a', 0.12)}`, fontSize: 13, background: fAnot ? hexA(cores.azul, 0.06) : '#fff', fontWeight: fAnot ? 700 : 400 }}>
        {PERIODOS_ANOT.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
      {(busca || fPerfil || fVend || fPeriodo || fAnot) && <button onClick={() => { setBusca(''); setFPerfil(''); setFVend(''); setFPeriodo(''); setFAnot('') }} style={{ ...btn('#475569', false), padding: '8px 11px', fontSize: 12 }}>Limpar</button>}
    </div>
  )

  // ------------------------------------------------------------ quadro
  // 01/12/2026 (Bruno): Deferidos, Indeferidos e Cancelados INSS ficam no fim do quadro (a direita) e,
  // em tela de notebook, a barra de rolagem lateral fica fora da tela. Atalhos no topo levam direto a cada coluna.
  const irColuna = (k) => { const el = colEls.current[k]; if (el) el.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }) }
  const nCancKR = (lista || []).filter(c => c.etapa === 'cancelado').length
  const atalhoQuadro = (cor) => ({ background: hexA(cor, 0.1), color: cor, border: `1px solid ${hexA(cor, 0.35)}`, borderRadius: 999,
    padding: '4px 11px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' })
  const quadro = (
    <>
    {!isMobile && (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', margin: '0 0 10px' }}>
        <span style={{ fontSize: 12, color: cores.suave, marginRight: 2 }}>Ir para:</span>
        {COLUNAS.map(col => {
          const et = etapaInfo(col.key)
          const n = filtrada.filter(c => col.etapas.includes(c.etapa)).length
          return (
            <button key={col.key} onClick={() => irColuna(col.key)} style={atalhoQuadro(et.cor)}>
              {col.key === 'deferido' ? 'Deferidos' : col.key === 'indeferido' ? 'Indeferidos' : et.label} <span style={{ opacity: 0.8 }}>{n}</span>
            </button>
          )
        })}
        {nCancKR > 0 && (
          <button onClick={() => { setVerCancelados(true); setTimeout(() => colEls.current.__cancelados?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) }}
            style={atalhoQuadro(cores.suave)}>
            Cancelados pela KR <span style={{ opacity: 0.8 }}>{nCancKR}</span>
          </button>
        )}
      </div>
    )}
    <div style={{ overflowX: 'auto', paddingBottom: 8, margin: '0 -4px' }}>
      <div style={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: isMobile ? '82vw' : 'minmax(250px, 1fr)', gap: 12, padding: '0 4px', minWidth: isMobile ? 'auto' : COLUNAS.length * 250 }}>
        {COLUNAS.map(col => {
          const et = etapaInfo(col.key)
          const itens = filtrada.filter(c => col.etapas.includes(c.etapa))
            .sort((a, b) => col.key === 'aguardando_protocolo' ? new Date(a.etapa_desde) - new Date(b.etapa_desde)
              : col.key === 'exigencia' ? String(a.exigencia_prazo || '9').localeCompare(String(b.exigencia_prazo || '9'))
              : new Date(b.ultima_movimentacao_em) - new Date(a.ultima_movimentacao_em))
          const alvo = arrastando && colHover === col.key
          return (
            <div key={col.key} ref={el => { colEls.current[col.key] = el }}
              onDragOver={e => { if (arrastando) { e.preventDefault(); setColHover(col.key) } }}
              onDragLeave={() => setColHover(h => (h === col.key ? null : h))}
              onDrop={e => { e.preventDefault(); soltar(col.key) }}
              style={{
                background: alvo ? hexA(et.cor, 0.09) : 'rgba(241,245,249,.75)', borderRadius: 18, padding: 10,
                border: `1.5px ${alvo ? 'dashed' : 'solid'} ${alvo ? et.cor : 'rgba(15,23,42,.05)'}`,
                minHeight: 420, transition: 'background .15s, border-color .15s', display: 'flex', flexDirection: 'column', gap: 10,
              }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 4px 2px' }}>
                <span style={{ width: 9, height: 9, borderRadius: 999, background: et.cor, boxShadow: `0 0 0 4px ${hexA(et.cor, 0.15)}` }} />
                <span style={{ fontSize: 13, fontWeight: 800, color: cores.texto, flex: 1 }}>{col.key === 'deferido' ? 'Deferidos' : col.key === 'indeferido' ? 'Indeferidos' : et.label}</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: et.cor, background: hexA(et.cor, 0.12), borderRadius: 999, padding: '1px 9px' }}>{itens.length}</span>
              </div>
              <div style={{ display: 'grid', gap: 9, alignContent: 'start', overflowY: 'auto', maxHeight: 'calc(100vh - 330px)', minHeight: 60, paddingRight: 2 }}>
                {itens.map(c => cartao(c, true))}
                {itens.length === 0 && (
                  <div style={{ fontSize: 12.5, color: cores.suave, textAlign: 'center', padding: '22px 8px', border: `1.5px dashed ${hexA('#0f172a', 0.1)}`, borderRadius: 14 }}>
                    {arrastando ? 'Solte aqui' : 'Nenhum caso'}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {!isMobile && <div style={{ fontSize: 12, color: cores.suave, marginTop: 10 }}>Arraste o card para a coluna da nova etapa — o formulário abre pedindo o que é obrigatório (número, termo, imagem do INSS…). Clique no card para abrir a ficha.</div>}
      {(lista || []).some(c => c.etapa === 'cancelado') && (
        <label style={{ fontSize: 12.5, color: cores.suave, display: 'inline-flex', gap: 6, alignItems: 'center', marginTop: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={verCancelados} onChange={e => setVerCancelados(e.target.checked)} /> mostrar cancelados ({(lista || []).filter(c => c.etapa === 'cancelado').length})
        </label>
      )}
      {verCancelados && (
        <div ref={el => { colEls.current.__cancelados = el }} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10, marginTop: 10 }}>
          {filtrada.filter(c => c.etapa === 'cancelado').map(c => cartao(c, true))}
        </div>
      )}
    </div>
    </>
  )

  // ------------------------------------------------------------ listas
  const listaDaAba = useMemo(() => {
    const hoje = hojeISO()
    const L = filtrada
    if (aba === 'conferir') return L.filter(aConferir).sort((a, b) => new Date(b.ultima_movimentacao_em || 0) - new Date(a.ultima_movimentacao_em || 0))
    if (aba === 'hoje') return L.filter(c => diaBR(c.entrou_setor_em) === hoje)
    if (aba === 'fila') return L.filter(c => c.etapa === 'aguardando_protocolo').sort((a, b) => new Date(a.etapa_desde) - new Date(b.etapa_desde))
    if (aba === 'protocolados') return L.filter(c => c.etapa === 'protocolado' || c.etapa === 'recurso').sort((a, b) => String(a.data_protocolo || '').localeCompare(String(b.data_protocolo || '')))
    if (aba === 'pendencias') return L.filter(c => temPend(c) && (pendGrupo === 'todas' || gruposDoCaso[c.id][pendGrupo])).sort((a, b) => String(a.exigencia_prazo || '9999').localeCompare(String(b.exigencia_prazo || '9999')))
    if (aba === 'deferidos' || aba === 'indeferidos') return L.filter(aba === 'deferidos' ? ehDef : ehIndef).sort((a, b) => new Date(dataAnotacao(b) || 0) - new Date(dataAnotacao(a) || 0))
    if (aba === 'cancelados_inss') return L.filter(c => c.etapa === 'cancelado_inss').sort((a, b) => String(a.reprotocolar_em || '9999').localeCompare(String(b.reprotocolar_em || '9999')))
    return L
  }, [filtrada, aba, pendGrupo, gruposDoCaso])

  const infoDaLinha = (c) => {
    if (aba === 'conferir') return <span style={{ color: cores.perigo, fontWeight: 800 }}>{c.conferir_resultado ? `${rotuloConferir(c)} — ${c.conferir_motivo || 'conferir no INSS'}` : 'CONCLUÍDO no INSS sem resultado lido — consultar manual'}{c.numero_protocolo ? ` · nº ${c.numero_protocolo}` : ''}</span>
    if (aba === 'fila') { const d = diasDesde(c.etapa_desde); return <span style={{ color: d > LIMITE_AGUARDANDO ? cores.perigo : cores.texto, fontWeight: 800 }}>esperando há {d} dia{d === 1 ? '' : 's'}</span> }
    if (aba === 'protocolados') { const d = diasDesde(c.data_protocolo || c.etapa_desde); return <span><b>{c.numero_protocolo || '—'}</b> · {d} dia{d === 1 ? '' : 's'} sem resposta</span> }
    if (aba === 'pendencias') { const g = gruposDoCaso[c.id] || {}; return <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{GRUPOS_PEND.filter(x => g[x.k]).map(x => <Chip key={x.k} cor={x.cor}>{x.rot}{g[x.k] > 1 ? ` · ${g[x.k]}` : ''}</Chip>)}{c.etapa === 'exigencia' && c.exigencia_prazo ? <span style={{ color: cores.perigo, fontWeight: 800, fontSize: 12 }}>prazo {fmtData(c.exigencia_prazo)}</span> : null}</span> }
    if (aba === 'deferidos' || aba === 'indeferidos') return <span title={`Resultado: ${fmtData(c.data_resultado)}${c.ultima_movimentacao_em ? ' · INSS anotou ' + fmtDataHora(c.ultima_movimentacao_em) : ''}`}>subiu {fmtDataHora(dataAnotacao(c))}{c.motivo ? ` · ${c.motivo}` : ''}{c.nb ? ` · NB ${c.nb}` : ''}</span>
    if (aba === 'cancelados_inss') {
      const d = diasAte(c.reprotocolar_em)
      return <span>cancelado {fmtData(c.cancel_inss_data)} · <b style={{ color: d != null && d <= 0 ? cores.perigo : cores.texto }}>{txtReprotocolar(c)}</b>{c.numero_protocolo ? ` · nº antigo ${c.numero_protocolo}` : ''}{c.cancel_inss_obs ? <span style={{ display: 'block', color: cores.suave, marginTop: 2 }}>💬 {c.cancel_inss_obs}</span> : null}</span>
    }
    return <span>entrou {fmtDataHora(c.entrou_setor_em)}</span>
  }

  const listaView = (
    <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
      {!isMobile && (
        <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1fr 1.2fr 1.6fr 1fr 210px', gap: 12, padding: '11px 16px', fontSize: 11, fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: cores.suave, background: '#f8fafc', borderBottom: `1px solid ${cores.cardBorda}` }}>
          <div>Cliente</div><div>Filho</div><div>Perfil</div><div>Situação</div><div>Vendedora</div><div style={{ textAlign: 'right' }}>Ação</div>
        </div>
      )}
      {listaDaAba.length === 0 && <div style={{ padding: 36, textAlign: 'center', color: cores.suave }}>{lista ? 'Nada aqui por enquanto.' : 'Carregando…'}</div>}
      {listaDaAba.map(c => {
        const et = etapaInfo(c.etapa)
        const prox = (ACOES_POR_ETAPA[c.etapa] || [])[0]
        return isMobile ? (
          <div key={c.id} onClick={() => abrir(c.cpf, c.id)} style={{ padding: 14, borderBottom: `1px solid ${cores.cardBorda}`, cursor: 'pointer' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 14.5, color: cores.texto }}>{c.nome}</div>
                <div style={{ fontSize: 12, color: cores.suave, marginTop: 2 }}>{fmtCpf(c.cpf)} · 👶 {fmtData(c.filho_dn)}</div>
              </div>
              <Chip cor={et.cor} forte>{et.curto}</Chip>
            </div>
            <div style={{ fontSize: 12.5, marginTop: 6 }}>{infoDaLinha(c)}</div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
              <Chip cor="#475569">{c.perfil_label}</Chip>
              {c.sem_validacao_ia && <Chip cor={cores.perigo} forte>SEM I.A</Chip>}
              {c.tem_ressalva && <Chip cor="#b45309">ressalva</Chip>}
            </div>
            {aba === 'cancelados_inss' ? (
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button onClick={(e) => { e.stopPropagation(); abrirAcao(c, 'cancelado_inss_dados', { cancel_data: c.cancel_inss_data || '', reprotocolar_em: c.reprotocolar_em || '', obs: c.cancel_inss_obs || '' }) }} style={{ ...btn(ACOES.cancelado_inss_dados.cor, false), flex: 1, justifyContent: 'center' }}>📝 Editar</button>
                <button onClick={(e) => { e.stopPropagation(); abrirAcao(c, 'protocolado') }} style={{ ...btn(ACOES.protocolado.cor), flex: 1, justifyContent: 'center' }}>📨 Reprotocolar</button>
              </div>
            ) : aba === 'conferir' ? <div style={{ marginTop: 10 }}>{botoesConferir(c, true)}</div> : prox && prox !== 'observacao' && (
              <button onClick={(e) => { e.stopPropagation(); abrirAcao(c, prox) }} style={{ ...btn(ACOES[prox].cor), marginTop: 10, width: '100%', justifyContent: 'center' }}>{ACOES[prox].icone} {ACOES[prox].titulo}</button>
            )}
          </div>
        ) : (
          <div key={c.id} onClick={() => abrir(c.cpf, c.id)} className="kr-linha" style={{ display: 'grid', gridTemplateColumns: '2.2fr 1fr 1.2fr 1.6fr 1fr 210px', gap: 12, padding: '12px 16px', borderBottom: `1px solid ${cores.cardBorda}`, alignItems: 'center', cursor: 'pointer' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0 }}>
              <div style={{ width: 34, height: 34, borderRadius: 11, background: hexA(et.cor, 0.12), color: et.cor, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 12.5, flexShrink: 0 }}>{iniciais(c.nome)}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 750, fontSize: 13.5, color: cores.texto, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nome}</div>
                <div style={{ fontSize: 12, color: cores.suave, fontVariantNumeric: 'tabular-nums', display: 'flex', gap: 6, alignItems: 'center' }}>
                  {fmtCpf(c.cpf)}{c.sem_validacao_ia && <Chip cor={cores.perigo} forte>SEM I.A</Chip>}{c.tem_ressalva && <Chip cor="#b45309">ressalva</Chip>}
                </div>
              </div>
            </div>
            <div style={{ fontSize: 12.5, color: cores.texto }}>{fmtData(c.filho_dn)}{cpfMultiFilho.has(c.cpf) && <> <Chip cor="#7c3aed" forte>2 filhos</Chip></>}</div>
            <div><Chip cor="#475569">{c.perfil_label}</Chip></div>
            <div style={{ fontSize: 12.5, minWidth: 0 }}><Chip cor={et.cor} forte>{et.curto}</Chip> <span style={{ marginLeft: 4 }}>{infoDaLinha(c)}</span></div>
            <div style={{ fontSize: 12.5, color: cores.suave, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.vendedora_nome || '—'}</div>
            <div style={{ textAlign: 'right' }}>
              {aba === 'cancelados_inss' ? (
                <span style={{ display: 'inline-flex', gap: 6 }}>
                  <button onClick={(e) => { e.stopPropagation(); abrirAcao(c, 'cancelado_inss_dados', { cancel_data: c.cancel_inss_data || '', reprotocolar_em: c.reprotocolar_em || '', obs: c.cancel_inss_obs || '' }) }} style={{ ...btn(ACOES.cancelado_inss_dados.cor, false), padding: '7px 10px', fontSize: 12 }}>📝 Editar</button>
                  <button onClick={(e) => { e.stopPropagation(); abrirAcao(c, 'protocolado') }} style={{ ...btn(ACOES.protocolado.cor), padding: '7px 10px', fontSize: 12 }}>📨 Reprotocolar</button>
                </span>
              ) : aba === 'conferir' ? botoesConferir(c) : prox && prox !== 'observacao' ? (
                <button onClick={(e) => { e.stopPropagation(); abrirAcao(c, prox) }} style={{ ...btn(ACOES[prox].cor), padding: '7px 11px', fontSize: 12 }}>{ACOES[prox].icone} {ACOES[prox].titulo.replace('Marcar como ', '')}</button>
              ) : <span style={{ fontSize: 12, color: cores.azul, fontWeight: 700 }}>Abrir ficha →</span>}
            </div>
          </div>
        )
      })}
    </div>
  )

  // ------------------------------------------------------------ acompanhamento (Sthefany)
  const blocoAlertas = alertas.length > 0 && (
    <div style={{ ...card, padding: 16, background: 'linear-gradient(135deg,#fff1f2,#ffe4e6)', border: '1px solid #fecdd3' }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', color: '#9f1239', textTransform: 'uppercase', marginBottom: 10 }}>🔴 {alertas.length} alerta{alertas.length === 1 ? '' : 's'}</div>
      <div style={{ display: 'grid', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
        {alertas.map((a, i) => (
          <div key={i} onClick={() => abrir(a.cpf)} style={{ display: 'flex', gap: 10, alignItems: 'center', background: '#fff', borderRadius: 10, padding: '8px 12px', cursor: 'pointer', border: '1px solid #fecdd3' }}>
            <span style={{ fontWeight: 800, color: '#9f1239', fontSize: 13, flex: '0 0 auto', maxWidth: '45%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nome}</span>
            <span style={{ fontSize: 13, color: '#4c0519', minWidth: 0 }}>{a.texto}</span>
          </div>
        ))}
      </div>
    </div>
  )

  const blocoPendencias = (
    <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${cores.cardBorda}` }}>
        <div style={{ fontWeight: 800, fontSize: 14.5 }}>📌 Pendências abertas <span style={{ color: cores.suave, fontWeight: 600 }}>({pend.length})</span></div>
      </div>
      {pend.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: cores.suave, fontSize: 13 }}>Nenhuma pendência aberta. 🎉</div>}
      {pend.map(p => {
        const venceu = p.prazo && p.prazo < hojeISO()
        const cor = p.status === 'avisado' ? cores.azul : cores.alerta
        return (
          <div key={p.id} style={{ padding: '12px 16px', borderBottom: `1px solid ${cores.cardBorda}`, display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.4fr 2fr 1fr auto', gap: 10, alignItems: 'center' }}>
            <div style={{ minWidth: 0, cursor: 'pointer' }} onClick={() => abrir(p.cpf, p.caso_id)}>
              <div style={{ fontWeight: 800, fontSize: 13.5, color: cores.texto }}>{p.nome}</div>
              <div style={{ fontSize: 12, color: cores.suave }}>{fmtCpf(p.cpf)} · {etapaInfo(p.etapa).curto}</div>
            </div>
            <div style={{ fontSize: 13, color: cores.texto, minWidth: 0 }}>
              <Chip cor={cor} forte>{p.status === 'avisado' ? 'AVISADO' : 'ABERTA'}</Chip> {p.descricao}
            </div>
            <div style={{ fontSize: 12, color: cores.suave }}>
              <div>👤 {p.responsavel || '—'}</div>
              <div style={{ color: p.dias_aberta > 2 && p.status === 'aberta' ? cores.perigo : cores.suave, fontWeight: p.dias_aberta > 2 ? 700 : 500 }}>aberta há {p.dias_aberta} dia(s){p.prazo ? ` · prazo ${fmtData(p.prazo)}` : ''}{venceu ? ' · VENCIDA' : ''}</div>
              {p.avisado_em && <div>avisado por {p.avisado_por} {fmtDataHora(p.avisado_em)}</div>}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: isMobile ? 'flex-start' : 'flex-end' }}>
              {p.status === 'aberta' && <button onClick={() => acaoPendencia(p.id, 'avisado')} style={{ ...btn(cores.azul, false), padding: '6px 10px', fontSize: 12 }}>📣 Responsável avisado</button>}
              <button onClick={() => acaoPendencia(p.id, 'resolvida')} style={{ ...btn(cores.ok), padding: '6px 10px', fontSize: 12 }}>✔ Resolvido</button>
            </div>
          </div>
        )
      })}
    </div>
  )

  const blocoFeed = (
    <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderBottom: `1px solid ${cores.cardBorda}` }}>
        <div style={{ fontWeight: 800, fontSize: 14.5 }}>📰 Atualizações</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <select value={feedDias} onChange={e => setFeedDias(Number(e.target.value))} style={{ padding: '6px 8px', borderRadius: 9, fontSize: 12.5 }}>
            <option value={1}>Hoje</option><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option>
          </select>
          <select value={feedTipo} onChange={e => setFeedTipo(e.target.value)} style={{ padding: '6px 8px', borderRadius: 9, fontSize: 12.5 }}>
            <option value="">Todos os tipos</option>
            {Object.entries(ROTULO_EVENTO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
          </select>
        </div>
      </div>
      <div style={{ maxHeight: 620, overflowY: 'auto' }}>
        {feed.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: cores.suave, fontSize: 13 }}>Nada no período.</div>}
        {feed.map(e => (
          <div key={e.id} style={{ display: 'flex', gap: 12, padding: '11px 16px', borderBottom: `1px solid ${cores.cardBorda}` }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: hexA(etapaInfo(e.etapa_para).cor, 0.1), display: 'grid', placeItems: 'center', flexShrink: 0 }}>{ICONE_EVENTO[e.tipo] || '•'}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13.5, color: cores.texto }}>
                <b style={{ cursor: 'pointer' }} onClick={() => abrir(e.cpf)}>{e.nome}</b> — {e.texto || ROTULO_EVENTO[e.tipo] || e.tipo}
              </div>
              <div style={{ fontSize: 11.5, color: cores.suave, marginTop: 2 }}>
                {e.feito_por_nome} · {fmtDataHora(e.feito_em)}
                {e.anexo_url && <> · <button onClick={() => abrirArquivo(e.anexo_url)} style={{ border: 'none', background: 'transparent', color: cores.azul, cursor: 'pointer', fontWeight: 700, padding: 0, fontFamily: 'inherit', fontSize: 11.5 }}>ver anexo</button></>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  const acompanhamento = (
    <div style={{ display: 'grid', gap: 16 }}>
      {blocoAlertas || <div style={{ ...card, padding: 16, color: cores.ok, fontWeight: 700, fontSize: 13.5 }}>✔ Nenhum alerta no momento.</div>}
      {souAcomp && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={() => setImportAberto(true)} style={btn('#0f766e', false)}>⬆ Importar protocolos antigos</button>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1.25fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
        {blocoPendencias}
        {blocoFeed}
      </div>
    </div>
  )

  // 05/11 (Bruno): exigencia registrada sem motivo -> a advogada escolhe aqui (vira o "subtipo")
  async function motivoExig(pendId, v) {
    if (!v) return
    const { data, error } = await supabase.rpc('protocolo_pendencia_acao', { p_id: pendId, p_acao: 'motivo', p_obs: v })
    if (error || !data?.ok) { mostrar(error?.message || data?.erro || 'erro', 'erro'); return }
    mostrar('Motivo da exigência salvo')
    tudoMudou()
  }

  // ------------------------------------------------------------ inicio (05/11, Bruno)
  // Tarefas da advogada, no mesmo formato do Inicio do Acompanhamento: clica na setinha e abre.
  const inicioView = (() => {
    const L = lista || []
    const conf = L.filter(aConferir).sort((a, b) => new Date(a.ultima_movimentacao_em || a.etapa_desde || 0) - new Date(b.ultima_movimentacao_em || b.etapa_desde || 0))
    const fila = L.filter(c => c.etapa === 'aguardando_protocolo').sort((a, b) => new Date(a.etapa_desde) - new Date(b.etapa_desde))
    const indef = L.filter(c => ehIndef(c) && !c.motivo).sort((a, b) => new Date(dataAnotacao(b) || 0) - new Date(dataAnotacao(a) || 0))
    const filaAtras = fila.filter(c => diasDesde(c.etapa_desde) > LIMITE_AGUARDANDO).length
    // 27/11/2026 (Bruno): em analise no INSS sem retorno. So protocolado (exigencia, resultado e "conferir" ficam fora).
    // Conta pela ultima movimentacao VISTA NO INSS (ultima_mov_inss: acao da equipe nao zera); sem movimento = data do protocolo.
    const semRetorno = L.filter(c => c.etapa === 'protocolado' && !aConferir(c))
      .map(c => ({ ...c, _diasInss: diasDesde(c.ultima_mov_inss || c.data_protocolo || c.etapa_desde) }))
      .filter(c => c._diasInss > LIMITE_SEM_RETORNO)
      .sort((a, b) => b._diasInss - a._diasInss)
    // 05/11 (Bruno): exigencia sem motivo. Sem registro da advogada (so o robo viu) = registrar; registrada sem motivo = escolher o motivo.
    const exigMot = L.filter(c => c.etapa === 'exigencia').map(c => {
      const adv = (pend || []).filter(p => p.caso_id === c.id && p.tipo === 'exigencia_inss' && p.da_advogada)
      return { ...c, _semRegistro: adv.length === 0, _semMotivo: adv.filter(p => !p.subtipo) }
    }).filter(c => c._semRegistro || c._semMotivo.length > 0)
      .sort((a, b) => String(a.exigencia_prazo || '9999').localeCompare(String(b.exigencia_prazo || '9999')))
    const selMotivo = (p) => (
      <select key={p.id} defaultValue="" onChange={e => motivoExig(p.id, e.target.value)} onClick={e => e.stopPropagation()}
        title={p.descricao} style={{ padding: '6px 8px', borderRadius: 9, border: `1.5px solid #ea580c`, fontSize: 12, fontFamily: 'inherit', fontWeight: 700, color: '#9a3412', background: '#fff7ed', maxWidth: 240 }}>
        <option value="" disabled>Motivo: {String(p.descricao || '').slice(0, 28)}{String(p.descricao || '').length > 28 ? '…' : ''}</option>
        {MOTIVOS_EXIG.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
      </select>
    )
    const linha = (c, i, { sub, acoes, alerta, onAbrir }) => (
      <div key={c.id || i} className="kr-linha" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderTop: i ? `1px solid ${cores.cardBorda}` : 'none', flexWrap: 'wrap', ...(alerta ? { background: hexA(cores.perigo, 0.06), boxShadow: `inset 4px 0 0 ${cores.perigo}` } : {}) }}>
        <div onClick={onAbrir} style={{ flex: '1 1 240px', minWidth: 0, cursor: 'pointer' }}>
          <div style={{ fontSize: 14, fontWeight: 750, color: alerta ? cores.perigo : cores.texto }}>{c.nome}</div>
          <div style={{ fontSize: 12.5, color: cores.suave, marginTop: 3 }}>{sub}</div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>{acoes}</div>
      </div>
    )
    const prazo30Venceu = (prazo30.itens || []).filter(c => c.venceu)
    const prazo30Vence = (prazo30.itens || []).filter(c => !c.venceu)
    const apsCurta = (a) => String(a || '').replace(/^AG[ÊE]NCIA DA PREVID[ÊE]NCIA SOCIAL\s*/i, 'APS ').trim()
    const subPrazo30 = (c) => {
      const falta = prazo30.limite - c.dias
      return <>{fmtCpf(c.cpf)} · {c.vendedora_nome || '—'}{c.numero_protocolo ? ` · nº ${c.numero_protocolo}` : ''}{c.aps ? ` · ${apsCurta(c.aps)}` : ''} · protocolado em {fmtData(c.data_protocolo)}
        {c.origem === 'exigencia' ? <> · exigência resolvida em {fmtData(c.exig_resolvida_em)} (conta desde aí)</> : null}
        {' · '}<b style={{ color: c.venceu ? cores.perigo : '#a16207' }}>{c.dias} dias{c.venceu ? ` · venceu em ${fmtData(c.vence_em)}` : falta === 0 ? ' · vence hoje' : ` · vence em ${fmtData(c.vence_em)} (faltam ${falta})`}</b></>
    }
    const fichaBtn = (cpf, casoId) => <button key="f" onClick={() => abrir(cpf, casoId)} style={{ ...btn('#475569', false), padding: '6px 10px', fontSize: 12 }}>Abrir ficha</button>
    const grupos = [
      { k: 'conferir', icone: '🔴', tit: 'Conferir resultado no INSS', cor: cores.perigo, itens: conf, extra: 'o INSS concluiu — diga se é deferido ou indeferido',
        linha: (c, i) => linha(c, i, { alerta: true, onAbrir: () => abrir(c.cpf, c.id),
          sub: <>{fmtCpf(c.cpf)} · {c.perfil_label} · {c.vendedora_nome || '—'}{c.numero_protocolo ? ` · nº ${c.numero_protocolo}` : ''} · <b style={{ color: cores.perigo }}>{c.conferir_resultado ? `${rotuloConferir(c)}` : 'CONCLUÍDO sem resultado lido'}</b>{c.ultima_movimentacao_em ? ` · INSS ${fmtDataHora(c.ultima_movimentacao_em)}` : ''}</>,
          acoes: [fichaBtn(c.cpf, c.id), <span key="b">{botoesConferir(c)}</span>] }) },
      // 14/12/2026 (Bruno): prazo de 30 dias do INSS
      { k: 'prazo30', icone: '⏰', tit: `Passou de ${prazo30.limite} dias sem decisão do INSS`, cor: cores.perigo, itens: prazo30Venceu, extra: 'conferir no Meu INSS e cobrar',
        linha: (c, i) => linha(c, i, { alerta: true, onAbrir: () => abrir(c.cpf, c.id), sub: subPrazo30(c), acoes: [fichaBtn(c.cpf, c.id)] }) },
      { k: 'prazo30av', icone: '🟡', tit: `Vence o prazo de ${prazo30.limite} dias em até ${prazo30.aviso} dias`, cor: '#ca8a04', itens: prazo30Vence, extra: 'acompanhar antes de vencer',
        linha: (c, i) => linha(c, i, { onAbrir: () => abrir(c.cpf, c.id), sub: subPrazo30(c), acoes: [fichaBtn(c.cpf, c.id)] }) },
      { k: 'exigmot', icone: '⚠️', tit: 'Exigências: registrar o motivo', cor: '#ea580c', itens: exigMot, extra: 'sem motivo a exigência não vai para o Acompanhamento resolver',
        linha: (c, i) => linha(c, i, { alerta: !!c.exigencia_prazo && c.exigencia_prazo <= somaHoje(3), onAbrir: () => abrir(c.cpf, c.id),
          sub: <>{fmtCpf(c.cpf)} · {c.perfil_label} · {c.vendedora_nome || '—'}{c.numero_protocolo ? ` · nº ${c.numero_protocolo}` : ''}{c.exigencia_prazo ? <b style={{ color: '#c2410c' }}> · prazo {fmtData(c.exigencia_prazo)}</b> : ''} · {c._semRegistro ? <b style={{ color: '#c2410c' }}>a extensão viu a exigência — registre o que o INSS pediu</b> : `${c._semMotivo.length} exigência(s) sem motivo`}</>,
          acoes: [fichaBtn(c.cpf, c.id), ...(c._semRegistro
            ? [<button key="r" onClick={() => abrirAcao(c, 'exigencia')} style={{ ...btn('#ea580c'), padding: '6px 10px', fontSize: 12 }}>⚠️ Registrar exigência</button>]
            : c._semMotivo.map(selMotivo))] }) },
      { k: 'fila', icone: '🗂️', tit: 'Fila de protocolo', cor: '#2563eb', itens: fila, extra: filaAtras ? `${filaAtras} há mais de ${LIMITE_AGUARDANDO} dias` : 'em dia',
        linha: (c, i) => { const d = diasDesde(c.etapa_desde); const atr = d > LIMITE_AGUARDANDO
          return linha(c, i, { alerta: atr, onAbrir: () => abrir(c.cpf, c.id),
            sub: <>{fmtCpf(c.cpf)} · {c.perfil_label} · {c.vendedora_nome || '—'}{c.sem_validacao_ia ? ' · SEM I.A' : ''}{c.tem_ressalva ? ' · ressalva' : ''} · <b style={{ color: atr ? cores.perigo : '#2563eb' }}>esperando há {d} dia{d === 1 ? '' : 's'}</b></>,
            acoes: [fichaBtn(c.cpf, c.id), <button key="p" onClick={() => abrirAcao(c, 'protocolado')} style={{ ...btn(ACOES.protocolado.cor), padding: '6px 10px', fontSize: 12 }}>📨 Protocolado</button>] }) } },
      { k: 'semretorno', icone: '⏳', tit: 'Em análise sem retorno do INSS', cor: '#7c3aed', itens: semRetorno, extra: `sem nenhum movimento no INSS há mais de ${LIMITE_SEM_RETORNO} dias — conferir no Meu INSS`,
        linha: (c, i) => linha(c, i, { alerta: c._diasInss > 30, onAbrir: () => abrir(c.cpf, c.id),
          sub: <>{fmtCpf(c.cpf)} · {c.perfil_label} · {c.vendedora_nome || '—'}{c.numero_protocolo ? ` · nº ${c.numero_protocolo}` : ''}{c.data_protocolo ? ` · protocolado em ${fmtData(c.data_protocolo)}` : ''}{c.setor_inss ? ` · ${c.setor_inss}` : ''} · <b style={{ color: c._diasInss > 30 ? cores.perigo : '#7c3aed' }}>{c._diasInss} dias sem movimento no INSS</b></>,
          acoes: [fichaBtn(c.cpf, c.id)] }) },
      { k: 'refazer', icone: '✅', tit: 'Pendências resolvidas para refazer', cor: cores.ok, itens: refazer, extra: 'o Acompanhamento resolveu — refaça o caso',
        linha: (it, i) => linha({ ...it, id: it.id }, i, { alerta: RESOLUCOES_NEGATIVAS.includes(it.resolucao), onAbrir: () => abrir(it.cpf, it.caso_id),
          sub: <>{fmtCpf(it.cpf)} · {it.vendedora_nome || '—'} · faltava: {String(it.descricao || '').slice(0, 80)}{String(it.descricao || '').length > 80 ? '…' : ''} · <b style={{ color: RESOLUCOES_NEGATIVAS.includes(it.resolucao) ? cores.perigo : cores.ok }}>{rotResolucao(it.categoria, it.resolucao)}</b> · {fmtDataHora(it.resolvida_em)}</>,
          acoes: [fichaBtn(it.cpf, it.caso_id), <button key="d" onClick={() => setAba('refazer')} style={{ ...btn(cores.roxo, false), padding: '6px 10px', fontSize: 12 }}>✦ Ver defesa</button>,
            podeErrado(it, it.etapa) && <button key="e" onClick={() => abrirAcao({ id: it.caso_id, nome: it.nome, cpf: it.cpf }, 'ainda_errado', { mesma_pendencia: String(it.id) })} style={{ ...btn(cores.perigo, false), padding: '6px 10px', fontSize: 12 }}>❌ Ainda está errado</button>,
            <button key="r" onClick={() => marcarRefeito(it)} style={{ ...btn(cores.ok), padding: '6px 10px', fontSize: 12 }}>✔ Refeito</button>] }) },
      { k: 'indef', icone: '⛔', tit: 'Indeferidos sem motivo', cor: '#b91c1c', itens: indef, extra: 'coloque o motivo — é ele que mostra o que não protocolar',
        linha: (c, i) => linha(c, i, { onAbrir: () => abrir(c.cpf, c.id),
          sub: <>{fmtCpf(c.cpf)} · {c.perfil_label} · {c.vendedora_nome || '—'} · indeferido {fmtDataHora(dataAnotacao(c))}</>,
          acoes: [fichaBtn(c.cpf, c.id), <button key="m" onClick={() => abrirAcao(c, 'definir_motivo')} style={{ ...btn('#b91c1c'), padding: '6px 10px', fontSize: 12 }}>📝 Colocar motivo</button>] }) },
    ]
    const total = grupos.reduce((n, g) => n + g.itens.length, 0)
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ ...card, padding: '12px 16px', fontSize: 13.5, color: cores.texto, background: 'linear-gradient(135deg,#ffffff 40%,#eef2ff)' }}>
          <b>{hojeExtensoBR()}</b> · {total ? <>você tem <b>{total}</b> tarefa{total === 1 ? '' : 's'}. Clique na setinha para abrir cada uma.</> : 'nada pendente por aqui. 🎉'}
        </div>
        {grupos.map(g => {
          const n = g.itens.length
          const aberto = !!inicioAberto[g.k] && n > 0
          return (
            <div key={g.k} style={{ ...card, padding: 0, overflow: 'hidden', opacity: n ? 1 : 0.6 }}>
              <button onClick={() => n && setInicioAberto(m => ({ ...m, [g.k]: !m[g.k] }))} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '13px 16px', border: 'none', background: n ? hexA(g.cor, 0.06) : '#fff', cursor: n ? 'pointer' : 'default', fontFamily: 'inherit', textAlign: 'left', borderBottom: aberto ? `1px solid ${cores.cardBorda}` : 'none', flexWrap: 'wrap' }}>
                <span style={{ width: 16, color: cores.suave, fontSize: 13 }}>{n ? (aberto ? '▾' : '▸') : ''}</span>
                <span style={{ fontSize: 18 }}>{g.icone}</span>
                <span style={{ fontSize: 14.5, fontWeight: 800, color: cores.texto }}>{g.tit}</span>
                {g.extra && n > 0 && <span style={{ fontSize: 12, color: cores.suave }}>· {g.extra}</span>}
                <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 800, color: n ? g.cor : cores.suave, background: n ? hexA(g.cor, 0.12) : '#f1f5f9', borderRadius: 999, padding: '2px 11px' }}>{n || 'nada'}</span>
              </button>
              {aberto && g.itens.map((c, i) => g.linha(c, i))}
            </div>
          )
        })}
      </div>
    )
  })()

  // ------------------------------------------------------------ complementacao de guia (05/11, Bruno)
  // Todas as clientes que precisam complementar guia: antes do protocolo (pendencia) e exigencia do INSS.
  // O Acompanhamento resolve; quando a cliente paga, registra o VALOR.
  const guiaView = (() => {
    const abertas = guias.filter(g => g.status !== 'resolvida' && g.resolucao !== 'vai_pagar')
    const vai = guias.filter(g => g.status !== 'resolvida' && g.resolucao === 'vai_pagar')
    const pagas = guias.filter(g => g.status === 'resolvida' && g.resolucao === 'pagou')
    const nao = guias.filter(g => g.resolucao === 'nao_paga')
    const total = pagas.reduce((n, g) => n + Number(g.resolucao_valor || 0), 0)
    const sit = (g) => g.status === 'resolvida'
      ? (g.resolucao === 'pagou' ? <b style={{ color: cores.ok }}>pagou {reais(g.resolucao_valor)} · {fmtDataHora(g.resolvida_em)}</b>
        : g.resolucao === 'nao_paga' ? <b style={{ color: cores.perigo }}>não vai pagar{g.resolucao_texto ? ` — ${g.resolucao_texto}` : ''}</b>
        : <b>{rotResolucao('complementacao_guia', g.resolucao)}</b>)
      : g.resolucao === 'vai_pagar' ? <b style={{ color: '#2563eb' }}>vai pagar até {fmtData(g.resolucao_data || g.prazo)}</b>
      : <b style={{ color: '#b45309' }}>aberta há {diasDesde(g.aberta_em)} dia{diasDesde(g.aberta_em) === 1 ? '' : 's'}</b>
    const bloco = (tit, itens, cor) => itens.length > 0 && (
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '11px 16px', fontWeight: 800, fontSize: 14, background: hexA(cor, 0.07), color: cores.texto, display: 'flex', gap: 8, alignItems: 'center' }}>
          {tit}<span style={{ fontSize: 12.5, fontWeight: 800, color: cor, background: hexA(cor, 0.12), borderRadius: 999, padding: '1px 10px' }}>{itens.length}</span>
        </div>
        {itens.map((g, i) => (
          <div key={g.id} className="kr-linha" onClick={() => abrir(g.cpf, g.caso_id)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderTop: i ? `1px solid ${cores.cardBorda}` : 'none', flexWrap: 'wrap', cursor: 'pointer' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, fontWeight: 750, color: cores.texto }}>{g.nome}</span>
                <Chip cor={g.de_exigencia ? '#ea580c' : '#475569'}>{g.de_exigencia ? 'exigência do INSS' : 'antes do protocolo'}</Chip>
              </div>
              <div style={{ fontSize: 12.5, color: cores.suave, marginTop: 3 }}>{fmtCpf(g.cpf)} · {g.perfil_label} · {g.vendedora_nome || '—'} · {String(g.descricao || '').slice(0, 90)}{g.de_exigencia && g.exigencia_prazo && g.status !== 'resolvida' ? <b style={{ color: '#c2410c' }}> · prazo INSS {fmtData(g.exigencia_prazo)}</b> : ''}</div>
            </div>
            <div style={{ fontSize: 12.5, textAlign: 'right' }}>{sit(g)}</div>
          </div>
        ))}
      </div>
    )
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(4, minmax(0,1fr))', gap: 12 }}>
          {[['Abertas', abertas.length, '#b45309', 'esperando o Acompanhamento'], ['Vai pagar', vai.length, '#2563eb', 'data combinada'], ['Pagas (60 dias)', pagas.length, cores.ok, `${reais(total)} no total`], ['Não vai pagar', nao.length, cores.perigo, 'você decide o caso']].map(([r, n, cor, sub]) => (
            <div key={r} style={{ ...card, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: cores.suave }}>{r}</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: cor, marginTop: 4 }}>{n}</div>
              <div style={{ fontSize: 12, color: cores.suave }}>{sub}</div>
            </div>
          ))}
        </div>
        {guias.length === 0 && <div style={{ ...card, padding: 36, textAlign: 'center', color: cores.suave }}>Nenhuma complementação de guia por enquanto. Ao registrar a exigência, escolha o motivo "Complementação de guia".</div>}
        {bloco('🧾 Abertas', abertas, '#b45309')}
        {bloco('📅 Vai pagar', vai, '#2563eb')}
        {bloco('✅ Pagas', pagas, cores.ok)}
        {bloco('⛔ Não vai pagar', nao, cores.perigo)}
      </div>
    )
  })()

  // ------------------------------------------------------------ painel
  const painelView = !painel ? <div style={{ ...card, padding: 30, textAlign: 'center', color: cores.suave }}>Carregando números…</div> : (() => {
    const per = painel.periodos || {}
    const linhas = [['entrada', 'Entraram', cores.azul], ['protocolado', 'Protocolados', '#8b5cf6'], ['deferido', 'Deferidos', cores.ok], ['indeferido', 'Indeferidos', cores.perigo], ['exigencia', 'Exigências', '#ea580c']]
    const maxEtapa = Math.max(1, ...Object.values(painel.por_etapa || {}))
    const maxMot = Math.max(1, ...(painel.motivos || []).map(m => m.n))
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(5, minmax(0,1fr))', gap: 12 }}>
          {linhas.map(([k, r, cor]) => (
            <div key={k} style={{ ...card, padding: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: cores.suave }}>{r}</div>
              <div style={{ display: 'flex', gap: 14, marginTop: 8, alignItems: 'flex-end' }}>
                {[['hoje', 'hoje'], ['semana', 'semana'], ['mes', 'mês']].map(([kk, rr]) => (
                  <div key={kk}>
                    <div style={{ fontSize: kk === 'mes' ? 26 : 18, fontWeight: 800, color: kk === 'mes' ? cor : cores.texto, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{per[k]?.[kk] ?? 0}</div>
                    <div style={{ fontSize: 11, color: cores.suave, marginTop: 3 }}>{rr}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0,1fr))', gap: 16, alignItems: 'start' }}>
          <div style={{ ...card, padding: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 12 }}>Casos por etapa</div>
            {painel.por_etapa?.a_conferir > 0 && (
              <div style={{ marginBottom: 9 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span>🔴 Conferir resultado</span><b style={{ color: cores.perigo }}>{painel.por_etapa.a_conferir}</b></div>
                <div style={{ height: 8, borderRadius: 99, background: '#eef2f7', marginTop: 4 }}><div style={{ height: 8, borderRadius: 99, width: `${(100 * painel.por_etapa.a_conferir) / maxEtapa}%`, background: cores.perigo }} /></div>
              </div>
            )}
            {ETAPAS.filter(e => painel.por_etapa?.[e.key]).map(e => (
              <div key={e.key} style={{ marginBottom: 9 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span>{e.icone} {e.label}</span><b>{painel.por_etapa[e.key]}</b></div>
                <div style={{ height: 8, borderRadius: 99, background: '#eef2f7', marginTop: 4 }}><div style={{ height: 8, borderRadius: 99, width: `${(100 * painel.por_etapa[e.key]) / maxEtapa}%`, background: e.cor }} /></div>
              </div>
            ))}
          </div>
          <div style={{ ...card, padding: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 12 }}>% de deferimento por perfil</div>
            {(painel.por_perfil || []).map(p => (
              <div key={p.perfil} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, gap: 8 }}>
                  <span>{p.perfil} <span style={{ color: cores.suave }}>({p.total})</span></span>
                  <b style={{ color: p.taxa == null ? cores.suave : p.taxa >= 70 ? cores.ok : p.taxa >= 40 ? cores.alerta : cores.perigo }}>{p.taxa == null ? 'sem resultado' : p.taxa + '%'}</b>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: '#eef2f7', marginTop: 4, display: 'flex', overflow: 'hidden' }}>
                  <div style={{ width: `${(100 * p.deferidos) / Math.max(1, p.total)}%`, background: cores.ok }} />
                  <div style={{ width: `${(100 * p.indeferidos) / Math.max(1, p.total)}%`, background: cores.perigo }} />
                </div>
                <div style={{ fontSize: 11, color: cores.suave, marginTop: 3 }}>{p.deferidos} deferidos · {p.indeferidos} indeferidos</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ ...card, padding: 18 }}>
              <div style={{ fontWeight: 800, marginBottom: 12 }}>Top motivos de indeferimento</div>
              {(painel.motivos || []).length === 0 && <div style={{ fontSize: 12.5, color: cores.suave }}>Nenhum indeferimento registrado ainda.</div>}
              {(painel.motivos || []).map(m => (
                <div key={m.motivo} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span>{m.motivo}</span><b>{m.n}</b></div>
                  <div style={{ height: 7, borderRadius: 99, background: '#eef2f7', marginTop: 4 }}><div style={{ height: 7, borderRadius: 99, width: `${(100 * m.n) / maxMot}%`, background: cores.perigo }} /></div>
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[['Entrada → protocolo', painel.tempo_ate_protocolo_dias], ['Protocolo → resposta', painel.tempo_resposta_inss_dias]].map(([r, v]) => (
                <div key={r} style={{ ...card, padding: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em' }}>{r}</div>
                  <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{v == null ? '—' : `${v} d`}</div>
                  <div style={{ fontSize: 11, color: cores.suave }}>tempo médio</div>
                </div>
              ))}
              <div style={{ ...card, padding: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em' }}>Exceção / liberação</div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{painel.excecoes?.total ?? 0}</div>
                <div style={{ fontSize: 11, color: cores.suave }}>{painel.excecoes?.deferidos ?? 0} deferidos · {painel.excecoes?.indeferidos ?? 0} indeferidos</div>
              </div>
              <div style={{ ...card, padding: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: cores.suave, textTransform: 'uppercase', letterSpacing: '.06em' }}>Sem validação I.A</div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6, color: painel.sem_validacao ? cores.perigo : cores.texto }}>{painel.sem_validacao ?? 0}</div>
                <div style={{ fontSize: 11, color: cores.suave }}>de {painel.total ?? 0} casos</div>
              </div>
            </div>
          </div>
        </div>
        {/* 05/11 (Bruno): exigencias por motivo e complementacao de guia */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }}>
          <div style={{ ...card, padding: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 12 }}>Exigências por motivo <span style={{ fontWeight: 500, fontSize: 12, color: cores.suave }}>(casos)</span></div>
            {(painel.exig_motivos || []).length === 0 && <div style={{ fontSize: 12.5, color: cores.suave }}>Nenhuma exigência registrada.</div>}
            {(painel.exig_motivos || []).map(m => { const mx = Math.max(1, ...(painel.exig_motivos || []).map(x => x.n)); return (
              <div key={m.motivo} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span style={{ color: m.motivo === 'Sem motivo' ? cores.suave : cores.texto }}>{m.motivo}</span><b>{m.n}</b></div>
                <div style={{ height: 7, borderRadius: 99, background: '#eef2f7', marginTop: 4 }}><div style={{ height: 7, borderRadius: 99, width: `${(100 * m.n) / mx}%`, background: m.motivo === 'Sem motivo' ? '#cbd5e1' : '#ea580c' }} /></div>
              </div>) })}
          </div>
          {(() => { const g = painel.complementacao || {}; const pct = g.protocolados ? Math.round((100 * (g.casos || 0)) / g.protocolados) : null; return (
            <div onClick={() => setAba('guia')} style={{ ...card, padding: 18, cursor: 'pointer' }}>
              <div style={{ fontWeight: 800 }}>🧾 Complementação de guia</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
                <span style={{ fontSize: 28, fontWeight: 800, color: '#b45309' }}>{pct == null ? '—' : pct + '%'}</span>
                <span style={{ fontSize: 12.5, color: cores.suave }}>dos casos protocolados precisaram complementar ({g.casos || 0} de {g.protocolados || 0})</span>
              </div>
              <div style={{ fontSize: 12.5, color: cores.suave, marginTop: 4 }}>{g.de_exigencia || 0} por exigência do INSS · {g.antes_protocolo || 0} antes do protocolo</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8, marginTop: 12 }}>
                {[['abertas', g.abertas, '#b45309'], ['vai pagar', g.vai_pagar, '#2563eb'], ['pagas', g.pagas, cores.ok], ['não paga', g.nao_paga, cores.perigo]].map(([r, n, cor]) => (
                  <div key={r} style={{ background: hexA(cor, 0.07), borderRadius: 10, padding: '8px 10px' }}><div style={{ fontSize: 18, fontWeight: 800, color: cor }}>{n || 0}</div><div style={{ fontSize: 11, color: cores.suave }}>{r}</div></div>
                ))}
              </div>
              <div style={{ fontSize: 12.5, marginTop: 10 }}>Pago pelas clientes: <b>{reais(g.valor_total || 0)}</b>{g.valor_medio ? <span style={{ color: cores.suave }}> · média {reais(g.valor_medio)}</span> : null}</div>
            </div>) })()}
        </div>
        {/* 05/11 (Bruno): o que NAO protocolar — indeferimento por perfil x motivo, vendedora e tipo de entrada */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0,1fr))', gap: 12 }}>
          {(painel.grupos || []).map(g => (
            <div key={g.grupo} style={{ ...card, padding: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: cores.suave }}>{g.grupo}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
                <span style={{ fontSize: 26, fontWeight: 800, color: g.taxa == null ? cores.suave : g.taxa >= 70 ? cores.ok : g.taxa >= 40 ? cores.alerta : cores.perigo }}>{g.taxa == null ? '—' : g.taxa + '%'}</span>
                <span style={{ fontSize: 12, color: cores.suave }}>de deferimento</span>
              </div>
              <div style={{ fontSize: 12, color: cores.suave, marginTop: 4 }}>{g.total} casos · {g.deferidos} deferidos · {g.indeferidos} indeferidos · {g.exigencias} com exigência</div>
            </div>
          ))}
        </div>
        <div style={{ ...card, padding: 18 }}>
          <div style={{ fontWeight: 800 }}>O que não protocolar · indeferimentos por perfil e motivo</div>
          <div style={{ fontSize: 12, color: cores.suave, margin: '2px 0 12px' }}>Cada linha é um tipo de caso que o INSS negou. Só conta resultado já conferido pela advogada.</div>
          {(painel.perfil_motivo || []).length === 0 && <div style={{ fontSize: 12.5, color: cores.suave }}>Nenhum indeferimento conferido ainda.</div>}
          <div style={{ display: 'grid', gap: 10 }}>
            {(painel.perfil_motivo || []).map((r, i) => (
              <div key={i} style={{ border: `1px solid ${cores.cardBorda}`, borderRadius: 12, padding: '10px 12px', background: hexA(cores.perigo, 0.03) }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip cor="#475569">{r.perfil}</Chip><b style={{ fontSize: 13, color: cores.perigo }}>{r.motivo}</b>
                  <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 800, color: cores.perigo }}>{r.n} indeferido{r.n === 1 ? '' : 's'}</span>
                </div>
                {(r.casos || []).map((x, j) => (
                  <div key={j} onClick={() => abrir(x.cpf)} style={{ fontSize: 12.5, color: cores.texto, marginTop: 6, cursor: 'pointer' }}>
                    <b>{x.nome}</b> <span style={{ color: cores.suave }}>· {x.vendedora || '—'}</span>{x.texto ? <span style={{ color: cores.suave }}> — {String(x.texto).slice(0, 220)}{String(x.texto).length > 220 ? '…' : ''}</span> : null}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          {/* 27/11/2026 (Bruno): periodo no canto superior direito + contas que fecham + o que e cada coluna */}
          <div style={{ padding: '14px 18px 8px', display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0, flex: '1 1 320px' }}>
              <div style={{ fontWeight: 800 }}>Resultado por vendedora</div>
              <div style={{ fontSize: 12, color: cores.suave, marginTop: 2 }}>
                Casos que entraram no setor {perVend === 'tudo' ? 'desde o início' : 'no período escolhido'} e onde cada um está hoje (sem os cancelados pela KR).{' '}
                <button onClick={() => setVerLegenda(v => !v)} style={{ border: 'none', background: 'none', padding: 0, color: cores.azul, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12 }}>
                  {verLegenda ? 'Esconder explicação' : 'ⓘ O que é cada coluna?'}
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <select value={perVend} onChange={e => setPerVend(e.target.value)} aria-label="Período"
                style={{ padding: '7px 10px', borderRadius: 10, border: `1px solid ${cores.cardBorda}`, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, background: '#fff', color: cores.texto }}>
                {PERIODOS_VEND.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {perVend === 'datas' && (
                <>
                  <input type="date" value={vendDe} onChange={e => setVendDe(e.target.value)} aria-label="De"
                    style={{ padding: '6px 8px', borderRadius: 10, border: `1px solid ${cores.cardBorda}`, fontFamily: 'inherit', fontSize: 13 }} />
                  <span style={{ fontSize: 12, color: cores.suave }}>até</span>
                  <input type="date" value={vendAte} onChange={e => setVendAte(e.target.value)} aria-label="Até"
                    style={{ padding: '6px 8px', borderRadius: 10, border: `1px solid ${cores.cardBorda}`, fontFamily: 'inherit', fontSize: 13 }} />
                </>
              )}
            </div>
          </div>
          {verLegenda && (
            <div style={{ margin: '0 18px 10px', padding: '10px 12px', background: '#f8fafc', border: `1px solid ${cores.cardBorda}`, borderRadius: 12, display: 'grid', gap: 5, fontSize: 12.5, color: cores.texto }}>
              {COLS_VEND.map(([k, l, d]) => <div key={k}><b>{l}:</b> <span style={{ color: cores.suave }}>{d}</span></div>)}
              <div style={{ color: cores.suave }}>O período olha a data em que o caso entrou no setor (contrato assinado). Ex.: "Este mês" = vendas do mês e como elas estão hoje.</div>
            </div>
          )}
          <div style={{ overflowX: 'auto' }}>
            {porVend === null ? <div style={{ padding: 24, textAlign: 'center', color: cores.suave, fontSize: 13 }}>Carregando…</div>
              : porVend.length === 0 ? <div style={{ padding: 24, textAlign: 'center', color: cores.suave, fontSize: 13 }}>Nenhum caso entrou no setor neste período.</div>
              : (() => {
                const soma = (k) => porVend.reduce((n, v) => n + Number(v[k] || 0), 0)
                const tot = { vendedora: 'Total' }
                COLS_VEND.forEach(([k]) => { if (k !== 'taxa') tot[k] = soma(k) })
                tot.taxa = tot.deferidos + tot.indeferidos > 0 ? Math.round((100 * tot.deferidos) / (tot.deferidos + tot.indeferidos)) : null
                const cor = (k, v) => {
                  if (k === 'taxa') return v.taxa == null ? cores.suave : v.taxa >= 70 ? cores.ok : v.taxa >= 40 ? cores.alerta : cores.perigo
                  const n = Number(v[k] || 0)
                  if (!n) return cores.suave
                  return { em_exigencia: '#ea580c', conferir: cores.perigo, deferidos: cores.ok, indeferidos: cores.perigo, canc_inss: '#b45309', ressalva: '#b45309', sem_ia: cores.perigo }[k] || cores.texto
                }
                const forte = ['total', 'em_exigencia', 'conferir', 'deferidos', 'indeferidos', 'taxa']
                const celula = (v, k, ehTotal) => (
                  <td key={k} style={{ padding: '9px 12px', textAlign: 'right', color: cor(k, v), fontWeight: ehTotal || (forte.includes(k) && (k === 'taxa' ? v.taxa != null : Number(v[k] || 0) > 0)) ? 800 : 500, whiteSpace: 'nowrap' }}>
                    {k === 'taxa' ? (v.taxa == null ? '—' : v.taxa + '%') : v[k]}
                  </td>
                )
                return (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 980 }}>
                    <thead>
                      <tr style={{ color: cores.suave, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                        <th style={{ textAlign: 'left', padding: '10px 14px', borderBottom: `1px solid ${cores.cardBorda}`, fontWeight: 800 }}>Vendedora</th>
                        {COLS_VEND.map(([k, l, d]) => (
                          <th key={k} title={d} style={{ textAlign: 'right', padding: '10px 12px', borderBottom: `1px solid ${cores.cardBorda}`, fontWeight: 800, whiteSpace: 'nowrap', cursor: 'help' }}>{l}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {porVend.map(v => (
                        <tr key={v.vendedora} style={{ borderBottom: `1px solid ${cores.cardBorda}` }}>
                          <td style={{ padding: '9px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>{v.vendedora}</td>
                          {COLS_VEND.map(([k]) => celula(v, k, false))}
                        </tr>
                      ))}
                      <tr style={{ background: '#f8fafc' }}>
                        <td style={{ padding: '10px 14px', fontWeight: 800 }}>Total</td>
                        {COLS_VEND.map(([k]) => celula(tot, k, true))}
                      </tr>
                    </tbody>
                  </table>
                )
              })()}
          </div>
        </div>
      </div>
    )
  })()

  // ------------------------------------------------------------ resolvidas · refazer (29/10)
  // O time de Acompanhamento resolveu a pendencia (anexou o que faltava ou disse que a
  // cliente nao vai resolver). Aqui a advogada ve o que foi feito e a DEFESA PRONTA da
  // I.A (gerada sozinha uma vez e salva no banco), refaz o caso e marca como refeito.
  // Se ela protocolar / cumprir exigencia depois da resolucao, o item sai sozinho.
  const gerarDefesa = useCallback(async (it) => {
    setGerando(g => ({ ...g, [it.id]: 'gerando' }))
    try {
      const cat = catPend(it.categoria)
      const anexos = Array.isArray(it.resolucao_anexos) ? it.resolucao_anexos.length : 0
      const texto = `⟦DEFESA-PENDENCIA⟧ A pendência abaixo foi RESOLVIDA pelo time de acompanhamento e o caso voltou para a advogada. Responda em markdown curto:
1. **O que fazer agora** (protocolar de novo, cumprir a exigência no Meu INSS ou decidir) — objetivo.
2. **Texto pronto para colar no Meu INSS** (cumprimento de exigência ou observação do requerimento), defendendo a tese da KR.
3. **Documentos para anexar**.
Se a resolução foi negativa (a cliente não vai resolver), diga com franqueza as opções e o risco de cada uma.

Pendência (${cat.rot}): ${it.descricao}
O que o acompanhamento fez: ${rotResolucao(it.categoria, it.resolucao)}${it.resolucao_texto ? ' — ' + it.resolucao_texto : ''}${anexos ? ` (${anexos} anexo(s) enviado(s))` : ''}`
      const resp = await perguntarIA({ caso: { nome: it.nome, cpf: it.cpf, etapa: it.etapa, numero_protocolo: it.numero_protocolo, exigencia_texto: it.exigencia_texto, exigencia_prazo: it.exigencia_prazo }, historico: [], texto })
      await supabase.rpc('protocolo_pendencia_salvar_defesa', { p_id: it.id, p_texto: resp })
      setRefazer(lst => lst.map(x => (x.id === it.id ? { ...x, ia_defesa: resp, ia_defesa_em: new Date().toISOString() } : x)))
      setGerando(g => { const n = { ...g }; delete n[it.id]; return n })
    } catch (e) {
      setGerando(g => ({ ...g, [it.id]: 'Não consegui gerar: ' + String(e.message || e) }))
    }
  }, [])

  // gera a defesa de UM item por vez, so com a aba aberta (nao gasta I.A a toa)
  useEffect(() => {
    if (aba !== 'refazer') return
    if (Object.values(gerando).includes('gerando')) return
    const prox = refazer.find(it => !it.ia_defesa && !gerando[it.id])
    if (prox) gerarDefesa(prox)
  }, [aba, refazer, gerando, gerarDefesa])

  async function marcarRefeito(it) {
    const { data, error } = await supabase.rpc('protocolo_pendencia_refeita', { p_id: it.id })
    if (error || !data?.ok) { mostrar(error?.message || data?.erro || 'erro', 'erro'); return }
    mostrar(it.sinalizada ? 'Conferido — pendência baixada' : 'Marcado como refeito')
    setRefazer(lst => lst.filter(x => x.id !== it.id))
    carregar()
  }

  const refazerView = (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ ...card, padding: '12px 16px', fontSize: 13, color: cores.suave }}>
        Pendências que o <b style={{ color: cores.texto }}>time de Acompanhamento de clientes</b> já resolveu. Confira o que foi feito, use a defesa pronta da I.A e refaça o caso. Quando você protocolar ou cumprir a exigência, o item sai daqui sozinho.
      </div>
      {refazer.length === 0 && <div style={{ ...card, padding: 36, textAlign: 'center', color: cores.suave }}>Nada para refazer agora.</div>}
      {refazer.map(it => {
        const cat = catPend(it.categoria)
        const neg = RESOLUCOES_NEGATIVAS.includes(it.resolucao)
        const anexos = Array.isArray(it.resolucao_anexos) ? it.resolucao_anexos : []
        const st = gerando[it.id]
        return (
          <div key={it.id} style={{ ...card, padding: 0, overflow: 'hidden', border: `1.5px solid ${neg ? hexA(cores.perigo, 0.45) : hexA(cores.ok, 0.35)}` }}>
            <div style={{ padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', background: neg ? hexA(cores.perigo, 0.06) : hexA(cores.ok, 0.06) }}>
              <Chip cor={cat.cor} forte>{cat.icone} {cat.rot}</Chip>
              {it.sinalizada && <Chip cor={cores.alerta} forte>🚩 Sinalizada — confira e dê a baixa</Chip>}
              <span style={{ fontSize: 15, fontWeight: 800, color: cores.texto }}>{it.nome}</span>
              <span style={{ fontSize: 12.5, color: cores.suave }}>{fmtCpf(it.cpf)} · {it.vendedora_nome || '—'}</span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => abrir(it.cpf, it.caso_id)} style={btn('#475569', false)}>Abrir ficha</button>
                {podeErrado(it, it.etapa) && <button onClick={() => abrirAcao({ id: it.caso_id, nome: it.nome, cpf: it.cpf }, 'ainda_errado', { mesma_pendencia: String(it.id) })} style={btn(cores.perigo, false)}>❌ Ainda está errado</button>}
                <button onClick={() => marcarRefeito(it)} style={btn(cores.ok)}>{it.sinalizada ? '✔ Conferi e refiz' : '✔ Refeito'}</button>
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1fr) minmax(0,1.3fr)', gap: 0 }}>
              <div style={{ padding: 16, borderRight: isMobile ? 'none' : `1px solid ${cores.cardBorda}`, display: 'grid', gap: 12, alignContent: 'start' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', color: cores.suave, textTransform: 'uppercase' }}>O que faltava</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: cores.texto, marginTop: 3 }}>{it.descricao}</div>
                  <div style={{ fontSize: 12, color: cores.suave, marginTop: 2 }}>aberta por {it.aberta_por || '—'} em {fmtDataHora(it.aberta_em)}</div>
                </div>
                <div style={{ borderRadius: 12, padding: '10px 12px', background: neg ? hexA(cores.perigo, 0.07) : hexA(cores.ok, 0.07) }}>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', color: neg ? cores.perigo : cores.ok, textTransform: 'uppercase' }}>{neg ? 'Não resolvido — você decide' : it.sinalizada ? 'O que o acompanhamento sinalizou' : 'O que o acompanhamento fez'}</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: cores.texto, marginTop: 3 }}>{rotResolucao(it.categoria, it.resolucao)}{it.resolucao_valor ? ` — ${reais(it.resolucao_valor)}` : ''}</div>
                  {it.resolucao_texto && <div style={{ fontSize: 13, color: cores.texto, marginTop: 3 }}>{it.resolucao_texto}</div>}
                  <div style={{ fontSize: 12, color: cores.suave, marginTop: 4 }}>{it.resolvida_por || it.sinalizada_por || '—'} · {fmtDataHora(it.resolvida_em || it.sinalizada_em)}</div>
                  {anexos.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      {anexos.map((u, i) => <button key={i} onClick={() => abrirArquivo(u)} style={{ ...btn('#0891b2', false), padding: '5px 10px', fontSize: 12 }}>📎 Anexo {i + 1}</button>)}
                    </div>
                  )}
                </div>
                {it.exigencia_texto && it.etapa === 'exigencia' && <div style={{ fontSize: 12.5, color: '#9a3412' }}>Exigência: {it.exigencia_texto} · prazo <b>{fmtData(it.exigencia_prazo)}</b></div>}
              </div>
              <div style={{ padding: 16, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.07em', color: cores.roxo, textTransform: 'uppercase' }}>✦ Defesa pronta da I.A</span>
                  {it.ia_defesa && (
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                      <button onClick={async () => mostrar((await copiarTexto(it.ia_defesa)) ? 'Defesa copiada' : 'Não consegui copiar')} style={{ ...btn(cores.roxo, false), padding: '5px 10px', fontSize: 12 }}>⧉ Copiar</button>
                      <button onClick={() => gerarDefesa(it)} disabled={st === 'gerando'} style={{ ...btn('#475569', false), padding: '5px 10px', fontSize: 12 }}>⟳ Refazer</button>
                    </span>
                  )}
                </div>
                {it.ia_defesa ? <div style={{ maxHeight: 340, overflowY: 'auto' }}><Markdown texto={it.ia_defesa} /></div>
                  : st === 'gerando' ? <div style={{ fontSize: 13, color: cores.suave }}>A I.A está montando a defesa…</div>
                  : st ? <div style={{ fontSize: 13, color: cores.perigo }}>{st} <button onClick={() => gerarDefesa(it)} style={{ ...btn('#475569', false), padding: '4px 9px', fontSize: 12, marginLeft: 6 }}>Tentar de novo</button></div>
                  : <div style={{ fontSize: 13, color: cores.suave }}>Na fila para gerar…</div>}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )

  // ------------------------------------------------------------ render
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 1600, margin: '0 auto' }}>
      <style>{`
        .kr-cartao:hover { box-shadow: ${sombras.cardHover} !important; transform: translateY(-1px); }
        .kr-linha:hover { background: #f8fafc; }
        .kr-aba::-webkit-scrollbar { height: 0 }
      `}</style>
      {toast}

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ width: 48, height: 48, borderRadius: 15, background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)', display: 'grid', placeItems: 'center', fontSize: 22, boxShadow: sombras.glowAzul }}>📑</div>
        <div style={{ flex: '1 1 180px', minWidth: 0 }}>
          <div style={{ fontSize: isMobile ? 21 : 25, fontWeight: 800, color: cores.texto, letterSpacing: '-.01em' }}>Protocolo INSS</div>
          <div style={{ fontSize: 13, color: cores.suave }}>Salário-maternidade · {lista ? `${lista.length} caso${lista.length === 1 ? '' : 's'} no setor` : 'carregando…'}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {atualizadoEm && !isMobile && <span style={{ fontSize: 12, color: cores.suave }}>atualizado {atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
          <button onClick={tudoMudou} style={btn('#475569', false)}>{carregando ? '…' : '⟳'} Atualizar</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(6, minmax(0,1fr))', gap: 12 }}>
        {kpi({ rot: 'Chegou hoje', n: conta.hoje, cor: cores.azul, alvo: 'hoje', icone: '📥', sub: 'contratos assinados' })}
        {kpi({ rot: 'Fila de protocolo', n: conta.fila, cor: '#2563eb', alvo: 'fila', icone: '🗂️', sub: conta.atrasados ? `${conta.atrasados} há mais de ${LIMITE_AGUARDANDO} dias` : 'em dia' })}
        {kpi({ rot: 'Aguardando INSS', n: conta.protocolados, cor: '#8b5cf6', alvo: 'protocolados', icone: '📨', sub: 'protocolados e recursos' })}
        {kpi({ rot: 'Pendências', n: conta.pendencias, cor: '#ea580c', alvo: 'pendencias', icone: '⚠️', sub: `clientes · ${(pend || []).filter(pendAbertaAtiva).length} pendência(s)` })}
        {kpi({ rot: 'Deferidos', n: conta.deferidos, cor: cores.ok, alvo: 'deferidos', icone: '✅', sub: `${conta.indeferidos} indeferidos` })}
        {kpi({ rot: 'Alertas', n: alertas.length, cor: cores.perigo, alvo: 'acompanhamento', icone: '🔴', sub: `${pend.length} pendência(s) aberta(s)` })}
      </div>

      <div style={{ position: 'relative', minWidth: 0 }}>
        {abasLado.includes('e') && abasSeta('e')}
        <div ref={abasRef} {...abasArrasto} className="kr-aba" style={{ userSelect: 'none', scrollbarWidth: 'none', display: 'flex', gap: 6, overflowX: 'auto', background: '#fff', border: `1px solid ${cores.cardBorda}`, borderRadius: 14, padding: 5, boxShadow: '0 1px 2px rgba(15,23,42,.04)' }}>
          {ABAS.map(([k, r]) => {
            const n = k === 'hoje' ? contaAba.hoje : k === 'fila' ? contaAba.fila : k === 'protocolados' ? contaAba.protocolados : k === 'pendencias' ? contaAba.pendencias : k === 'deferidos' ? contaAba.deferidos : k === 'indeferidos' ? contaAba.indeferidos : k === 'conferir' ? contaAba.conferir : k === 'cancelados_inss' ? contaAba.canceladosInss : k === 'guia' ? guias.filter(g => g.status !== 'resolvida').length : k === 'refazer' ? refazer.length : k === 'acompanhamento' ? alertas.length + pend.length : null
            const on = aba === k
            return (
              <button key={k} data-on={on ? '1' : '0'} onClick={() => setAba(k)} style={{
                padding: '9px 14px', borderRadius: 10, border: 'none', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
                fontSize: 13, fontWeight: on ? 800 : 600, color: on ? '#fff' : cores.texto,
                background: on ? 'linear-gradient(135deg,#3b82f6,#8b5cf6)' : 'transparent', boxShadow: on ? sombras.glowAzul : 'none',
              }}>{r}{n ? <span style={{ marginLeft: 6, fontSize: 11.5, opacity: on ? 0.95 : 0.6, fontWeight: 800 }}>{n}</span> : null}</button>
            )
          })}
        </div>
        {abasLado.includes('d') && abasSeta('d')}
      </div>

      {!['acompanhamento', 'painel', 'refazer', 'inicio', 'guia'].includes(aba) && filtros}
      {(aba === 'quadro' || aba === 'conferir') && (lista || []).some(aConferir) && (
        <div onClick={() => setAba('conferir')} style={{ ...card, padding: '12px 16px', background: '#fef2f2', border: `2px solid ${cores.perigo}`, color: '#991b1b', fontSize: 13.5, fontWeight: 800, cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }}>
          🔴 {(lista || []).filter(aConferir).length} resultado(s) para CONFERIR no INSS — a extensão não leu com certeza. Confira no INSS e diga se é deferido ou indeferido — só depois o caso vai para Deferidos/Indeferidos e para o Acompanhamento <span style={{ marginLeft: 'auto' }}>ver →</span>
        </div>
      )}
      {aba !== 'acompanhamento' && aba !== 'painel' && alertas.length > 0 && aba === 'quadro' && (
        <div onClick={() => setAba('acompanhamento')} style={{ ...card, padding: '10px 14px', background: '#fff1f2', border: '1px solid #fecdd3', color: '#9f1239', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }}>
          🔴 {alertas.length} alerta{alertas.length === 1 ? '' : 's'}: {alertas.slice(0, 2).map(a => `${a.nome} — ${a.texto}`).join(' · ')}{alertas.length > 2 ? ' …' : ''} <span style={{ marginLeft: 'auto' }}>ver →</span>
        </div>
      )}

      {aba === 'pendencias' && lista && (() => {
        const tot = (k) => (filtrada || []).filter(c => temPend(c) && (k === 'todas' || gruposDoCaso[c.id][k])).length
        return (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[{ k: 'todas', rot: 'Todas', cor: '#475569' }, ...GRUPOS_PEND].map(g => (
              <button key={g.k} onClick={() => setPendGrupo(g.k)} style={{ ...btn(g.cor, pendGrupo === g.k), padding: '7px 12px', fontSize: 12.5 }}>{g.rot} · {tot(g.k)}</button>
            ))}
          </div>
        )
      })()}
      {lista === null ? (
        <div style={{ ...card, padding: 40, textAlign: 'center', color: cores.suave }}>Carregando casos…</div>
      ) : aba === 'quadro' ? quadro
        : aba === 'inicio' ? inicioView
        : aba === 'guia' ? guiaView
        : aba === 'refazer' ? refazerView
        : aba === 'acompanhamento' ? acompanhamento
        : aba === 'painel' ? painelView
        : listaView}

      {cpfAberto && (
        <div onClick={() => setCpfAberto(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.42)', backdropFilter: 'blur(2px)', zIndex: 1000 }}>
          <div onClick={e => e.stopPropagation()} style={{
            position: 'absolute', top: 0, right: 0, bottom: 0, width: isMobile ? '100vw' : 'min(1240px, 94vw)', background: cores.fundo,
            boxShadow: '-24px 0 60px rgba(15,23,42,.25)', overflowY: 'auto', padding: isMobile ? 12 : 22, boxSizing: 'border-box',
            animation: 'krGaveta .22s ease-out',
          }}>
            <style>{'@keyframes krGaveta{from{transform:translateX(40px);opacity:.4}to{transform:none;opacity:1}}'}</style>
            <FichaProtocolo key={cpfAberto + (casoAberto || '')} cpf={cpfAberto} casoId={casoAberto} modo="gaveta" onFechar={() => setCpfAberto(null)} onMudou={tudoMudou} />
          </div>
        </div>
      )}

      {modal && (
        <ModalAcao caso={modal.caso} acao={modal.acao} inicial={modal.inicial} onClose={() => setModal(null)}
          onFeito={() => { setModal(null); mostrar('Salvo'); tudoMudou() }} />
      )}

      {importAberto && <ImportarModal onClose={() => setImportAberto(false)} onFeito={() => { setImportAberto(false); mostrar('Importação concluída'); tudoMudou() }} />}
    </div>
  )
}

function somaHoje(n) {
  const d = new Date(hojeISO() + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10)
}

// ================================================================ importacao
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
function mapearColuna(h) {
  const n = norm(h)
  if (n === 'cpf' || n.startsWith('cpf ')) return 'cpf'
  if (/^(nome|cliente|nome da cliente|nome cliente|mae|nome da mae)$/.test(n)) return 'nome'
  if (/data.*resultado|data.*decisao/.test(n)) return 'data_resultado'
  if (/data.*protocolo|data.*entrada/.test(n)) return 'data_protocolo'
  if (/protocolo|^numero|^n /.test(n)) return 'numero_protocolo'
  if (/situacao|status|resultado/.test(n)) return 'situacao'
  if (/motivo|observ/.test(n)) return 'motivo'
  return null
}
function parseCSV(txt) {
  const linhas = String(txt).replace(/\r/g, '').split('\n').filter(l => l.trim())
  if (!linhas.length) return []
  const sep = linhas[0].includes('\t') ? '\t' : (linhas[0].split(';').length > linhas[0].split(',').length ? ';' : ',')
  const cel = (l) => {
    const out = []; let cur = ''; let q = false
    for (let i = 0; i < l.length; i++) {
      const ch = l[i]
      if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++ } else q = !q }
      else if (ch === sep && !q) { out.push(cur); cur = '' }
      else cur += ch
    }
    out.push(cur); return out.map(x => x.trim())
  }
  const cab = cel(linhas[0])
  return linhas.slice(1).map(l => { const c = cel(l); const o = {}; cab.forEach((h, i) => { o[h] = c[i] ?? '' }); return o })
}
function carregarXLSX() {
  return new Promise((ok, erro) => {
    if (window.XLSX) return ok(window.XLSX)
    const s = document.createElement('script')
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
    s.onload = () => ok(window.XLSX); s.onerror = () => erro(new Error('não carregou o leitor de planilha'))
    document.head.appendChild(s)
  })
}

function ImportarModal({ onClose, onFeito }) {
  const [linhas, setLinhas] = useState([])
  const [colado, setColado] = useState('')
  const [previa, setPrevia] = useState(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const normalizar = (objs) => objs.map(o => {
    const r = {}
    Object.entries(o).forEach(([h, v]) => { const k = mapearColuna(h); if (k && !r[k]) r[k] = String(v ?? '').trim() })
    return r
  }).filter(r => Object.values(r).some(Boolean))

  async function lerArquivo(f) {
    setErro(''); setPrevia(null)
    try {
      if (/\.(xlsx|xls)$/i.test(f.name)) {
        const X = await carregarXLSX()
        const wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: false })
        const ws = wb.Sheets[wb.SheetNames[0]]
        setLinhas(normalizar(X.utils.sheet_to_json(ws, { raw: false, defval: '', dateNF: 'dd/mm/yyyy' })))
      } else {
        setLinhas(normalizar(parseCSV(await f.text())))
      }
    } catch (e) { setErro(String(e.message || e)) }
  }

  async function verPrevia() {
    const ls = linhas.length ? linhas : normalizar(parseCSV(colado))
    if (!ls.length) { setErro('Nenhuma linha reconhecida. A primeira linha precisa ter os títulos das colunas.'); return }
    setLinhas(ls); setOcupado(true); setErro('')
    const { data, error } = await supabase.rpc('protocolo_importar', { p_linhas: ls, p_gravar: false })
    setOcupado(false)
    if (error || !data?.ok) { setErro(error?.message || data?.erro || 'erro'); return }
    setPrevia(data)
  }

  async function gravar() {
    setOcupado(true)
    const { data, error } = await supabase.rpc('protocolo_importar', { p_linhas: linhas, p_gravar: true })
    setOcupado(false)
    if (error || !data?.ok) { setErro(error?.message || data?.erro || 'erro'); return }
    onFeito(data)
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', backdropFilter: 'blur(3px)', zIndex: 2000, display: 'grid', placeItems: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ ...card, width: '100%', maxWidth: 760, maxHeight: '90vh', overflow: 'auto', padding: 22, borderRadius: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 17, fontWeight: 800 }}>⬆ Importar protocolos antigos</div>
          <button onClick={onClose} style={{ border: 'none', background: 'transparent', fontSize: 20, cursor: 'pointer', color: cores.suave }}>✕</button>
        </div>
        <div style={{ fontSize: 13, color: cores.suave, margin: '8px 0 14px', lineHeight: 1.5 }}>
          Planilha <b>CSV ou XLSX</b> (ou copie as células do Excel/Sheets e cole abaixo) com as colunas: <b>CPF, nome, número do protocolo, data do protocolo, situação</b> (protocolado / deferido / indeferido / exigência), <b>motivo, data do resultado</b>. Antes de gravar você vê a prévia.
        </div>
        <input type="file" accept=".csv,.xlsx,.xls,.tsv,.txt" onChange={e => e.target.files?.[0] && lerArquivo(e.target.files[0])} />
        <textarea value={colado} onChange={e => { setColado(e.target.value); setLinhas([]); setPrevia(null) }} rows={5} placeholder="…ou cole aqui as células (com a linha de títulos)"
          style={{ width: '100%', marginTop: 10, padding: 10, borderRadius: 10, boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 13 }} />
        {linhas.length > 0 && !previa && <div style={{ fontSize: 13, marginTop: 8 }}>{linhas.length} linha(s) lida(s).</div>}
        {erro && <div style={{ color: cores.perigo, fontSize: 13, marginTop: 8, fontWeight: 600 }}>{erro}</div>}
        {previa && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Chip cor={cores.azul} forte>{previa.encontrados} já no setor (atualizar)</Chip>
              <Chip cor={cores.ok} forte>{previa.criar} novos (criar)</Chip>
              <Chip cor={cores.perigo} forte>{previa.erros.length} com erro</Chip>
            </div>
            {previa.erros.length > 0 && (
              <div style={{ marginTop: 10, fontSize: 12.5, color: cores.perigo }}>
                {previa.erros.map((e, i) => <div key={i}>Linha {e.linha}: {e.erro} {e.cpf ? `(${e.cpf})` : ''}</div>)}
              </div>
            )}
            <div style={{ marginTop: 10, maxHeight: 240, overflowY: 'auto', border: `1px solid ${cores.cardBorda}`, borderRadius: 10 }}>
              {previa.itens.map(it => (
                <div key={it.linha} style={{ display: 'flex', gap: 10, padding: '6px 10px', fontSize: 12.5, borderBottom: `1px solid ${cores.cardBorda}` }}>
                  <span style={{ color: cores.suave, width: 34 }}>{it.linha}</span>
                  <span style={{ flex: 1 }}>{it.nome || fmtCpf(it.cpf)}</span>
                  <span>{etapaInfo(it.situacao).curto}</span>
                  <b style={{ color: it.acao === 'criar' ? cores.ok : cores.azul }}>{it.acao}</b>
                </div>
              ))}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button onClick={onClose} style={btn('#475569', false)}>Cancelar</button>
          {!previa ? (
            <button disabled={ocupado || (!linhas.length && !colado.trim())} onClick={verPrevia} style={{ ...btn(cores.azul), opacity: ocupado || (!linhas.length && !colado.trim()) ? 0.5 : 1 }}>{ocupado ? 'Lendo…' : 'Ver prévia'}</button>
          ) : (
            <button disabled={ocupado || previa.itens.length === 0} onClick={gravar} style={{ ...btn('#0f766e'), opacity: ocupado || previa.itens.length === 0 ? 0.5 : 1 }}>{ocupado ? 'Gravando…' : `Gravar ${previa.itens.length} linha(s)`}</button>
          )}
        </div>
      </div>
    </div>
  )
}
