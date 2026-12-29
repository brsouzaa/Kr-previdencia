import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'

// 14/12/2026 (Bruno): CAMPANHA FIM DE ANO — painel do vendedor.
// Ranking por CONVERSAO = contratos VALIDADOS / leads NOVOS (retrabalho nao entra). A conta e UMA so, no banco:
// public.campanha_ranking() -> campanha_ranking_calc(). Lead a lead em public.campanha_auditoria().
// Tudo que e regra (datas, minimo, piso, premios, grupos, textos) vem de app_config.campanha_fim_ano.
// Aqui: icone fixo com a posicao, tela da campanha (abre sozinha 1x por dia), pop-ups quando algo muda.

const ATUALIZA_MS = 120000
const OURO = '#f5c542'
const VERDE = '#0d3b2e'
const VERMELHO = '#7f1d1d'

const lerLS = (k) => { try { return JSON.parse(window.localStorage.getItem(k) || 'null') } catch (_) { return null } }
const gravarLS = (k, v) => { try { window.localStorage.setItem(k, JSON.stringify(v)) } catch (_) {} }
const hojeBR = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const primeiro = (n) => { const p = String(n || '').trim().split(/\s+/)[0] || ''; return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : '' }
const reais = (v) => v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0 })
const pct = (v) => (v == null ? '0' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })) + '%'
const sortear = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : '')
const preencher = (txt, d) => String(txt || '').replace(/\{(\w+)\}/g, (_, k) => (d[k] == null ? '' : String(d[k])))
const vendasTxt = (n) => `${n} venda${n === 1 ? '' : 's'}`
const LOW = ['da', 'de', 'do', 'das', 'dos', 'e']
const nomeCliente = (s) => String(s || '').toLowerCase().split(/\s+/).filter(Boolean).map((w, i) => (i && LOW.includes(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ')

// 17/12/2026 (Bruno): textos da faixa do topo, dos avisos de posicao e da comemoracao. Ficam em
// app_config.campanha_fim_ano.mensagens (editaveis em Configurar); estes sao so o padrao se faltar la.
// Aviso: "titulo | subtitulo".
const TEXTOS_PADRAO = {
  faixa_lider: ['Você lidera o ranking'],
  faixa_lider_time: ['Seu time lidera o ranking'],
  faixa_subir: ['{vendas} para alcançar o {alvo}º lugar'],
  faixa_subir_time: ['{vendas} para o time alcançar o {alvo}º lugar'],
  faixa_abaixo: ['{vendas} para atingir o mínimo de {minimo}%'],
  faixa_abaixo_time: ['{vendas} para o time atingir o mínimo de {minimo}%'],
  faixa_fora: ['{faltam_leads} para entrar no ranking'],
  aviso_subiu: ['Subiu pra {posicao}º! | Agora é buscar o 1º'],
  aviso_lider: ['Subiu pra 1º! | Agora é segurar a liderança'],
  aviso_passaram: ['{quem} te passou | {vendas} e você volta'],
  comemoracao: ['Parabéns, {nome}!'],
}
const fmtDataHora = (iso) => { try { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) } catch (_) { return '' } }

function restante(fimIso, agora) {
  const ms = Math.max(0, new Date(fimIso) - agora)
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60
  return { ms, d, h, m, s }
}

// quantos validados a mais para chegar em uma conversao (sem contar lead novo que ainda vai chegar)
function faltaPara(alvoPct, novos, validados) {
  if (!novos) return null
  return Math.max(0, Math.ceil((alvoPct / 100) * novos - 1e-9) - validados)
}
function faltaPassar(eu, acima) {
  if (!eu || !acima || !eu.novos) return null
  let v = eu.validados + 1
  while (v <= eu.novos) {
    const c = (100 * v) / eu.novos
    if (c > Number(acima.conv) || (c === Number(acima.conv) && v > acima.validados)) return v - eu.validados
    v++
  }
  return null
}

// 29/12/2026 (Bruno): MODO MISTERIO. Campanha fora do ar para todos (menos admin) e um "?" no lugar.
// Liga/desliga em app_config.campanha_fim_ano: { ativo: false, misterio: true }. A contagem no banco nao muda.
// RANKING_OCULTO: esconde a venda dos outros em Meu desempenho e em Ranking vendedoras. Para voltar, trocar para false.
export const RANKING_OCULTO = true

const CSS_MISTERIO = `
  @keyframes krMistFlutua { 0%,100% { transform: translateY(0) rotate(-3deg) } 50% { transform: translateY(-10px) rotate(3deg) } }
  @keyframes krMistBrilho { 0%,100% { opacity: .45 } 50% { opacity: 1 } }
  @media (prefers-reduced-motion: reduce) { .kr-mist { animation: none !important } }
`
// a imagem do misterio (desenhada na tela, sem arquivo de imagem)
export function CartaoMisterio({ altura = 260, titulo = 'Mistério', texto = 'Aguarde…' }) {
  const estrelas = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ l: (i * 37 + 11) % 100, t: (i * 53 + 7) % 100, s: 2 + (i % 3), a: (i % 6) * 0.5 })), [])
  return (
    <div role="img" aria-label={`${titulo}. ${texto}`} style={{ position: 'relative', overflow: 'hidden', minHeight: altura, borderRadius: 18, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '26px 20px', color: '#fff', textAlign: 'center',
      background: 'radial-gradient(420px 260px at 50% 42%, rgba(245,197,66,.26), transparent 70%), linear-gradient(160deg, #0b1020 0%, #1e1b4b 55%, #0b1020 100%)', border: '1px solid rgba(245,197,66,.35)' }}>
      <style>{CSS_MISTERIO}</style>
      {estrelas.map((e, i) => <span key={i} className="kr-mist" style={{ position: 'absolute', left: `${e.l}%`, top: `${e.t}%`, width: e.s, height: e.s, borderRadius: 9, background: '#fde68a', animation: `krMistBrilho 2.6s ease-in-out ${e.a}s infinite` }} />)}
      <div className="kr-mist" style={{ position: 'relative', fontSize: Math.round(altura * 0.56), lineHeight: 1, fontWeight: 900, color: OURO, textShadow: '0 0 42px rgba(245,197,66,.65), 0 6px 0 #92400e', animation: 'krMistFlutua 4s ease-in-out infinite' }}>?</div>
      <div style={{ position: 'relative', marginTop: 16, fontSize: 20, fontWeight: 900, letterSpacing: '.18em', textTransform: 'uppercase' }}>{titulo}</div>
      <div style={{ position: 'relative', marginTop: 6, fontSize: 14, color: '#cbd5e1' }}>{texto}</div>
    </div>
  )
}

