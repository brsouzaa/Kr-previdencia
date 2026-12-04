import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

// 04/12/2026 (Bruno) — QUADRO "CONSULTAS NO GERID" no topo da Mesa da Advogada.
// Os numeros vem prontos do banco (rpc gerid_consultas_advogadas); nada e calculado
// aqui alem da soma da linha de totais e do % de aprovacao.
// Quem ve o que e decidido no SERVIDOR pelo login (gerid_painel_acesso):
//   advogada = so a linha dela (escopo "propria") · Maithe = KR sem RT ("kr") · Bruno/Haru = tudo ("tudo").
// Sem acesso (ok=false) o quadro simplesmente nao aparece. Sem atualizacao automatica:
// so recarrega no botao Atualizar ou trocando o dia.

const DIAS_ATRAS_MAX = 60

function hojeISO() { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) }
function somaDias(iso, n) {
  const [a, m, d] = String(iso).split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10)
}
function fmtDia(iso) {
  const [a, m, d] = String(iso || '').split('-')
  return a && m && d ? `${d}/${m}/${a}` : ''
}
const num = (n) => Number(n || 0).toLocaleString('pt-BR')
const pct = (a, c) => (Number(c) > 0 ? Math.round((Number(a || 0) / Number(c)) * 100) + '%' : '—')
const rotEquipe = (e) => (e ? String(e).toUpperCase() : '—')