// o que o vendedor ve no lugar da campanha: faixa no topo + icone fixo, os dois com "?". Abre sozinho 1 vez.
function Misterio({ uid, slot }) {
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    const k = `kr_misterio_${uid}`
    if (!lerLS(k)) { gravarLS(k, 1); setAberto(true) }
  }, [uid])
  return (
    <>
      {slot && createPortal(
        <button type="button" onClick={() => setAberto(true)} title="Mistério" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, padding: '8px 18px', cursor: 'pointer', fontFamily: 'inherit', border: 'none', borderBottom: '1px solid rgba(245,197,66,.35)', color: OURO, fontSize: 18, fontWeight: 900, letterSpacing: '.5em', background: 'linear-gradient(90deg, #0b1020, #1e1b4b, #0b1020)' }}>???</button>, slot)}
      <button type="button" onClick={() => setAberto(true)} title="Mistério" aria-label="Mistério"
        style={{ position: 'fixed', right: 18, bottom: 18, zIndex: 250, width: 54, height: 54, borderRadius: 999, border: `1.5px solid ${OURO}`, cursor: 'pointer', fontFamily: 'inherit', fontSize: 28, fontWeight: 900, color: OURO, background: 'linear-gradient(135deg, #0b1020, #1e1b4b)', boxShadow: '0 8px 26px rgba(15,23,42,.4)' }}>?</button>
      {aberto && (
        <div onClick={() => setAberto(false)} style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(3,7,18,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: 480 }}>
            <CartaoMisterio altura={380} />
            <button type="button" onClick={() => setAberto(false)} aria-label="Fechar" style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(255,255,255,.15)', border: 'none', color: '#fff', borderRadius: 999, width: 34, height: 34, cursor: 'pointer', fontSize: 15 }}>✕</button>
          </div>
        </div>
      )}
    </>
  )
}

export default function CampanhaFimAno() {
  const { profile } = useAuth()
  const [dados, setDados] = useState(null)
  const [aberto, setAberto] = useState(false)
  const [aba, setAba] = useState('ranking')
  const [grupoVer, setGrupoVer] = useState(null)
  const [toast, setToast] = useState(null)
  const [agora, setAgora] = useState(Date.now())
  const [frase, setFrase] = useState('')
  const fila = useRef([])
  const uid = profile?.id
  const [slot, setSlot] = useState(null)        // div da faixa no Layout
  const [aviso, setAviso] = useState(null)      // aviso de posicao (canto superior direito)
  const [festa, setFesta] = useState(null)      // comemoracao de venda validada
  useEffect(() => { setSlot(document.getElementById('kr-camp-faixa')) }, [])

  const carregar = useCallback(async () => {
    if (!uid) return
    try {
      const { data } = await supabase.rpc('campanha_ranking')
      if (data && data.ok) setDados(data)
    } catch (_) { /* sem a campanha o sistema segue normal */ }
  }, [uid])

  useEffect(() => {
    carregar()
    const t = setInterval(() => { if (document.visibilityState === 'visible') carregar() }, ATUALIZA_MS)
    const vis = () => { if (document.visibilityState === 'visible') carregar() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis) }
  }, [carregar])

  useEffect(() => {
    if (!aberto) return
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [aberto])

  const cfg = dados?.config || {}
  const minimo = Number(cfg.conversao_minima || 0)
  const piso = Number(cfg.piso_leads_novos || 0)
  const grupos = useMemo(() => Array.isArray(cfg.grupos) ? cfg.grupos : [], [cfg.grupos])
  const linhas = useMemo(() => Array.isArray(dados?.linhas) ? dados.linhas : [], [dados])
  const porGrupo = useMemo(() => {
    const m = {}
    grupos.forEach(g => { m[g.chave] = linhas.filter(l => l.grupo === g.chave) })
    return m
  }, [grupos, linhas])
  const meuGrupo = dados?.meu_grupo || null
  const eu = useMemo(() => {
    if (!dados?.participa) return null
    return linhas.find(l => l.vendedor_id === dados.eu_id) || { vendedor_id: dados.eu_id, nome: profile?.nome, novos: 0, validados: 0, conv: 0, elegivel: false, premiavel: false, posicao: null, grupo: meuGrupo }
  }, [dados, linhas, meuGrupo, profile?.nome])
  const gMeu = grupos.find(g => g.chave === meuGrupo)
  const ativo = !!dados?.ativo
  const encerrada = ativo && cfg.fim && new Date(cfg.fim) < new Date()
  const diasFalta = cfg.fim ? Math.max(0, Math.floor((new Date(cfg.fim) - Date.now()) / 86400000)) : 0   // igual a contagem regressiva
  const naoComecou = ativo && cfg.inicio && new Date(cfg.inicio) > new Date()

  const vars = useCallback((extra = {}) => ({
    nome: primeiro(profile?.nome), posicao: eu?.posicao || '—', dias: diasFalta, minimo,
    falta: faltaPara(minimo, eu?.novos, eu?.validados) ?? '—',
    premio: eu?.posicao && gMeu?.premios?.[eu.posicao - 1] ? reais(gMeu.premios[eu.posicao - 1]) : '', ...extra,
  }), [profile?.nome, eu, diasFalta, minimo, gMeu])

  const mostrarToast = useCallback((tipo, extra) => {
    const txt = preencher(sortear(cfg.mensagens?.[tipo]), vars(extra))
    if (!txt) return
    fila.current.push({ tipo, txt })
    setToast(t => t || fila.current.shift())
  }, [cfg.mensagens, vars])

  useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(fila.current.shift() || null), 7000); return () => clearTimeout(t) }
  }, [toast])

  const texto = useCallback((chave, extra) => {
    const lista = Array.isArray(cfg.mensagens?.[chave]) && cfg.mensagens[chave].length ? cfg.mensagens[chave] : TEXTOS_PADRAO[chave]
    return preencher(sortear(lista), vars(extra))
  }, [cfg.mensagens, vars])
  const mostrarAviso = useCallback((chave, extra, cor) => {
    const [titulo, sub] = texto(chave, extra).split('|').map(x => x.trim())
    if (titulo) setAviso({ titulo, sub: sub || '', cor, id: Date.now() })
  }, [texto])
  useEffect(() => { if (aviso) { const t = setTimeout(() => setAviso(null), 6000); return () => clearTimeout(t) } }, [aviso])
  useEffect(() => { if (festa) { const t = setTimeout(() => setFesta(null), 8000); return () => clearTimeout(t) } }, [festa])

  // abre sozinha 1x por dia + pop-ups quando a posicao muda (compara com a ultima vez que o vendedor viu)
  useEffect(() => {
    if (!ativo || !eu || !uid || encerrada) return
    const kDia = `kr_camp_dia_${uid}`
    if (lerLS(kDia) !== hojeBR()) {
      gravarLS(kDia, hojeBR())
      setFrase(preencher(sortear(cfg.mensagens?.[diasFalta <= 5 ? 'faltam_dias' : 'boas_vindas']), vars()))
      setAba('ranking'); setAberto(true)
    }
    if (naoComecou) return
    const kSnap = `kr_camp_snap_${uid}`
    const antes = lerLS(kSnap)
    const lista = (porGrupo[meuGrupo] || []).filter(l => l.posicao)
    const acima = eu.posicao ? lista.filter(l => l.posicao < eu.posicao).map(l => l.vendedor_id) : lista.map(l => l.vendedor_id)
    const agoraSnap = { pos: eu.posicao || null, prem: !!eu.premiavel, top3: !!eu.posicao && eu.posicao <= 3, acima }
    if (antes) {
      if (!antes.prem && agoraSnap.prem) mostrarToast('bateu_minimo')
      // 17/12/2026 (Bruno): aviso de posicao no canto de cima (subiu / alguem passou na frente)
      if (agoraSnap.pos && (!antes.pos || agoraSnap.pos < antes.pos)) {
        mostrarAviso(agoraSnap.pos === 1 ? 'aviso_lider' : 'aviso_subiu', {}, 'verde')
      } else if (antes.pos && agoraSnap.pos && agoraSnap.pos > antes.pos) {
        const quemId = acima.find(id => id !== uid && !(antes.acima || []).includes(id))
        const quem = lista.find(l => l.vendedor_id === quemId)
        if (quem) {
          const n = faltaPassar(eu, quem)
          mostrarAviso('aviso_passaram', { quem: eu.tipo === 'time' ? `Time ${quem.nome}` : primeiro(quem.nome), vendas: n ? vendasTxt(n) : '1 venda' }, 'amarelo')
        }
      }
    }
    gravarLS(kSnap, agoraSnap)
  }, [dados])

  // 17/12/2026 (Bruno): comemoracao quando uma venda da propria pessoa e validada (compara com a ultima vez que viu)
  useEffect(() => {
    if (!ativo || !eu || !uid || encerrada || naoComecou || !cfg.inicio) return
    let vivo = true
    ;(async () => {
      try {
        const { data } = await supabase.from('clientes').select('id, nome, validado_em')
          .eq('vendedor_operador_id', uid).in('status', ['validado', 'entregue'])
          .gte('validado_em', cfg.inicio).order('validado_em', { ascending: false }).limit(300)
        if (!vivo || !Array.isArray(data)) return
        const k = `kr_camp_vend_${uid}`
        const ant = lerLS(k)
        if (ant && Array.isArray(ant.ids) && ant.conv != null) {
          const novas = data.filter(x => !ant.ids.includes(x.id))
          if (novas.length) setFesta({ cliente: nomeCliente(novas[0].nome), mais: novas.length - 1, antes: ant.conv, agora: Number(eu.conv || 0), pos: eu.posicao, time: eu.tipo === 'time' })
        }
        gravarLS(k, { ids: data.map(x => x.id), conv: Number(eu.conv || 0) })
      } catch (_) { /* sem comemoracao, o resto segue */ }
    })()
    return () => { vivo = false }
  }, [dados])

  // 17/12/2026 (Bruno): faixa do topo — posicao + conversao + 1 frase. Clicou, abre a campanha.
  const fimPagamento = cfg.pagamento ? new Date(cfg.pagamento + 'T23:59:59-03:00') : null
  const faixaVisivel = ativo && !naoComecou && !(encerrada && fimPagamento && fimPagamento < new Date())
  let faixa = null
  if (faixaVisivel && eu) {
    const time = eu.tipo === 'time'
    const conv = Number(eu.conv || 0)
    const premio = eu.posicao && eu.premiavel ? gMeu?.premios?.[eu.posicao - 1] : null
    const selo = !eu.posicao ? 'Fora do ranking'
      : time ? (eu.posicao === 1 ? '👑 Time 1º' : `Time ${eu.posicao}º`)
      : premio ? (eu.posicao === 1 ? '🏆 1º' : eu.posicao === 2 ? '🥈 2º' : eu.posicao === 3 ? '🥉 3º' : `${eu.posicao}º`) : `${eu.posicao}º`
    if (encerrada) faixa = { cor: 'azul', selo, pc: pct(conv), frase: `Campanha encerrada · pagamento em ${new Date(cfg.pagamento + 'T12:00:00').toLocaleDateString('pt-BR')}` }
    else if (!eu.posicao && piso && eu.novos < piso) {
      const f = piso - eu.novos
      faixa = { cor: 'amarelo', selo, pc: pct(conv), frase: texto('faixa_fora', { faltam_leads: f === 1 ? 'Falta 1 lead novo' : `Faltam ${f} leads novos` }) }
    } else if (conv < minimo) {
      faixa = { cor: 'vermelho', selo, pc: pct(conv), frase: texto(time ? 'faixa_abaixo_time' : 'faixa_abaixo', { vendas: vendasTxt(faltaPara(minimo, eu.novos, eu.validados) || 1) }) }
    } else if (eu.posicao === 1) {
      faixa = { cor: 'verde', selo, pc: pct(conv), frase: texto(time ? 'faixa_lider_time' : 'faixa_lider') }
    } else {
      const lista = (porGrupo[meuGrupo] || []).filter(l => l.posicao && l.vendedor_id !== eu.vendedor_id)
      const acimaL = lista.find(l => l.posicao === eu.posicao - 1)
      const n = faltaPassar(eu, acimaL)
      let frase = ''
      if (n) {
        const nv = (100 * (eu.validados + n)) / eu.novos
        const alvo = 1 + lista.filter(l => Number(l.conv) > nv || (Number(l.conv) === nv && l.validados >= eu.validados + n)).length
        frase = texto(time ? 'faixa_subir_time' : 'faixa_subir', { vendas: vendasTxt(n), alvo })
      }
      faixa = { cor: premio ? 'verde' : 'amarelo', selo, pc: pct(conv), frase }
    }
  } else if (faixaVisivel && dados.admin) {
    const partes = grupos.map(g => {
      const nomes = (porGrupo[g.chave] || []).filter(l => l.posicao && l.premiavel && l.posicao <= (g.premios || []).length)
        .map(l => (l.tipo === 'time' ? l.nome : primeiro(l.nome)))
      return nomes.length ? `${nomes.join(' e ')} (${String(g.nome || '').replace(/\s*\(.*\)\s*/, '')})` : null
    }).filter(Boolean)
    faixa = { cor: 'azul', selo: '🏆 Campanha', pc: '', frase: partes.length ? `Liderando: ${partes.join(' · ')}` : 'Ver ranking da campanha' }
  }

  if (!uid || !dados || (!dados.participa && !dados.admin)) return null
  if (!ativo && !dados.admin) return cfg.misterio ? <Misterio uid={uid} slot={slot} /> : null   // 29/12/2026: "?" no lugar da campanha

  const abrir = () => { setFrase(f => f || preencher(sortear(cfg.mensagens?.boas_vindas), vars())); setGrupoVer(meuGrupo || grupos[0]?.chave); setAberto(true) }

  return (
    <>
      <style>{`
        @keyframes krCampPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(245,197,66,.55) } 70% { box-shadow: 0 0 0 12px rgba(245,197,66,0) } }
        @keyframes krCampNeve { from { transform: translateY(-10px) } to { transform: translateY(520px) } }
        @keyframes krCampEntra { from { transform: translateY(16px); opacity: 0 } to { transform: none; opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .kr-camp-anim { animation: none !important } }
        @keyframes krCampAviso { from { transform: translateY(-10px); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes krCampFesta { from { transform: scale(.92); opacity: 0 } to { transform: none; opacity: 1 } }
      `}</style>

      {/* 17/12/2026 (Bruno): faixa no topo de todas as abas */}
      {faixa && slot && createPortal(<Faixa f={faixa} dias={diasFalta} encerrada={encerrada} onClick={abrir} />, slot)}

      {/* aviso de posicao */}
      {aviso && (
        <div key={aviso.id} onClick={() => setAviso(null)} className="kr-camp-anim"
          style={{ position: 'fixed', right: 18, top: window.innerWidth <= 768 ? 120 : 64, zIndex: 260, width: 'min(350px, calc(100vw - 36px))', display: 'flex', gap: 12, alignItems: 'center', padding: '14px 16px', borderRadius: 14, background: '#1b2333', color: '#e6edf7', cursor: 'pointer', border: `1px solid ${aviso.cor === 'verde' ? 'rgba(74,222,128,.5)' : 'rgba(250,204,21,.5)'}`, boxShadow: '0 18px 40px rgba(0,0,0,.45)', animation: 'krCampAviso .3s ease-out' }}>
          <div style={{ fontSize: 30 }}>{aviso.cor === 'verde' ? '🚀' : '⚡'}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 17 }}>{aviso.titulo}</div>
            {aviso.sub && <div style={{ fontSize: 13.5, color: '#cbd5e1', marginTop: 2 }}>{aviso.sub}</div>}
          </div>
        </div>
      )}

      {/* comemoracao de venda validada */}
      {festa && (
        <div onClick={() => setFesta(null)} style={{ position: 'fixed', inset: 0, zIndex: 420, background: 'rgba(3,7,18,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} className="kr-camp-anim" style={{ position: 'relative', width: 'min(440px, 100%)', borderRadius: 22, padding: '28px 28px 24px', background: 'linear-gradient(160deg,#1d2b22,#16202e)', border: '1px solid rgba(74,222,128,.35)', boxShadow: '0 30px 70px rgba(0,0,0,.55)', textAlign: 'center', color: '#e6edf7', overflow: 'hidden', animation: 'krCampFesta .35s ease-out' }}>
            <span style={{ position: 'absolute', left: '7%', top: '9%', fontSize: 22, opacity: .8, transform: 'rotate(-20deg)' }}>🎉</span>
            <span style={{ position: 'absolute', right: '7%', top: '9%', fontSize: 22, opacity: .8, transform: 'rotate(15deg)' }}>🎉</span>
            <div style={{ fontSize: 13, letterSpacing: '.14em', color: '#86efac', fontWeight: 800 }}>VENDA VALIDADA</div>
            <div style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 2px' }}>{texto('comemoracao')}</div>
            <div style={{ color: '#94a3b8', fontSize: 14 }}>{festa.cliente}{festa.mais > 0 ? ` e mais ${festa.mais}` : ''}</div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, margin: '20px 0 4px' }}>
              <div><div style={{ fontSize: 12, color: '#94a3b8' }}>antes</div><div style={{ fontSize: 28, fontWeight: 800, color: '#94a3b8' }}>{pct(festa.antes)}</div></div>
              <div style={{ fontSize: 26, color: '#4ade80' }}>→</div>
              <div><div style={{ fontSize: 12, color: '#86efac' }}>agora</div><div style={{ fontSize: 38, fontWeight: 900, color: '#4ade80' }}>{pct(festa.agora)}</div></div>
            </div>
            {festa.time && <div style={{ fontSize: 12, color: '#94a3b8' }}>conversão do seu time</div>}
            <div style={{ fontSize: 15, marginTop: 6 }}>{festa.pos ? `${festa.pos === 1 ? '🏆' : festa.pos === 2 ? '🥈' : festa.pos === 3 ? '🥉' : '🏅'} ${festa.pos}º lugar no ranking` : 'Fora do ranking por enquanto'}</div>
            <button onClick={() => setFesta(null)} style={{ marginTop: 18, padding: '10px 26px', borderRadius: 999, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}>Continuar</button>
          </div>
        </div>
      )}

      {/* icone fixo */}
      <button onClick={abrir} title="Campanha Reta Final" className="kr-camp-anim"
        style={{ position: 'fixed', right: 18, bottom: 18, zIndex: 250, display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px 9px 10px', borderRadius: 999, border: `1.5px solid ${OURO}`, cursor: 'pointer', fontFamily: 'inherit', color: '#fff', background: `linear-gradient(135deg, ${VERDE}, ${VERMELHO})`, animation: 'krCampPulse 2.6s infinite', boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>
        <span style={{ fontSize: 20 }}>🏆</span>
        <span style={{ textAlign: 'left', lineHeight: 1.15 }}>
          <span style={{ display: 'block', fontSize: 12.5, fontWeight: 800 }}>
            {!ativo ? (cfg.misterio ? 'Mistério no ar · só admin vê' : 'Campanha (desligada)') : naoComecou ? 'Reta Final começa já' : encerrada ? 'Campanha encerrada' : eu ? (eu.posicao ? `${eu.posicao}º lugar · ${pct(eu.conv)}` : `${pct(eu.conv)} de conversão`) : 'Ranking da campanha'}
          </span>
          {ativo && !encerrada && <span style={{ display: 'block', fontSize: 10.5, color: OURO, fontWeight: 700 }}>{diasFalta === 0 ? 'último dia!' : `faltam ${diasFalta} dia${diasFalta === 1 ? '' : 's'}`}</span>}
        </span>
      </button>

      {/* pop-up */}
      {toast && (
        <div onClick={() => setToast(fila.current.shift() || null)} className="kr-camp-anim"
          style={{ position: 'fixed', right: 18, bottom: 78, zIndex: 251, maxWidth: 340, padding: '12px 14px', borderRadius: 14, color: '#fff', cursor: 'pointer', background: `linear-gradient(135deg, ${VERDE}, ${VERMELHO})`, border: `1px solid ${OURO}`, boxShadow: '0 12px 32px rgba(0,0,0,.3)', fontSize: 13.5, fontWeight: 600, lineHeight: 1.4, animation: 'krCampEntra .35s ease-out' }}>
          {toast.txt}
        </div>
      )}

      {aberto && (
        <div onClick={() => setAberto(false)} style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(3,7,18,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 760, maxHeight: '92vh', overflowY: 'auto', borderRadius: 20, background: '#fffdf7', boxShadow: '0 30px 80px rgba(0,0,0,.45)' }}>
            <Cabecalho cfg={cfg} agora={agora} frase={frase} encerrada={encerrada} naoComecou={naoComecou} onFechar={() => setAberto(false)} />
            {dados.admin && (
              <div style={{ display: 'flex', gap: 6, padding: '12px 18px 0', flexWrap: 'wrap' }}>
                {[['ranking', '🏆 Ranking'], ['auditoria', '🔎 Auditoria'], ['config', '⚙️ Configurar']].map(([k, r]) => (
                  <button key={k} onClick={() => setAba(k)} style={{ padding: '7px 12px', borderRadius: 999, border: `1px solid ${aba === k ? VERDE : '#e5e7eb'}`, background: aba === k ? VERDE : '#fff', color: aba === k ? '#fff' : '#334155', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>{r}</button>
                ))}
              </div>
            )}
            <div style={{ padding: 18, display: 'grid', gap: 14 }}>
              {aba === 'ranking' && (
                <>
                  {eu && <MeuCartao eu={eu} grupo={gMeu} minimo={minimo} piso={piso} lista={porGrupo[meuGrupo] || []} naoComecou={naoComecou} vars={vars} cfg={cfg} />}
                  {/* 15/12/2026 (Bruno): duas campanhas separadas — cada um so ve a sua; o admin alterna */}
                  {dados.admin && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {grupos.map(g => (
                      <button key={g.chave} onClick={() => setGrupoVer(g.chave)} style={{ padding: '6px 12px', borderRadius: 999, border: `1px solid ${(grupoVer || meuGrupo || grupos[0]?.chave) === g.chave ? VERMELHO : '#e5e7eb'}`, background: (grupoVer || meuGrupo || grupos[0]?.chave) === g.chave ? '#fef2f2' : '#fff', color: VERMELHO, fontWeight: 800, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>
                        {g.nome} · prêmio {(g.premios || []).map(reais).join(' / ')}
                      </button>
                    ))}
                  </div>}
                  <Ranking g={grupos.find(g => g.chave === (grupoVer || meuGrupo || grupos[0]?.chave))} lista={porGrupo[grupoVer || meuGrupo || grupos[0]?.chave] || []} euId={dados.eu_id} minimo={minimo} piso={piso} />
                  {eu && <MinhaAuditoria uid={uid} />}
                  <Regras cfg={cfg} grupos={dados.admin ? grupos : grupos.filter(g => g.chave === meuGrupo)} />
                </>
              )}
              {aba === 'auditoria' && dados.admin && <AuditoriaAdmin linhas={linhas} grupos={grupos} />}
              {aba === 'config' && dados.admin && <ConfigAdmin cfg={cfg} onSalvo={carregar} />}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const CORES_FAIXA = {
  verde: { fundo: 'linear-gradient(90deg, rgba(22,163,74,.30), rgba(22,163,74,.10))', txt: '#dcfce7', selo: '#16a34a', pc: '#4ade80' },
  amarelo: { fundo: 'linear-gradient(90deg, rgba(234,179,8,.26), rgba(234,179,8,.08))', txt: '#fef9c3', selo: '#ca8a04', pc: '#fde047' },
  vermelho: { fundo: 'linear-gradient(90deg, rgba(220,38,38,.28), rgba(220,38,38,.08))', txt: '#fee2e2', selo: '#dc2626', pc: '#fca5a5' },
  azul: { fundo: 'linear-gradient(90deg, rgba(59,130,246,.26), rgba(139,92,246,.10))', txt: '#dbeafe', selo: '#3b82f6', pc: '#93c5fd' },
}
function Faixa({ f, dias, encerrada, onClick }) {
  const c = CORES_FAIXA[f.cor] || CORES_FAIXA.azul
  return (
    <div onClick={onClick} title="Abrir a campanha" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '8px 18px', cursor: 'pointer', color: c.txt, background: `${c.fundo}, #161c27`, borderBottom: '1px solid rgba(255,255,255,.06)', fontSize: 14 }}>
      <span style={{ fontWeight: 900, fontSize: 13, padding: '3px 10px', borderRadius: 999, background: c.selo, color: '#fff', whiteSpace: 'nowrap' }}>{f.selo}</span>
      {f.pc && <span style={{ fontWeight: 900, fontSize: 18, color: c.pc }}>{f.pc}</span>}
      <span style={{ flex: '1 1 200px', minWidth: 0, fontWeight: 600 }}>{f.frase}</span>
      {!encerrada && <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: 'rgba(255,255,255,.08)', whiteSpace: 'nowrap' }}>⏳ {dias === 0 ? 'último dia' : `${dias} dia${dias === 1 ? '' : 's'}`}</span>}
      <span style={{ fontSize: 18, opacity: .6 }}>›</span>
    </div>
  )
}

function Cabecalho({ cfg, agora, frase, encerrada, naoComecou, onFechar }) {
  const alvo = naoComecou ? cfg.inicio : cfg.fim
  const r = restante(alvo, agora)
  const neve = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ l: (i * 53) % 100, d: 6 + (i % 5) * 1.7, a: (i % 7) * 0.9, s: 3 + (i % 3) })), [])
  return (
    <div style={{ position: 'relative', overflow: 'hidden', padding: '22px 22px 20px', color: '#fff', background: `radial-gradient(600px 220px at 85% -20%, rgba(245,197,66,.28), transparent 60%), linear-gradient(135deg, ${VERDE} 0%, #14532d 45%, ${VERMELHO} 100%)`, borderRadius: '20px 20px 0 0' }}>
      {neve.map((f, i) => <span key={i} className="kr-camp-anim" style={{ position: 'absolute', top: -10, left: `${f.l}%`, width: f.s, height: f.s, borderRadius: 9, background: 'rgba(255,255,255,.75)', animation: `krCampNeve ${f.d}s linear ${f.a}s infinite` }} />)}
      <button onClick={onFechar} style={{ position: 'absolute', top: 12, right: 14, background: 'rgba(255,255,255,.15)', border: 'none', color: '#fff', borderRadius: 999, width: 30, height: 30, cursor: 'pointer', fontSize: 15 }}>✕</button>
      <div style={{ fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: OURO, fontWeight: 800 }}>🎄 Campanha de fim de ano</div>
      <div style={{ fontSize: 26, fontWeight: 900, marginTop: 4 }}>{cfg.titulo || 'Reta Final'}</div>
      {frase && <div style={{ fontSize: 14, marginTop: 8, opacity: .95, maxWidth: 560 }}>{frase}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        {encerrada ? <div style={{ fontSize: 15, fontWeight: 800, color: OURO }}>Campanha encerrada · pagamento em {cfg.pagamento ? new Date(cfg.pagamento + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}</div> : (
          <>
            <div style={{ fontSize: 11.5, opacity: .85, flexBasis: '100%' }}>{naoComecou ? 'começa em' : 'termina em'}</div>
            {[[r.d, 'dias'], [r.h, 'horas'], [r.m, 'min'], [r.s, 'seg']].map(([v, l]) => (
              <div key={l} style={{ textAlign: 'center', background: 'rgba(0,0,0,.25)', border: '1px solid rgba(245,197,66,.45)', borderRadius: 10, padding: '6px 8px', minWidth: 52 }}>
                <div style={{ fontSize: 22, fontWeight: 900, fontVariantNumeric: 'tabular-nums', color: OURO }}>{String(v).padStart(2, '0')}</div>
                <div style={{ fontSize: 10, opacity: .8 }}>{l}</div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

function MeuCartao({ eu, grupo, minimo, piso, lista, naoComecou, vars, cfg }) {
  const conv = Number(eu.conv || 0)
  const escala = Math.max(minimo * 1.6, conv * 1.15, 10)
  const acima = eu.posicao && eu.posicao > 1 ? lista.find(l => l.posicao === eu.posicao - 1) : null
  const fMin = faltaPara(minimo, eu.novos, eu.validados)
  const fPassar = faltaPassar(eu, acima)
  const premioPos = eu.posicao ? grupo?.premios?.[eu.posicao - 1] : null
  const premioTopo = grupo?.premios?.[0]
  return (
    <div style={{ border: '1px solid #f1e3b3', background: 'linear-gradient(180deg,#fffbeb,#fff)', borderRadius: 16, padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 12, color: '#92400e', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.08em' }}>Você · {grupo?.nome}</div>
          <div style={{ fontSize: 34, fontWeight: 900, color: VERMELHO, lineHeight: 1.1 }}>{naoComecou ? '—' : eu.posicao ? `${eu.posicao}º lugar` : 'fora do ranking'}</div>
          <div style={{ fontSize: 12.5, color: '#475569', marginTop: 2 }}>{eu.validados} validado{eu.validados === 1 ? '' : 's'} em {eu.novos} lead{eu.novos === 1 ? '' : 's'} novo{eu.novos === 1 ? '' : 's'}{eu.tipo === 'time' ? ` · conta do seu time (${eu.tamanho} pessoas)` : ''}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 12, color: '#475569' }}>prêmio em disputa</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: VERDE }}>{reais(premioPos && eu.premiavel ? premioPos : premioTopo)}</div>
          <div style={{ fontSize: 11.5, color: '#64748b' }}>{premioPos && eu.premiavel ? 'é seu se terminar assim' : `para o 1º lugar com ${minimo}% ou mais`}</div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
          <span>Sua conversão: <span style={{ color: conv >= minimo ? '#15803d' : VERMELHO, fontSize: 15 }}>{pct(conv)}</span></span>
          <span>mínimo para premiar: {minimo}%</span>
        </div>
        <div style={{ position: 'relative', height: 14, borderRadius: 999, background: '#e5e7eb', overflow: 'hidden' }}>
          <div style={{ width: `${Math.min(100, (conv / escala) * 100)}%`, height: '100%', borderRadius: 999, background: conv >= minimo ? 'linear-gradient(90deg,#16a34a,#22c55e)' : `linear-gradient(90deg,${VERMELHO},#dc2626)`, transition: 'width .6s' }} />
          <div title={`${minimo}%`} style={{ position: 'absolute', top: -2, bottom: -2, left: `${(minimo / escala) * 100}%`, width: 3, background: OURO, boxShadow: '0 0 0 1px #92400e' }} />
        </div>
      </div>
      <div style={{ display: 'grid', gap: 4, marginTop: 12, fontSize: 13, color: '#334155' }}>
        {eu.novos < piso && <div>📥 Faltam <b>{piso - eu.novos}</b> leads novos trabalhados para você entrar no ranking (mínimo {piso}).</div>}
        {eu.novos > 0 && fMin > 0 && <div>🎯 {preencher(sortear(cfg.mensagens?.abaixo_minimo), vars({ falta: fMin })) || `Faltam ${fMin} validado(s) para ${minimo}%.`}</div>}
        {eu.novos > 0 && fMin === 0 && <div>✅ Você está acima dos {minimo}%. Agora é defender e crescer.</div>}
        {acima && fPassar != null && <div>⚡ Mais <b>{fPassar}</b> validado{fPassar === 1 ? '' : 's'} e você passa {primeiro(acima.nome)} ({pct(acima.conv)}).</div>}
      </div>
    </div>
  )
}

function Ranking({ g, lista, euId, minimo, piso }) {
  if (!g) return null
  const dentro = lista.filter(l => l.posicao)
  const fora = lista.filter(l => !l.posicao)
  const medalha = (p) => (p === 1 ? '🥇' : p === 2 ? '🥈' : p === 3 ? '🥉' : `${p}º`)
  const linha = (l, i) => {
    const sou = l.vendedor_id === euId
    const premio = l.posicao && l.premiavel ? g.premios?.[l.posicao - 1] : null
    return (
      <div key={l.vendedor_id} style={{ display: 'grid', gridTemplateColumns: '44px minmax(0,1fr) auto', gap: 10, alignItems: 'center', padding: '9px 12px', borderTop: i ? '1px solid #f1f5f9' : 'none', background: sou ? '#fef9c3' : l.posicao && l.posicao <= 3 ? '#fffdf5' : '#fff' }}>
        <div style={{ fontSize: l.posicao && l.posicao <= 3 ? 20 : 13, fontWeight: 800, color: '#64748b', textAlign: 'center' }}>{l.posicao ? medalha(l.posicao) : '—'}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.nome}{sou ? ' (você)' : ''}</div>
          <div style={{ fontSize: 11.5, color: '#64748b' }}>{l.tipo === 'time' ? `time de ${l.tamanho} · ` : ''}{l.validados} validado{l.validados === 1 ? '' : 's'} · {l.novos} leads novos{!l.elegivel ? ` · precisa de ${piso} leads` : ''}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 16, fontWeight: 900, color: Number(l.conv) >= minimo ? '#15803d' : '#475569' }}>{pct(l.conv)}</div>
          {premio ? <div style={{ fontSize: 11, fontWeight: 800, color: VERDE }}>{reais(premio)}</div> : null}
        </div>
      </div>
    )
  }
  return (
    <div style={{ border: '1px solid #e5e7eb', borderRadius: 14, overflow: 'hidden', background: '#fff' }}>
      <div style={{ padding: '10px 12px', background: '#f8fafc', fontWeight: 800, fontSize: 13, color: '#0f172a' }}>Ranking · {g.nome}</div>
      {dentro.length === 0 && fora.length === 0 && <div style={{ padding: 14, fontSize: 13, color: '#64748b' }}>Ainda sem leads novos na campanha. O ranking aparece assim que os leads chegarem.</div>}
      {dentro.map(linha)}
      {fora.length > 0 && <div style={{ padding: '8px 12px', fontSize: 11.5, color: '#64748b', background: '#f8fafc' }}>Ainda abaixo do piso de {piso} leads novos</div>}
      {fora.map(linha)}
    </div>
  )
}

function MinhaAuditoria({ uid }) {
  const [itens, setItens] = useState(null)
  const [ver, setVer] = useState(false)
  useEffect(() => {
    if (!ver || itens) return
    supabase.rpc('campanha_auditoria', { p_vendedor: uid }).then(({ data }) => setItens(data?.ok ? data.itens : []), () => setItens([]))
  }, [ver, itens, uid])
  return (
    <div>
      <button onClick={() => setVer(v => !v)} style={{ background: 'none', border: 'none', color: '#1d4ed8', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', padding: 0, textDecoration: 'underline', fontFamily: 'inherit' }}>
        {ver ? 'Esconder' : 'Ver'} os leads que contam na minha conversão
      </button>
      {ver && <TabelaLeads itens={itens} />}
    </div>
  )
}

// 16/12/2026 (Bruno): toda venda validada desde o inicio conta; so o lead NOVO do periodo entra na conversao (entrega)
const TIPO_ROT = { novo: 'Novo', retrabalho: 'Retrabalho (só venda)', busca_telefone: 'Busca por telefone (só venda)', lead_anterior: 'Lead anterior (só venda)', sem_lead: 'Sem lead (só venda)' }
const rotTipo = (t) => TIPO_ROT[t] || 'Novo'

function TabelaLeads({ itens }) {
  if (!itens) return <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 8 }}>Carregando…</div>
  if (!itens.length) return <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 8 }}>Nenhum lead novo nem venda no período.</div>
  return (
    <div style={{ marginTop: 8, border: '1px solid #e5e7eb', borderRadius: 12, overflowX: 'auto', maxHeight: 320 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead><tr style={{ background: '#f8fafc', textAlign: 'left' }}>{['Lead', 'Tipo', 'Vendedor(a)', 'CPF', 'Recebido', 'Contrato validado'].map(h => <th key={h} style={{ padding: '7px 10px', fontWeight: 800, color: '#334155', position: 'sticky', top: 0, background: '#f8fafc' }}>{h}</th>)}</tr></thead>
        <tbody>{itens.map((it, i) => (
          <tr key={`${it.lead_id || 'v'}-${it.cliente_id || i}`} style={{ borderTop: '1px solid #f1f5f9', background: it.conta ? '#f0fdf4' : '#fff' }}>
            <td style={{ padding: '6px 10px' }}>{it.nome || '—'} {it.lead_id && <span style={{ color: '#94a3b8' }}>#{it.lead_id}</span>}</td>
            <td style={{ padding: '6px 10px', color: it.tipo && it.tipo !== 'novo' ? '#b45309' : '#334155' }}>{rotTipo(it.tipo)}</td>
            <td style={{ padding: '6px 10px' }}>{it.vendedor || '—'}</td>
            <td style={{ padding: '6px 10px', fontVariantNumeric: 'tabular-nums' }}>{it.cpf}</td>
            <td style={{ padding: '6px 10px' }}>{fmtDataHora(it.entregue_em)}</td>
            <td style={{ padding: '6px 10px', fontWeight: 700, color: it.conta ? '#15803d' : '#94a3b8' }}>{it.conta ? `✓ validado ${fmtDataHora(it.validado_em)}` : '—'}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function AuditoriaAdmin({ linhas, grupos }) {
  const [vid, setVid] = useState('')
  const [itens, setItens] = useState(null)
  const [copiado, setCopiado] = useState(false)
  useEffect(() => {
    if (!vid) return
    setItens(null)
    supabase.rpc('campanha_auditoria', { p_vendedor: vid }).then(({ data }) => setItens(data?.ok ? data.itens : []), () => setItens([]))
  }, [vid])
  const sel = linhas.find(l => l.vendedor_id === vid)
  const novos = itens ? itens.filter(i => (i.tipo || 'novo') === 'novo').length : 0   // so lead novo conta como entrega
  const val = itens ? itens.filter(i => i.conta).length : 0
  const copiar = async () => {
    const cab = 'Vendedor\tLead\tTipo\tNome\tCPF\tRecebido em\tContrato validado\tValidado em'
    const txt = [cab, ...(itens || []).map(i => [i.vendedor || sel?.nome, i.lead_id, rotTipo(i.tipo), i.nome, i.cpf, fmtDataHora(i.entregue_em), i.conta ? 'SIM' : 'NÃO', i.validado_em ? fmtDataHora(i.validado_em) : ''].join('\t'))].join('\n')
    try { await navigator.clipboard.writeText(txt); setCopiado(true); setTimeout(() => setCopiado(false), 2500) } catch (_) {}
  }
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ fontSize: 13, color: '#334155' }}>Escolha o vendedor para ver lead a lead o que entrou na conta. É a mesma conta do ranking.</div>
      <select value={vid} onChange={e => setVid(e.target.value)} style={{ padding: 9, borderRadius: 10, border: '1px solid #cbd5e1', fontFamily: 'inherit', fontSize: 13 }}>
        <option value="">Selecione…</option>
        {grupos.map(g => (
          <optgroup key={g.chave} label={g.nome}>
            {linhas.filter(l => l.grupo === g.chave).map(l => <option key={l.vendedor_id} value={l.vendedor_id}>{l.nome} · {pct(l.conv)} ({l.validados}/{l.novos})</option>)}
          </optgroup>
        ))}
      </select>
      {vid && itens && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
          <b>{val} validados ÷ {novos} leads novos = {pct(novos ? (100 * val) / novos : 0)}</b>
          {sel && (sel.validados !== val || sel.novos !== novos) && <span style={{ color: '#dc2626', fontWeight: 700 }}>⚠ diferente do ranking ({sel.validados}/{sel.novos}) — atualize a tela</span>}
          <button onClick={copiar} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700 }}>{copiado ? '✓ Copiado' : '📋 Copiar para planilha'}</button>
        </div>
      )}
      {vid && <TabelaLeads itens={itens} />}
    </div>
  )
}

function ConfigAdmin({ cfg, onSalvo }) {
  const toLocal = (iso) => { try { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); const b = new Date(d.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })); return `${b.getFullYear()}-${p(b.getMonth() + 1)}-${p(b.getDate())}T${p(b.getHours())}:${p(b.getMinutes())}` } catch (_) { return '' } }
  const [f, setF] = useState(() => ({
    ativo: !!cfg.ativo, titulo: cfg.titulo || '', inicio: toLocal(cfg.inicio), fim: toLocal(cfg.fim), pagamento: cfg.pagamento || '',
    conversao_minima: cfg.conversao_minima ?? 7, piso_leads_novos: cfg.piso_leads_novos ?? 0,
    premios: Object.fromEntries((cfg.grupos || []).map(g => [g.chave, (g.premios || []).join(', ')])),
    mensagens: Object.fromEntries(Object.entries(cfg.mensagens || {}).map(([k, v]) => [k, (v || []).join('\n')])),
  }))
  const [msg, setMsg] = useState('')
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  const salvar = async () => {
    setMsg('')
    const novo = {
      ...cfg, ativo: f.ativo, titulo: f.titulo, pagamento: f.pagamento,
      inicio: `${f.inicio}:00-03:00`, fim: `${f.fim}:59-03:00`,
      conversao_minima: Number(String(f.conversao_minima).replace(',', '.')), piso_leads_novos: parseInt(f.piso_leads_novos, 10) || 0,
      grupos: (cfg.grupos || []).map(g => ({ ...g, premios: String(f.premios[g.chave] || '').split(',').map(x => Number(x.replace(/\D/g, ''))).filter(n => n > 0) })),
      mensagens: Object.fromEntries(Object.entries(f.mensagens).map(([k, v]) => [k, String(v).split('\n').map(s => s.trim()).filter(Boolean)])),
    }
    delete novo.excluir_ids
    const { data, error } = await supabase.rpc('campanha_config_salvar', { p_cfg: novo })
    if (error || !data?.ok) { setMsg('Erro: ' + ((data && data.erro) || (error && error.message) || 'não salvou')); return }
    setMsg('✓ Salvo. O ranking já usa a configuração nova.')
    onSalvo && onSalvo()
  }
  const campo = { padding: 8, borderRadius: 9, border: '1px solid #cbd5e1', fontFamily: 'inherit', fontSize: 13, width: '100%', boxSizing: 'border-box' }
  const rot = (t, el) => <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>{t}{el}</label>
  const NOMES = { boas_vindas: 'Ao abrir (1x por dia)', faltam_dias: 'Ao abrir nos últimos 5 dias', subiu: 'Subiu de posição', bateu_minimo: 'Bateu o mínimo', ultrapassou: 'Ultrapassou alguém', top3: 'Entrou no top 3', abaixo_minimo: 'Abaixo do mínimo (na tela)',
    faixa_lider: 'Faixa · 1º lugar', faixa_lider_time: 'Faixa · time em 1º', faixa_subir: 'Faixa · para subir', faixa_subir_time: 'Faixa · time para subir', faixa_abaixo: 'Faixa · abaixo do mínimo', faixa_abaixo_time: 'Faixa · time abaixo do mínimo', faixa_fora: 'Faixa · fora do ranking', aviso_subiu: 'Aviso · subiu (título | subtítulo)', aviso_lider: 'Aviso · chegou em 1º (título | subtítulo)', aviso_passaram: 'Aviso · alguém passou (título | subtítulo)', comemoracao: 'Comemoração · título' }
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 700 }}><input type="checkbox" checked={f.ativo} onChange={e => set('ativo', e.target.checked)} /> Campanha ligada</label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10 }}>
        {rot('Título', <input style={campo} value={f.titulo} onChange={e => set('titulo', e.target.value)} />)}
        {rot('Início (horário de Brasília)', <input type="datetime-local" style={campo} value={f.inicio} onChange={e => set('inicio', e.target.value)} />)}
        {rot('Fim (horário de Brasília)', <input type="datetime-local" style={campo} value={f.fim} onChange={e => set('fim', e.target.value)} />)}
        {rot('Pagamento', <input type="date" style={campo} value={f.pagamento} onChange={e => set('pagamento', e.target.value)} />)}
        {rot('Conversão mínima (%)', <input style={campo} value={f.conversao_minima} onChange={e => set('conversao_minima', e.target.value)} />)}
        {rot('Piso de leads novos', <input style={campo} value={f.piso_leads_novos} onChange={e => set('piso_leads_novos', e.target.value)} />)}
        {(cfg.grupos || []).map(g => <div key={g.chave}>{rot(`Prêmios · ${g.nome} (1º, 2º… separados por vírgula)`, <input style={campo} value={f.premios[g.chave] || ''} onChange={e => setF(x => ({ ...x, premios: { ...x.premios, [g.chave]: e.target.value } }))} />)}</div>)}
      </div>
      <div style={{ fontSize: 12, color: '#64748b' }}>Mensagens: uma por linha; o sistema sorteia. Pode usar {'{nome} {posicao} {dias} {falta} {minimo} {premio} {vendas} {alvo} {quem} {faltam_leads}'}.</div>
      {Object.keys(f.mensagens).map(k => <div key={k}>{rot(NOMES[k] || k, <textarea rows={3} style={{ ...campo, resize: 'vertical' }} value={f.mensagens[k]} onChange={e => setF(x => ({ ...x, mensagens: { ...x.mensagens, [k]: e.target.value } }))} />)}</div>)}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button onClick={salvar} style={{ padding: '9px 16px', borderRadius: 10, border: 'none', background: VERDE, color: '#fff', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>Salvar configuração</button>
        {msg && <span style={{ fontSize: 12.5, fontWeight: 700, color: msg.startsWith('✓') ? '#15803d' : '#dc2626' }}>{msg}</span>}
      </div>
    </div>
  )
}