function useIsMobile() {
  const [m, setM] = useState(typeof window !== 'undefined' ? window.innerWidth <= 768 : false)
  useEffect(() => {
    const f = () => setM(window.innerWidth <= 768)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return m
}

const cs = {
  box: { background: '#ffffff', borderRadius: 13, padding: 16, margin: '12px 0 16px', border: '0.5px solid rgba(15,23,42,0.08)', boxShadow: '0 1px 2px rgba(15,23,42,.06)' },
  topo: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  tit: { fontSize: 15, fontWeight: 700, color: '#0f172a' },
  atual: { fontSize: 12, color: '#5b6b84', marginTop: 2 },
  btn: (off) => ({ padding: '7px 13px', background: off ? '#e2e8f0' : '#0f172a', color: off ? '#94a3b8' : '#ffffff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: off ? 'wait' : 'pointer', fontFamily: 'inherit' }),
  dias: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 },
  equipes: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginLeft: 'auto', paddingLeft: 10, borderLeft: '1px solid #e4eaf3' },
  chip: (on) => ({ padding: '6px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', background: on ? '#0f172a' : '#f2f5fa', color: on ? '#ffffff' : '#0f172a', border: '0.5px solid rgba(15,23,42,0.09)', fontFamily: 'inherit' }),
  data: (on) => ({ padding: '5px 9px', borderRadius: 9, fontSize: 12.5, fontFamily: 'inherit', color: '#0f172a', background: on ? 'rgba(15,23,42,.06)' : '#ffffff', border: on ? '1px solid #0f172a' : '0.5px solid rgba(15,23,42,0.16)' }),
  numeros: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))', gap: 8, marginTop: 12 },
  num: (forte) => ({ background: forte ? 'rgba(5,150,105,.08)' : '#f8fbff', border: forte ? '1px solid rgba(5,150,105,.35)' : '0.5px solid #d7e0ec', borderRadius: 10, padding: '9px 11px' }),
  numRot: { fontSize: 10.5, fontWeight: 700, color: '#5b6b84', textTransform: 'uppercase', letterSpacing: '0.5px' },
  numVal: { fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2, fontVariantNumeric: 'tabular-nums' },
  vazio: { marginTop: 12, fontSize: 13, color: '#5b6b84' },
  aviso: { marginTop: 8, fontSize: 12, color: '#92400e' },
  tabWrap: { marginTop: 12, overflowX: 'auto' },
  tab: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: (dir) => ({ textAlign: dir ? 'right' : 'left', fontSize: 10.5, fontWeight: 700, color: '#5b6b84', textTransform: 'uppercase', letterSpacing: '0.5px', padding: '7px 9px', borderBottom: '1px solid #e4eaf3', whiteSpace: 'nowrap' }),
  td: (dir, forte) => ({ textAlign: dir ? 'right' : 'left', padding: '8px 9px', borderBottom: '1px solid #eef2f8', color: '#0f172a', fontWeight: forte ? 700 : 400, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }),
  card: { border: '0.5px solid #d7e0ec', borderRadius: 10, padding: '10px 12px', marginTop: 8, background: '#f8fbff' },
  cardTopo: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  cardNome: { fontSize: 14, fontWeight: 700, color: '#0f172a' },
  cardGrade: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px', marginTop: 6, fontSize: 12.5, color: '#41506b' },
  b: { color: '#0f172a', fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
}

function Num({ rot, val, forte }) {
  return <div style={cs.num(forte)}><div style={cs.numRot}>{rot}</div><div style={cs.numVal}>{val}</div></div>
}

export default function ConsultasGeridHoje() {
  const isMobile = useIsMobile()
  const hoje = hojeISO()
  const minimo = somaDias(hoje, -DIAS_ATRAS_MAX)
  const [dia, setDia] = useState(hoje)
  const [dados, setDados] = useState(null)        // resposta ok=true da RPC
  const [semAcesso, setSemAcesso] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [falhou, setFalhou] = useState(false)     // erro ao atualizar depois de ja ter mostrado numeros
  const [equipeVer, setEquipeVer] = useState('todos')  // escopo "tudo" (Bruno/Haru): Todos | KR | RT
  const pedido = useRef(0)                        // troca rapida de dia: so vale a resposta do ultimo pedido

  const carregar = useCallback(async (d) => {
    const n = ++pedido.current
    setCarregando(true)
    // dia de hoje vai sem parametro: o banco usa a data de hoje de Sao Paulo
    const { data, error } = d && d !== hojeISO()
      ? await supabase.rpc('gerid_consultas_advogadas', { p_dia: d })
      : await supabase.rpc('gerid_consultas_advogadas')
    if (n !== pedido.current) return
    setCarregando(false)
    if (!error && data && data.ok === true) { setDados(data); setFalhou(false); setSemAcesso(false); return }
    if (!error && data && data.ok === false) { setSemAcesso(true); return }   // sem_acesso: some, sem aviso
    setFalhou(true)
  }, [])

  useEffect(() => { carregar(dia) }, [carregar, dia])

  // sem acesso, ou a primeira carga ainda nao voltou/deu erro: nao mostra nada
  if (semAcesso || !dados) return null

  const veTudo = dados.escopo === 'tudo'
  const todas = Array.isArray(dados.advogadas) ? dados.advogadas : []
  // 04/12/2026 (Bruno): quem ve tudo alterna entre Todos, KR e RT. So filtra o que o banco ja mandou;
  // KR = tudo que nao e RT (mesma regra do escopo "kr" no banco). Os totais seguem o filtro.
  const lista = !veTudo || equipeVer === 'todos' ? todas
    : equipeVer === 'rt' ? todas.filter(a => a.equipe === 'rt')
    : todas.filter(a => a.equipe !== 'rt')
  const propria = dados.escopo === 'propria'
  const comEquipe = veTudo && equipeVer === 'todos'
  // "Ultima hora" o banco conta a partir de AGORA: em dia passado sempre daria 0
  const ehHoje = dados.dia === hojeISO()
  const ultHora = (n) => (ehHoje ? num(n) : '—')
  const tot = lista.reduce((t, a) => ({
    consultas: t.consultas + Number(a.consultas || 0),
    aprovou: t.aprovou + Number(a.aprovou || 0),
    cnis_vazio: t.cnis_vazio + Number(a.cnis_vazio || 0),
    ultima_hora: t.ultima_hora + Number(a.ultima_hora || 0),
  }), { consultas: 0, aprovou: 0, cnis_vazio: 0, ultima_hora: 0 })

  const trocarDia = (d) => {
    if (!d || d < minimo || d > hoje) return
    if (d === dia) carregar(d); else setDia(d)
  }
  const modo = dia === hoje ? 'hoje' : dia === somaDias(hoje, -1) ? 'ontem' : 'data'
  const eu = propria ? lista[0] : null

  return (
    <div style={cs.box}>
      <div style={cs.topo}>
        <div>
          <div style={cs.tit}>{propria ? 'Minhas consultas no Gerid' : 'Consultas no Gerid'}{veTudo && equipeVer !== 'todos' ? ` · ${equipeVer.toUpperCase()}` : ''} — {fmtDia(dados.dia)}</div>
          {dados.atualizado && <div style={cs.atual}>atualizado às {String(dados.atualizado).slice(0, 5)}</div>}
        </div>
        <button style={cs.btn(carregando)} disabled={carregando} onClick={() => carregar(dia)}>
          {carregando ? 'atualizando…' : 'Atualizar'}
        </button>
      </div>

      <div style={cs.dias}>
        <button style={cs.chip(modo === 'hoje')} onClick={() => trocarDia(hoje)}>Hoje</button>
        <button style={cs.chip(modo === 'ontem')} onClick={() => trocarDia(somaDias(hoje, -1))}>Ontem</button>
        <input type="date" style={cs.data(modo === 'data')} value={dia} min={minimo} max={hoje}
          onChange={e => trocarDia(e.target.value)} aria-label="Escolher o dia" />
        {veTudo && (
          <div style={cs.equipes}>
            {[['todos', 'Todos'], ['kr', 'KR'], ['rt', 'RT']].map(([k, rot]) => (
              <button key={k} style={cs.chip(equipeVer === k)} onClick={() => setEquipeVer(k)}>{rot}</button>
            ))}
          </div>
        )}
      </div>
      {falhou && <div style={cs.aviso}>Não consegui atualizar agora. Os números abaixo são da última carga.</div>}

      {!lista.length ? (
        <div style={cs.vazio}>Nenhuma consulta neste dia.</div>
      ) : propria ? (
        // advogada: so os numeros dela, sem ranking
        <div style={cs.numeros}>
          <Num rot="Consultas" val={num(eu.consultas)} forte />
          <Num rot="Aprovadas" val={num(eu.aprovou)} />
          <Num rot="% aprovação" val={pct(eu.aprovou, eu.consultas)} />
          <Num rot="CNIS vazio" val={num(eu.cnis_vazio)} />
          <Num rot="Última hora" val={ultHora(eu.ultima_hora)} />
          <Num rot="Início" val={eu.primeira || '—'} />
          <Num rot="Última consulta" val={eu.ultima || '—'} />
        </div>
      ) : (
        <>
          <div style={cs.numeros}>
            <Num rot="Consultas" val={num(tot.consultas)} forte />
            <Num rot="Aprovadas" val={num(tot.aprovou)} />
            <Num rot="CNIS vazio" val={num(tot.cnis_vazio)} />
            <Num rot="Última hora" val={ultHora(tot.ultima_hora)} />
          </div>
          {isMobile ? (
            lista.map((a, i) => (
              <div key={(a.advogada || '') + i} style={cs.card}>
                <div style={cs.cardTopo}>
                  <span style={cs.cardNome}>{a.advogada}{comEquipe ? ` · ${rotEquipe(a.equipe)}` : ''}</span>
                  <span style={cs.b}>{num(a.consultas)}</span>
                </div>
                <div style={cs.cardGrade}>
                  <span>Aprovadas <b style={cs.b}>{num(a.aprovou)}</b> ({pct(a.aprovou, a.consultas)})</span>
                  <span>CNIS vazio <b style={cs.b}>{num(a.cnis_vazio)}</b></span>
                  <span>Última hora <b style={cs.b}>{ultHora(a.ultima_hora)}</b></span>
                  <span>Início <b style={cs.b}>{a.primeira || '—'}</b> · Última <b style={cs.b}>{a.ultima || '—'}</b></span>
                </div>
              </div>
            ))
          ) : (
            <div style={cs.tabWrap}>
              <table style={cs.tab}>
                <thead>
                  <tr>
                    <th style={cs.th()}>Advogada</th>
                    {comEquipe && <th style={cs.th()}>Equipe</th>}
                    <th style={cs.th(1)}>Consultas</th>
                    <th style={cs.th(1)}>Aprovadas</th>
                    <th style={cs.th(1)}>% aprovação</th>
                    <th style={cs.th(1)}>CNIS vazio</th>
                    <th style={cs.th(1)}>Última hora</th>
                    <th style={cs.th(1)}>Início</th>
                    <th style={cs.th(1)}>Última consulta</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((a, i) => (
                    <tr key={(a.advogada || '') + i}>
                      <td style={cs.td(0, true)}>{a.advogada}</td>
                      {comEquipe && <td style={cs.td()}>{rotEquipe(a.equipe)}</td>}
                      <td style={cs.td(1, true)}>{num(a.consultas)}</td>
                      <td style={cs.td(1)}>{num(a.aprovou)}</td>
                      <td style={cs.td(1)}>{pct(a.aprovou, a.consultas)}</td>
                      <td style={cs.td(1)}>{num(a.cnis_vazio)}</td>
                      <td style={cs.td(1)}>{ultHora(a.ultima_hora)}</td>
                      <td style={cs.td(1)}>{a.primeira || '—'}</td>
                      <td style={cs.td(1)}>{a.ultima || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