function Regras({ cfg, grupos }) {
  return (
    <div style={{ fontSize: 12, color: '#475569', background: '#f8fafc', borderRadius: 12, padding: '10px 12px', lineHeight: 1.55 }}>
      <b>Como funciona:</b> conversão = contratos <b>validados</b> ÷ leads <b>novos</b> recebidos na campanha{grupos.some(g => g.tipo === 'time') ? ' (na liderança, somando o time inteiro do líder)' : ''}. Toda venda validada a partir do início da campanha conta (lead novo, retrabalho, busca por telefone ou lead anterior); só os leads novos entram na conta da conversão, então retrabalho não atrapalha. Assinatura sem validação, cancelado e expirado não contam.
      Mínimo de <b>{cfg.conversao_minima}%</b> para premiar (abaixo disso não premia, nem em 1º) e pelo menos <b>{cfg.piso_leads_novos}</b> leads novos para entrar no ranking. Empate: ganha quem tem mais validados.
      {' '}{grupos.map(g => `${g.nome}: ${(g.premios || []).map((p, i) => `${i + 1}º ${reais(p)}`).join(', ')}`).join(' · ')}.
      {cfg.fim ? ` Vale até ${new Date(cfg.fim).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}{cfg.pagamento ? `, pagamento em ${new Date(cfg.pagamento + 'T12:00:00').toLocaleDateString('pt-BR')}.` : '.'}
    </div>
  )
}
