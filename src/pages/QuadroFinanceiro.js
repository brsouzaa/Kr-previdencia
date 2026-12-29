import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'

// ===== PAINEL FINANCEIRO · MAE RETROATIVO (16/12/2026, Bruno; nasceu como "Quadro Financeiro") =====
// Layout igual ao prototipo aprovado (Quadro Financeiro · Mae Retroativo.html) + coluna DARF + grafico de evolucao.
// Dados: Acompanhamento de clientes (posdef_casos com data de pagamento) via RPC quadro_fin_lista.
// Cliente, forma de pagamento, equipe e vendedor vem do sistema (so leitura). Editavel no pop-up:
// Honorario, Comissao vendedor, Fabio, Bruno, Maithe, Karol e DARF (valor e pago/nao pago).
// O que e editado aqui fica SO no quadro (tabela quadro_fin_itens) e nao mexe no Acompanhamento.
// 16/12/2026 (Bruno): "Empresa" virou "Lucro". DARF desconta do lucro. Cliente pagou + data vem SEMPRE do
// Acompanhamento (sincronizado); no honorario o quadro so ajusta o valor. Haru so visualiza.
// 16/12/2026 (Bruno): honorario alterado aqui ATUALIZA o Acompanhamento (posdef_casos.honorario_valor) — o banco faz.
// Acesso: admin + Haru (o banco confere de novo). "Usuario que esta alterando" = so admins.
// Valores de comissao: configuraveis (fin_times.comissao_contrato + app_config quadro_fin_regras).
// 23/12/2026 (Bruno/Fabio): 1) somatorio (pago / em aberto) na linha cinza de cada data; 2) Karol so nos MANUAIS do
// call center (regra karol.so_manual); 3) DARF: guia zerada nao segura a baixa + botao "Salvar como pago";
// 4) Quadro de Deferido: deferidos que ainda nao tem data de recebimento, por semana do deferimento (so leitura).
// 23/12/2026 (Bruno, tarde): 1) Karol recebe nos MANUAIS e nos PREVSEMPRE do call center quando o pagamento do cliente e
// de 05/01/2027 em diante (regra karol.todos_desde); 2) pop-up no canto quando um inadimplente paga o honorario atrasado
// (o banco cria a notificacao na baixa) e historico de quem pagou atrasado (todos, inclusive os antigos); 3) opcao "Todos" no grafico (previsto e pago juntos).

// 29/12/2026 (Bruno/Fabio): coluna e card da JESSICA, depois da Maithe. Comeca tudo zerado (sem regra de valor).
const KEYS = ['com', 'fabio', 'bruno', 'maithe', 'jessica', 'karol', 'darf']
const LBL = { fee: 'Honorário', com: 'Comissão vendedor', fabio: 'Fabio', bruno: 'Bruno', maithe: 'Maithe', jessica: 'Jéssica', karol: 'Karol', darf: 'DARF', emp: 'Lucro' }
const RECARGA_MS = 30000

const CSS = `
.qf{--bg:#ffffff;--card:#fff;--tx:#1f2937;--mut:#6b7280;--bd:#e5e7eb;--hd:#f3f4f6;--ok:#d9f4e1;--okt:#166534;--no:#fdeaea;--not:#991b1b;--emp:#dbeafe;--empt:#1e40af;--pri:#374151;
 background:var(--bg);color:var(--tx);font:14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:16px;border-radius:16px;color-scheme:light}
.qf *{box-sizing:border-box}
.qf h1{font-size:22px;margin:0}.qf .sub{color:var(--mut);font-size:13px;margin:2px 0 12px}
.qf .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.qf .pill,.qf select,.qf .btn{border:1px solid var(--bd);background:var(--card);color:var(--tx);border-radius:12px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer}
.qf .pill.on{background:var(--pri);color:#fff;border-color:var(--pri)}
.qf select{font-weight:500}
.qf .busca{border:1px solid var(--bd);background:var(--card);color:var(--tx);border-radius:12px;padding:8px 14px;font:inherit;font-weight:500;min-width:240px;flex:1 1 240px;max-width:360px}
.qf .busca:focus{outline:2px solid var(--pri);outline-offset:-1px}
.qf .card{background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:12px;box-shadow:0 1px 3px rgba(0,0,0,.06)}
.qf .wrap{overflow:auto;max-height:min(844px,72vh);border-radius:10px;border:1px solid var(--bd)}
.qf table{border-collapse:separate;border-spacing:0;width:100%;min-width:1200px}
.qf th{position:sticky;top:0;background:var(--hd);z-index:2;text-align:right;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#4b5563;padding:10px 10px;border-bottom:1px solid var(--bd)}
.qf td{padding:0 10px;height:40px;border-bottom:1px solid var(--bd);text-align:right;white-space:nowrap}
.qf th:nth-child(-n+3),.qf td:nth-child(-n+3){text-align:left}
.qf tr.gh td{background:var(--hd);font-weight:700;font-size:12px;height:30px;color:var(--mut)}
.qf tr.gh td.sm{text-align:right;font-size:10px;font-weight:600;line-height:1.35;padding:4px 8px;font-variant-numeric:tabular-nums}
.qf tr.gh td.sm b{display:block;font-weight:700}.qf tr.gh td.sm .g{color:var(--okt)}.qf tr.gh td.sm .r{color:var(--not)}.qf tr.gh td.sm .e2{color:var(--empt)}.qf tr.gh td.sm .e{color:var(--empt);font-size:11px}
.qf tr.gh td.gt{white-space:normal;line-height:1.3;padding:5px 10px}.qf tr.gh td.gt small{display:block;font-size:11px;font-weight:600;opacity:1;line-height:1.35;color:#374151}
.qf .topo{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.qf .modo{display:flex;flex-direction:column;gap:4px;border:1px solid var(--bd);border-radius:12px;padding:8px 14px;background:var(--card);margin-bottom:10px}
.qf .modo label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer}.qf .modo input{accent-color:var(--pri);margin:0}
.qf .fp.INDEF{background:#f3f4f6;color:#6b7280}
.qf .fp{font-size:11px;font-weight:700;padding:3px 8px;border-radius:8px}.qf .fp.PREVSEMPRE{background:#ede9fe;color:#5b21b6}.qf .fp.MANUAL{background:#fef3c7;color:#92400e}
.qf td.cl{cursor:pointer;transition:filter .15s}.qf td.cl:hover{filter:brightness(.95);outline:2px solid var(--pri);outline-offset:-2px}
.qf .ok{background:var(--ok);color:var(--okt)}.qf .no{background:var(--no);color:var(--not)}.qf .emp{background:var(--emp);color:var(--empt);font-weight:600}
.qf td small{display:block;font-size:10px;opacity:.75;line-height:1}
.qf td.neu{background:var(--card)}
.qf tfoot td{position:sticky;bottom:0;background:var(--hd);font-weight:700;height:36px;z-index:2}
.qf tfoot tr.b td{bottom:36px}
.qf .kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px}
.qf .k{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:12px 14px;box-shadow:0 1px 3px rgba(0,0,0,.06);display:flex;flex-direction:column;gap:4px;border-top:3px solid var(--kc,#9ca3af)}
.qf .k b{display:flex;align-items:center;gap:6px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);min-height:2.7em;line-height:1.3}
.qf .k span{font-size:clamp(18px,1.6vw,22px);font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.qf .k i{display:block;font-style:normal;font-size:12px;color:var(--mut)}
.qf .k .br{height:6px;border-radius:99px;background:#eef0f3;overflow:hidden;margin-top:4px}.qf .k .br>div{height:100%;border-radius:99px;background:var(--kc)}
.qf .k.g span{color:var(--okt)}.qf .k.r span{color:var(--not)}.qf .k.e span{color:var(--empt)}
.qf .fl{animation:qffl .8s}@keyframes qffl{0%{background:#fde68a;color:#000}100%{}}
.qf .pp{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:10px}
.qf .pc{background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:10px 12px;font-size:12px;display:flex;flex-direction:column;gap:5px}
.qf .pc .t{display:flex;justify-content:space-between;align-items:baseline;gap:6px}.qf .pc .t b{font-size:13px}.qf .pc .t em{font-style:normal;font-size:11px;font-weight:700;color:var(--mut);white-space:nowrap}
.qf .pc .br{height:6px;border-radius:99px;background:var(--no);overflow:hidden}.qf .pc .br>div{height:100%;background:#22c55e;border-radius:99px}
.qf .pc .ln{display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}.qf .pc .ln span{color:var(--mut)}
.qf .pc .ln b.g{color:var(--okt)}.qf .pc .ln b.r{color:var(--not)}
.qf .nm{white-space:normal!important;min-width:170px;max-width:clamp(170px,24vw,340px);padding:5px 10px!important;line-height:1.2;position:sticky;left:0;z-index:1}
.qf .nm b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:clamp(12px,.55vw + 6px,14px)}
.qf thead th:first-child{left:0;z-index:3}.qf tfoot td:first-child{left:0;z-index:3}
.qf .dt{border:1px solid var(--bd);background:var(--card);color:var(--tx);border-radius:12px;padding:7px 10px;font:inherit;font-weight:500}
.qf .mod{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:2000;padding:16px}
.qf .box{background:var(--card);border-radius:16px;padding:18px;width:100%;max-width:380px}
.qf .box h3{margin:0 0 2px;font-size:17px}.qf .box p{margin:0 0 12px;color:var(--mut);font-size:12px}
.qf .box label{display:block;font-size:12px;font-weight:600;margin:10px 0 4px}
.qf .box input,.qf .box select{width:100%;padding:9px 10px;border-radius:10px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font:inherit}
.qf .box input:disabled,.qf .box select:disabled{background:#f9fafb;color:var(--mut)}
.qf .ac{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}.qf .ac .btn{flex:1}
.qf .btn.p{background:#16a34a;color:#fff;border-color:#16a34a}.qf .btn.d{color:var(--not)}
.qf .toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:#111827;color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;transition:.3s;pointer-events:none;z-index:2100}
.qf .leg{font-size:12px;color:var(--mut);margin-top:8px}.qf .leg i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-2px;margin:0 4px 0 10px}
.qf .lk{border:0;background:none;color:var(--empt);font:inherit;font-size:12px;font-weight:700;cursor:pointer;padding:4px 0;text-decoration:underline;text-underline-offset:2px}
.qf .pop{position:fixed;right:18px;bottom:calc(76px + env(safe-area-inset-bottom,0px));width:330px;max-width:calc(100vw - 36px);max-height:min(72vh,560px);display:flex;flex-direction:column;background:var(--card);border:1px solid #86efac;border-radius:14px;box-shadow:0 14px 34px rgba(0,0,0,.22);z-index:260;overflow:hidden}
.qf .pt{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#f0fdf4;color:var(--okt);padding:10px 8px 10px 14px;font-size:14px;border-bottom:1px solid #bbf7d0}
.qf .pt .x{border:0;background:none;font-size:22px;line-height:1;color:var(--mut);cursor:pointer;padding:4px 8px}
.qf .pl{overflow:auto;padding:0 14px}.qf .avc{padding:12px 0}.qf .avc+.avc{border-top:1px solid var(--bd)}.qf .avn{display:block;font-size:14px;margin-bottom:6px}
.qf .avc dl{margin:0;font-size:12px}.qf .avc dl>div{display:flex;justify-content:space-between;gap:10px;padding:2px 0}.qf .avc dt{color:var(--mut)}.qf .avc dd{margin:0;text-align:right;font-weight:600}
.qf .avc .dst dd{color:var(--okt)}.qf .avc .dst dt{color:var(--tx)}.qf .avb{display:flex;gap:14px;margin-top:6px}
.qf .pf{display:flex;justify-content:space-between;gap:10px;padding:8px 14px;border-top:1px solid var(--bd);background:var(--hd)}
.qf .popm{position:fixed;right:18px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:260;border:1px solid #86efac;background:#f0fdf4;color:var(--okt);font:inherit;font-size:13px;font-weight:700;border-radius:999px;padding:10px 16px;box-shadow:0 8px 20px rgba(0,0,0,.16);cursor:pointer}
.qf .hb{margin-left:auto}.qf .box.hist{max-width:1180px;max-height:88vh;display:flex;flex-direction:column}.qf .htb{overflow:auto;margin-top:12px;border:1px solid var(--bd);border-radius:12px}
.qf .hist table{width:100%;min-width:900px;border-collapse:collapse;font-size:13px}.qf .hist th,.qf .hist td{text-align:left;padding:8px 10px;white-space:nowrap;border-bottom:1px solid var(--bd)}.qf .hist td{background:var(--card)}
.qf .hist td:first-child{white-space:normal;min-width:190px}.qf .hist td small{display:block;color:var(--mut);font-size:11px}.qf .hist tbody tr{cursor:pointer}.qf .hist tbody tr:hover td{background:var(--hd)}
.qf .hist .r{color:var(--not)}
.qf .gr{margin-top:12px}.qf .gr h2{font-size:16px;margin:0}.qf .gr .sub{margin:2px 0 10px}
.qf .chip{border:1px solid var(--bd);background:var(--card);color:var(--mut);border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.qf .chip.on{color:var(--tx);border-color:#cbd5e1;background:#f8fafc}.qf .chip .dot{width:9px;height:9px;border-radius:999px}
.qf .tip{position:absolute;pointer-events:none;background:#111827;color:#fff;border-radius:10px;padding:8px 10px;font-size:12px;line-height:1.45;white-space:nowrap;z-index:5;box-shadow:0 6px 20px rgba(0,0,0,.18)}
`

// ---------- utilidades ----------
const isoHoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const br = (s) => (s ? String(s).slice(0, 10).split('-').reverse().slice(0, 2).join('/') : '')
const brAno = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '')
const segunda = (iso) => { const d = new Date(iso + 'T12:00:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return d.toISOString().slice(0, 10) }
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
// 23/12/2026: recorte da semana do Quadro de Deferido = segunda a domingo (o mesmo do filtro "Semana"), com o nome da terca
const nomeSemana = (seg) => `Semana do dia ${brAno(somaDias(seg, 1))}`
// 16/12/2026 (Bruno): EMPRESA separada — a RT CREDITOS (time 'rt') nao entra nos numeros da KR. Padrao: KR.
const EMPRESAS = [['kr', 'KR'], ['rt', 'RT CRÉDITOS'], ['', 'Todas']]
const empresaDe = (t) => (t === 'rt' ? 'rt' : 'kr')
// status do lead: os mesmos nomes do Acompanhamento de clientes
// 16/12/2026 (Bruno): "A pagar" = ainda nao chegou a data (nao e inadimplente); "Pagamento atrasado" = passou da data sem pagar
const STATUS = [['a_pagar', 'A pagar (no prazo)'], ['atrasado', 'Pagamento atrasado'], ['baixado', 'Cliente pagou'], ['prevsempre', 'PrevSempre']]
const passaStatus = (r, fs) => (fs === 'a_pagar' ? r.noPrazo : fs === 'atrasado' ? (!r.pg && !r.noPrazo) : fs === 'baixado' ? !!r.pg : fs === 'prevsempre' ? r.st === 'prevsempre' : true)
const soDig = (t) => String(t || '').replace(/\D/g, '')
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const statusDe = (l, hoje) => (l.etapa === 'baixado' ? 'baixado' : l.etapa === 'prevsempre' ? 'prevsempre'
  : String(l.data_pagamento).slice(0, 10) < hoje ? 'atrasado' : 'aguardando_pagamento')
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// valor padrao de cada pessoa pelas regras (configuraveis no banco)
function valorPadrao(k, l, R) {
  const t = l.time_chave
  const prev = !!l.prevsempre
  const zero = (lista) => (lista || []).includes(t)
  if (k === 'com') {
    const esp = (R.comissao_vendedor_especial || {})[t]
    if (esp) return Number(prev ? esp.prevsempre : esp.manual) || 0
    return Number((R.comissao_time || {})[t]) || 0
  }
  if (k === 'fabio') return zero(R.fabio?.zero_times) ? 0 : Number(R.fabio?.valor) || 0
  if (k === 'bruno') return zero(R.bruno?.zero_times) ? 0 : Number(R.bruno?.valor) || 0
  if (k === 'maithe') return (R.maithe?.so_prevsempre && !prev) ? 0 : Number(R.maithe?.valor) || 0
  // 23/12/2026 (Bruno): Karol recebe em TODOS do call center (manual e PrevSempre) com pagamento de karol.todos_desde em
  // diante. Antes dessa data vale so_manual. Sem data ainda (Quadro de Deferido) = vai cair depois dela.
  if (k === 'karol') {
    const desde = R.karol?.todos_desde
    const todos = !!desde && (l.aguardaData || String(l.data_pagamento || '').slice(0, 10) >= desde)
    return (R.karol?.so_times || []).includes(t) && !(R.karol?.so_manual && prev && !todos) ? Number(R.karol?.valor) || 0 : 0
  }
  return 0 // jessica e darf: comecam vazios
}

// monta a linha com o que veio do Acompanhamento + o que foi editado no quadro
function montar(l, R, hoje) {
  const it = l.itens || {}
  const feeIt = it.fee || {}
  const feePago = !!l.cliente_pagou   // sempre do Acompanhamento
  const feeOrig = l.honorario_original != null ? Number(l.honorario_original) : Number(R.honorario_padrao) || 0
  // 16/12/2026 (Bruno): DARF da RT e obrigacao da RT, nao da KR — coluna fica "—" e nao abre
  const semDarf = (R.darf?.zero_times || []).includes(l.time_chave)
  const r = {
    semDarf,
    id: l.id, n: l.nome, t: l.time_chave, tn: l.time_nome, s: l.vendedora_nome, sid: l.vendedora_id,
    d: String(l.data_pagamento).slice(0, 10), f: l.prevsempre ? 'PREVSEMPRE' : 'MANUAL',
    st: statusDe(l, hoje), cpf: soDig(l.cpf), tel: soDig(l.telefone), busca: semAcento(l.nome),
    feeOrig, origemSistema: l.honorario_original != null,
    fee: feeIt.valor != null ? Number(feeIt.valor) : feeOrig,
    pg: feePago ? { d: l.cliente_pago_em || null, u: 'Acompanhamento' } : null,
    feeHist: feeIt.em ? { u: feeIt.por_nome, em: feeIt.em } : null,
    it: {},
  }
  KEYS.forEach(k => {
    const x = it[k] || {}
    const v = x.valor != null ? Number(x.valor) : valorPadrao(k, l, R)
    let pg = x.pago ? { d: x.pago_em, u: x.por_nome } : null
    // Maithe fica paga sozinha quando o cliente paga (se ninguem mexeu nela no quadro)
    if (k === 'maithe' && x.pago == null && r.pg && v) pg = { d: r.pg.d, u: 'Automático' }
    r.it[k] = { v, pg, hist: x.em ? { u: x.por_nome, em: x.em } : null }
  })
  // 16/12/2026 (Bruno): DARF AUTOMATICA — vem das guias de complementacao do Protocolo (pagas pela KR).
  // Pago/vai pagar vem do Protocolo; aqui so ajusta valor/data (o banco grava de volta na pendencia).
  // 18/12/2026 (Bruno/Fabio): pago/vai pagar pode ser marcado aqui (volta para o Protocolo) e da para lancar
  // uma guia EXTRA que nao esta no Protocolo (fica so no quadro, item darf). vp = quanto ja foi pago.
  const guias = (l.guias || []).filter(g => g.valor != null)
  if (guias.length && !semDarf) {
    const xd = it.darf || {}
    const extra = xd.valor != null && Number(xd.valor) > 0 ? { v: Number(xd.valor), pago: !!xd.pago, d: xd.pago_em || null } : null
    const pagas = guias.filter(g => g.pago)
    const ult = [...pagas.map(g => g.data), extra && extra.pago ? extra.d : null].filter(Boolean).sort().pop()
    // 23/12/2026 (Fabio): guia com R$ 0 nao conta — antes uma guia zerada em "vai pagar" segurava a DARF inteira em aberto
    const tudoPago = guias.every(g => g.pago || !Number(g.valor)) && (!extra || extra.pago)
    r.guias = guias
    r.darfExtra = extra
    r.it.darf = { v: guias.reduce((a, g) => a + Number(g.valor || 0), 0) + (extra ? extra.v : 0),
      vp: pagas.reduce((a, g) => a + Number(g.valor || 0), 0) + (extra && extra.pago ? extra.v : 0),
      pg: tudoPago ? { d: ult || null, u: 'Protocolo' } : null, hist: null, auto: true }
  }
  // 16/12/2026 (Bruno): cliente que ainda nao chegou na data de pagamento NAO e inadimplente -> linha branca
  r.noPrazo = !r.pg && r.d >= hoje
  return r
}
// 23/12/2026: linha do Quadro de Deferido — a data que manda e a do deferimento; nada vence (linha branca)
function montarDef(l, R, hoje) {
  const semForma = !l.prevsempre && l.etapa === 'deferido'   // ainda nao passou pelo passo do PrevSempre
  const r = montar({ ...l, data_pagamento: l.data_deferimento, aguardaData: true }, R, hoje)
  if (semForma) { r.f = 'A DEFINIR'; r.it.maithe = { v: 0, pg: null }; if (!R.karol?.todos_desde) r.it.karol = { v: 0, pg: null } }
  r.noPrazo = true
  return r
}
const custoPrev = (r) => KEYS.reduce((a, k) => a + r.it[k].v, 0)
const emp = (r) => r.fee - custoPrev(r)
const pagoV = (x) => (x.vp != null ? x.vp : x.pg ? x.v : 0)   // 18/12: DARF pode estar paga em parte (guia a guia)
const empR = (r) => (r.pg ? r.fee : 0) - KEYS.reduce((a, k) => a + pagoV(r.it[k]), 0)

const fmtCpf = (c) => String(c || '').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
const fmtTel = (t) => String(t || '').replace(/^55(\d{10,11})$/, '$1').replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') || '—'

// 23/12/2026 (Bruno): o que falta pagar de comissao tem 3 situacoes — a = em aberto (cliente ja pagou, falta pagar o
// colaborador), f = previsto (o honorario ainda vai chegar, no prazo), i = inadimplencia (cliente passou da data e nao pagou)
const sitFalta = (r) => (r.pg ? 'a' : r.noPrazo ? 'f' : 'i')

export default function QuadroFinanceiro() {
  const { profile } = useAuth()
  const [dados, setDados] = useState(null)
  const [modo, setModo] = useState('fin')   // 23/12/2026 (Fabio): fin = Quadro Financeiro (sempre abre nele) | def = Quadro de Deferido
  const ehDef = modo === 'def'
  const [erro, setErro] = useState('')
  const [P, setP] = useState('mes')   // 16/12/2026 (Bruno): abre no mes atual
  const [PD, setPD] = useState({ de: '', ate: '' })   // periodo especifico (entre duas datas)
  const [FE, setFE] = useState('')
  const [FV, setFV] = useState('')
  const [FEmp, setFEmp] = useState('kr')   // empresa: KR (padrao) | RT CREDITOS | todas
  const [FS, setFS] = useState('')   // status do lead
  const [FF, setFF] = useState('')   // forma de pagamento
  const [Q, setQ] = useState('')     // busca: nome, CPF ou telefone
  const [cur, setCur] = useState(null)
  const [form, setForm] = useState({ d: '', v: '', u: '' })
  const [salvando, setSalvando] = useState(false)
  const [toast, setToast] = useState('')
  const toastT = useRef(null)
  const flashRef = useRef(null)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('quadro_fin_lista')
    if (error || !data?.ok) { setErro(error?.message || data?.erro || 'Não foi possível carregar'); return }
    setErro(''); setDados(data)
  }, [])
  useEffect(() => { carregar() }, [carregar])
  // tempo real: o que mudar no Acompanhamento aparece aqui sozinho
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) carregar() }, RECARGA_MS); return () => clearInterval(t) }, [carregar])

  // 23/12/2026 (Bruno): inadimplente que pagou o honorario atrasado. A notificacao e criada pelo banco na hora da baixa,
  // uma por pessoa com acesso ao quadro; "visto" e de cada um (o mesmo do sino).
  const [avisos, setAvisos] = useState([])
  const [popFechado, setPopFechado] = useState(null)   // aviso mais novo quando fechou o pop-up (abre de novo se chegar outro)
  const [histAtr, setHistAtr] = useState(null)       // null = fechado | texto da busca
  const carregarAvisos = useCallback(async () => {
    if (!profile?.id) return
    const { data, error } = await supabase.from('notificacoes').select('id, titulo, mensagem, lida, created_at')
      .eq('destinatario_id', profile.id).eq('tipo', 'honorario_atrasado').order('created_at', { ascending: false }).limit(60)
    if (!error && Array.isArray(data)) setAvisos(data)
  }, [profile?.id])
  useEffect(() => { carregarAvisos(); const t = setInterval(() => { if (!document.hidden) carregarAvisos() }, RECARGA_MS); return () => clearInterval(t) }, [carregarAvisos])
  async function marcarVisto(ids) {
    const { error } = await supabase.from('notificacoes').update({ lida: true, lida_em: new Date().toISOString() }).in('id', ids)
    if (error) { avisar('Não foi possível marcar como visto'); return }
    setAvisos(a => a.map(n => (ids.includes(n.id) ? { ...n, lida: true } : n)))
  }

  const R = useMemo(() => dados?.regras || {}, [dados])
  const hoje = isoHoje()
  const linhas = useMemo(() => (dados?.linhas || []).map(l => montar(l, R, hoje)), [dados, R, hoje])
  const defs = useMemo(() => (dados?.deferidos || []).map(l => montarDef(l, R, hoje)), [dados, R, hoje])
  const fonte = ehDef ? defs : linhas
  const admins = dados?.admins || []
  const podeEditar = !!dados?.pode_editar

  const times = useMemo(() => {
    const m = new Map()
    fonte.filter(r => r.t !== 'rt').forEach(r => { if (!m.has(r.t)) m.set(r.t, r.tn) })   // RT so no filtro de empresa
    const ordem = (dados?.times || []).map(t => t.chave)
    return [...m.entries()].sort((a, b) => (ordem.indexOf(a[0]) + 1 || 99) - (ordem.indexOf(b[0]) + 1 || 99))
  }, [fonte, dados])
  const vendedores = useMemo(() => {
    const m = new Map()
    fonte.filter(r => (!FEmp || empresaDe(r.t) === FEmp) && (!FE || r.t === FE)).forEach(r => { if (!m.has(r.sid)) m.set(r.sid, r.s) })
    return [...m.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])))
  }, [fonte, FE, FEmp])

  const inP = useCallback((r) => {
    if (P === 'all') return true
    if (P === 'dia') return r.d === hoje
    if (P === 'sem') { const ini = segunda(hoje); return r.d >= ini && r.d <= somaDias(ini, 6) }
    if (P === 'mes') return r.d.slice(0, 7) === hoje.slice(0, 7)
    if (P === 'per') return (!PD.de || r.d >= PD.de) && (!PD.ate || r.d <= PD.ate)
    return true
  }, [P, PD, hoje])
  // busca: nome sem acento e em qualquer ordem; CPF e telefone com ou sem mascara (telefone tambem com +55)
  const casaBusca = useCallback((r) => {
    const q = semAcento(Q)
    if (!q) return true
    if (/[a-z]/.test(q)) return q.split(' ').every(w => r.busca.includes(w))
    let qd = soDig(Q)
    if (qd.length >= 12 && qd.startsWith('55')) qd = qd.slice(2)
    return (qd.length >= 3 && r.cpf.includes(qd)) || (qd.length >= 4 && r.tel.includes(qd))
  }, [Q])
  const passa = useCallback((r) => inP(r) && (!FEmp || empresaDe(r.t) === FEmp) && (!FE || r.t === FE) && (!FV || r.sid === FV)
      && (!FF || r.f === FF) && casaBusca(r), [inP, FEmp, FE, FV, FF, casaBusca])
  // no Deferido a semana mais nova vem primeiro (e o que subiu agora que interessa)
  const L = useMemo(() => fonte.filter(r => passa(r) && (ehDef || !FS || passaStatus(r, FS)))
    .sort((a, b) => (a.d !== b.d ? ((a.d < b.d ? -1 : 1) * (ehDef ? -1 : 1)) : String(a.n).localeCompare(String(b.n)))), [fonte, passa, FS, ehDef])
  // deferidos que JA tem data de recebimento (estao no Financeiro): so entram na contagem da semana
  const jaFin = useMemo(() => {
    const m = new Map()
    if (ehDef) (dados?.linhas || []).forEach((l, i) => {
      if (!l.data_deferimento) return
      const r = { ...linhas[i], d: String(l.data_deferimento).slice(0, 10) }
      if (passa(r)) { const w = segunda(r.d); m.set(w, (m.get(w) || 0) + 1) }
    })
    return m
  }, [ehDef, dados, linhas, passa])

  const S = useMemo(() => {
    const a = { fee: 0, rec: 0, emp: 0, darfN: 0 }
    KEYS.forEach(k => { a[k] = 0; a[k + 'p'] = 0; a[k + 'a'] = 0; a[k + 'f'] = 0; a[k + 'i'] = 0 })
    L.forEach(r => {
      KEYS.forEach(k => { a[k + sitFalta(r)] += r.it[k].v - pagoV(r.it[k]) })
      a.fee += r.fee; if (r.pg) a.rec += r.fee; a.emp += emp(r)
      KEYS.forEach(k => { a[k] += r.it[k].v; a[k + 'p'] += pagoV(r.it[k]) })
      if (r.it.darf.v > 0) a.darfN += 1
    })
    return a
  }, [L])
  const out = KEYS.reduce((a, k) => a + S[k + 'p'], 0)
  const dev = KEYS.reduce((a, k) => a + S[k] - S[k + 'p'], 0)
  // 16/12/2026 (Bruno): equipe e DARF em cards separados (o lucro continua descontando os dois)
  const outEq = out - S.darfp
  const devEq = dev - (S.darf - S.darfp)
  const eqDe = (x) => KEYS.reduce((a, k) => a + (k === 'darf' ? 0 : S[k + x]), 0)
  // inadimplencia = so quem passou da data e nao pagou; quem esta no prazo e "a receber"
  const atras = L.filter(r => !r.pg && !r.noPrazo)
  const inad = atras.reduce((a, r) => a + r.fee, 0)
  const aReceber = L.filter(r => r.noPrazo).reduce((a, r) => a + r.fee, 0)
  const sobra = S.rec - out

  // numero que mudou pisca (rodape e cartoes)
  useEffect(() => {
    const raiz = flashRef.current
    if (!raiz) return
    raiz.querySelectorAll('[data-fl]').forEach(e => {
      const novo = e.textContent
      if (e.dataset.old && e.dataset.old !== novo) { e.classList.remove('fl'); void e.offsetWidth; e.classList.add('fl') }
      e.dataset.old = novo
    })
  })

  function avisar(t) { setToast(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 2200) }

  function abrir(r, k) {
    const x = k === 'fee' ? { v: r.fee, pg: r.pg } : r.it[k]
    const meuAdmin = admins.find(a => a.id === profile?.id)
    if (k === 'darf' && r.guias) {
      const ex = r.darfExtra
      setForm({ u: meuAdmin ? meuAdmin.id : (admins[0]?.id || ''), g: r.guias.map(g => ({ id: g.id, v: String(g.valor), d: g.data ? String(g.data).slice(0, 10) : '', pago: !!g.pago, pago0: !!g.pago })),
        ex: { on: !!ex, v: ex ? String(ex.v) : '', d: ex && ex.d ? String(ex.d).slice(0, 10) : hoje, pago: ex ? ex.pago : true, on0: !!ex } })
      setCur({ r, k }); return
    }
    setForm({ d: x.pg?.d ? String(x.pg.d).slice(0, 10) : (k === 'fee' ? '' : hoje), v: String(x.v), u: meuAdmin ? meuAdmin.id : (admins[0]?.id || '') })
    setCur({ r, k })
  }

  // 23/12/2026 (Fabio): darBaixa = botao "Salvar como pago" (igual as outras colunas): marca como pagas as guias com valor
  async function salvarGuias(darBaixa) {
    if (!cur || salvando || !podeEditar) return
    const { r } = cur
    const lista = form.g.map(g => { const valor = Number(String(g.v).replace(',', '.')); return { id: g.id, valor, data: g.d || null, pago: darBaixa === true && valor > 0 ? true : g.pago } })
    if (lista.some(g => !Number.isFinite(g.valor) || g.valor < 0)) { avisar('Valor inválido'); return }
    const ex = darBaixa === true && form.ex?.on ? { ...form.ex, pago: true } : (form.ex || {})
    const exV = ex.on ? Number(String(ex.v).replace(',', '.')) : 0
    if (ex.on && (!Number.isFinite(exV) || exV <= 0)) { avisar('Valor da guia extra inválido'); return }
    if (!form.u) { avisar('Escolha o usuário que está alterando'); return }
    setSalvando(true)
    const { data, error } = await supabase.rpc('quadro_fin_darf_salvar', { p_posdef: r.id, p_guias: lista, p_usuario: form.u })
    if (error || !data?.ok) { setSalvando(false); avisar(error?.message || data?.erro || 'Não foi possível salvar'); return }
    // guia extra (fora do Protocolo): fica so no quadro, no item darf
    let itens = null
    const antes = r.darfExtra
    const mudouExtra = ex.on !== !!antes || (ex.on && (exV !== antes.v || !!ex.pago !== antes.pago || (ex.pago && ex.d !== String(antes.d || '').slice(0, 10))))
    if (mudouExtra) {
      const rx = await supabase.rpc('quadro_fin_salvar', { p_posdef: r.id, p_item: 'darf', p_pago: ex.on ? !!ex.pago : false, p_valor: ex.on ? exV : 0, p_data: ex.d || hoje, p_usuario: form.u })
      if (rx.error || !rx.data?.ok) { setSalvando(false); avisar(rx.error?.message || rx.data?.erro || 'Guia extra não foi salva'); return }
      itens = rx.data.itens
    }
    setSalvando(false)
    setDados(d => d && ({ ...d, linhas: d.linhas.map(l => (l.id !== r.id ? l : { ...l, guias: data.guias || l.guias, ...(itens ? { itens } : {}) })) }))
    setCur(null)
    avisar(data.alteradas || mudouExtra ? (darBaixa === true ? 'DARF paga · totais atualizados' : 'DARF atualizada · totais atualizados') : 'Nada mudou')
  }

  async function salvar(pago) {
    if (!cur || salvando || !podeEditar) return
    const { r, k } = cur
    const v = Number(String(form.v).replace(',', '.'))
    if (!Number.isFinite(v) || v < 0) { avisar('Valor inválido'); return }
    if (!form.u) { avisar('Escolha o usuário que está alterando'); return }
    setSalvando(true)
    const { data, error } = await supabase.rpc('quadro_fin_salvar', {
      p_posdef: r.id, p_item: k, p_pago: pago, p_valor: v, p_data: form.d || hoje, p_usuario: form.u,
    })
    setSalvando(false)
    if (error || !data?.ok) { avisar(error?.message || data?.erro || 'Não foi possível salvar'); return }
    // atualiza a tela na hora (sem esperar a recarga)
    setDados(d => d && ({ ...d, linhas: d.linhas.map(l => (l.id !== r.id ? l : {
      ...l, itens: data.itens || l.itens, ...(k === 'fee' && data.honorario != null ? { honorario_original: data.honorario } : {}),
    })) }))
    setCur(null)
    if (k === 'fee') avisar('Honorário atualizado aqui e no Acompanhamento · totais atualizados')
    else avisar(pago ? `${LBL[k]} pago · totais atualizados` : `${LBL[k]} voltou para a pagar`)
  }

  function cell(r, k) {
    const x = k === 'fee' ? { v: r.fee, pg: r.pg } : r.it[k]
    if (ehDef) return <td key={k} className={x.v && x.pg ? 'ok' : 'neu'} style={x.v ? undefined : { color: 'var(--mut)' }}>{x.v ? brl(x.v) : '—'}{x.v && x.pg ? <small>pago {br(x.pg.d)}</small> : null}</td>
    // 18/12/2026 (Fabio): valor zero tambem abre o pop-up (da para corrigir quem foi zerado por engano).
    // So a DARF da RT continua fechada: e obrigacao da RT.
    if (k === 'darf' && r.semDarf && !x.v) return <td key={k} className="neu" style={{ color: 'var(--mut)' }}>—</td>
    if (k !== 'fee' && !x.v) return <td key={k} className="cl neu" style={{ color: 'var(--mut)' }} onClick={() => abrir(r, k)} title={k === 'darf' ? 'Lançar DARF' : `Editar ${LBL[k]}`}>—</td>
    return (
      <td key={k} className={`cl ${x.pg ? 'ok' : r.noPrazo ? 'neu' : 'no'}`} onClick={() => abrir(r, k)}>
        {brl(x.v)}{x.pg ? <small>pago {br(x.pg.d)}</small> : x.vp > 0 ? <small>pago {brl(x.vp)}</small> : null}
      </td>
    )
  }

  const avisosNovos = avisos.filter(n => !n.lida)
  // historico: sai dos proprios dados do quadro (cliente pagou depois da data), entao pega tambem os de antes do aviso existir
  const pagosAtraso = linhas.filter(r => r.pg?.d && String(r.pg.d).slice(0, 10) > r.d)
    .map(r => ({ ...r, atr: Math.round((new Date(String(r.pg.d).slice(0, 10) + 'T12:00:00Z') - new Date(r.d + 'T12:00:00Z')) / 864e5) }))
    .sort((a, b) => (a.pg.d < b.pg.d ? 1 : a.pg.d > b.pg.d ? -1 : b.atr - a.atr))
  const hq = semAcento(histAtr || '').trim(), hd = soDig(histAtr || '')
  const histLista = !hq ? pagosAtraso : pagosAtraso.filter(r => semAcento(`${r.n} ${r.s} ${r.tn}`).includes(hq) || (hd.length >= 3 && (r.cpf.includes(hd) || r.tel.includes(hd))))
  const verNoQuadro = (q) => { setModo('fin'); setP('all'); setFEmp(''); setFE(''); setFV(''); setFS(''); setFF(''); setQ(q) }
  const rotPer = ({ all: 'Todo o período', dia: `Hoje · ${brAno(hoje)}`, sem: `${brAno(segunda(hoje))} a ${brAno(somaDias(segunda(hoje), 6))}`, mes: `${MESES[Number(hoje.slice(5, 7)) - 1].replace(/^./, c => c.toUpperCase())}/${hoje.slice(0, 4)}`,
    per: PD.de && PD.ate ? `${brAno(PD.de)} a ${brAno(PD.ate)}` : PD.de ? `A partir de ${brAno(PD.de)}` : PD.ate ? `Até ${brAno(PD.ate)}` : 'Período: escolha as datas' })[P]
  const nomeTime = times.find(t => t[0] === FE)?.[1]
  const nomeVend = vendedores.find(v => v[0] === FV)?.[1]

  const pct = (a, b) => (b ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0)
  // [titulo, valor, classe, linha de baixo, cor do topo, % da barra (ou null)]
  const K = [
    ['💼 Total de honorário', S.fee, '', `${L.length} clientes`, '#6b7280', null],
    ['✅ Recebido até agora', S.rec, 'g', `${pct(S.rec, S.fee)}% do honorário`, '#16a34a', pct(S.rec, S.fee)],
    ['⏳ Inadimplência de honorário', inad, 'r', `${atras.length} atrasados · ${brl(aReceber)} a receber no prazo`, '#dc2626', pct(inad, S.fee)],
    ['💸 Já pago à equipe', outEq, '', `em aberto ${brl(eqDe('a'))} · previsto ${brl(eqDe('f'))}${eqDe('i') ? ` · inadimplência ${brl(eqDe('i'))}` : ''}`, '#7c3aed', pct(outEq, outEq + devEq)],
    ['🧾 DARF paga', S.darfp, '', S.darf ? `${S.darfN} cliente${S.darfN === 1 ? '' : 's'} · falta pagar ${brl(S.darf - S.darfp)} · total ${brl(S.darf)}` : 'nenhuma DARF no filtro', '#a16207', S.darf ? pct(S.darfp, S.darf) : null],
    ['🏦 Lucro (caixa)', sobra, 'e', 'recebido − equipe − DARF pagos', '#2563eb', null],
    ['📈 Lucro (previsto)', S.emp, 'e', `margem ${pct(S.emp, S.fee)}% do honorário`, '#1e40af', null],
  ]

  const KD = [
    ['📋 Deferidos sem data', L.length, '', 'aguardando a data de recebimento', '#6b7280', 'n'],
    ['💼 Honorário previsto', S.fee, '', 'quando receberem', '#2563eb'],
    ['💸 Equipe prevista', KEYS.reduce((a, k) => a + (k === 'darf' ? 0 : S[k]), 0), '', 'comissões pelas regras de hoje', '#7c3aed'],
    ['📈 Lucro (previsto)', S.emp, 'e', `margem ${pct(S.emp, S.fee)}% do honorário`, '#1e40af'],
  ]

  // 23/12/2026 (Fabio): somatorio da data na linha cinza (pago / em aberto / previsto / inadimplencia por coluna; DARF nao; lucro = soma da coluna)
  function somaGrupo(g) {
    const fee = { p: 0, a: 0, f: 0, i: 0 }, it = {}
    KEYS.forEach(k => { it[k] = { p: 0, a: 0, f: 0, i: 0 } })
    g.forEach(r => {
      fee[ehDef ? 'a' : r.pg ? 'p' : sitFalta(r)] += r.fee
      KEYS.forEach(k => { const p = pagoV(r.it[k]); it[k].p += p; it[k][ehDef ? 'a' : sitFalta(r)] += r.it[k].v - p })
    })
    return { fee, it, lucro: g.reduce((a, r) => a + (ehDef ? emp(r) : empR(r)), 0) }
  }
  const celSoma = (x, k) => (
    <td key={k} className="sm">{ehDef ? <b>{x.p + x.a ? brl(x.p + x.a) : '—'}</b>
      : !x.p && !x.a && !x.f && !x.i ? '—' : <><b className="g">Pago: {brl(x.p)}</b>{(x.a > 0 || (!x.f && !x.i)) && <b className={x.a ? 'r' : undefined}>Em aberto: {brl(x.a)}</b>}
        {x.f > 0 && <b className="e2">Previsto: {brl(x.f)}</b>}{x.i > 0 && <b className="r">Inadimpl.: {brl(x.i)}</b>}</>}</td>
  )
  const linhaGrupo = (ch, titulo, sub, g) => {
    const s = somaGrupo(g)
    return (
      <tr key={'g' + ch} className="gh">
        <td colSpan={3} className="gt">📅 {titulo}{sub ? <small>{sub}</small> : null}</td>
        {celSoma(s.fee, 'fee')}{KEYS.map(k => (k === 'darf' ? <td key={k} className="sm" /> : celSoma(s.it[k], k)))}
        <td className="sm"><b className="e">{brl(s.lucro)}</b></td>
      </tr>
    )
  }

  const darfAberta = !!(cur && cur.k === 'darf' && form.g && (form.g.some(g => !g.pago && Number(String(g.v).replace(',', '.')) > 0) || (form.ex?.on && !form.ex.pago)))

  let corpo = []
  const semanas = ehDef ? [...new Set([...L.map(r => segunda(r.d)), ...jaFin.keys()])].sort().reverse() : []
  if (ehDef) semanas.forEach(w => {
    const g = L.filter(r => segunda(r.d) === w)
    const ja = jaFin.get(w) || 0
    const tot = g.length + ja
    corpo.push(linhaGrupo(w, `${nomeSemana(w)} · ${tot} ${tot === 1 ? 'deferido' : 'deferidos'}`,
      `${br(w)} a ${br(somaDias(w, 6))} · ${g.length} sem data de recebimento · ${ja} já no Financeiro`, g))
    g.forEach(r => corpo.push(
      <tr key={r.id}>
        <td className="nm neu" title={r.n}><b>{r.n}</b><small>{r.tn} · deferido {br(r.d)}</small></td>
        <td className="neu"><span className={`fp ${r.f === 'A DEFINIR' ? 'INDEF' : r.f}`}>{r.f}</span></td>
        <td className="neu">{r.s}</td>
        {cell(r, 'fee')}{KEYS.map(k => cell(r, k))}
        <td className="emp">{brl(emp(r))}</td>
      </tr>,
    ))
  })
  if (!ehDef) L.forEach((r, j) => {
    if (j === 0 || L[j - 1].d !== r.d) {
      const g = L.filter(x => x.d === r.d)
      corpo.push(linhaGrupo(r.d, `Pagamento em ${brAno(r.d)} · ${g.length} ${g.length === 1 ? 'cliente' : 'clientes'}`, '', g))
    }
    const e = empR(r)
    corpo.push(
      <tr key={r.id}>
        <td className={`cl nm ${r.pg ? 'ok' : r.noPrazo ? 'neu' : 'no'}`} onClick={() => abrir(r, 'fee')} title={r.n}><b>{r.n}</b><small>{r.tn}</small></td>
        <td className="neu"><span className={`fp ${r.f}`}>{r.f}</span></td>
        <td className="neu">{r.s}</td>
        {cell(r, 'fee')}
        {KEYS.map(k => cell(r, k))}
        <td className="emp" style={e < 0 ? { color: 'var(--not)' } : undefined}>
          {brl(e)}{!r.pg ? ' ⏳' : KEYS.every(k => !r.it[k].v || r.it[k].pg) ? ' ✔' : ''}
        </td>
      </tr>,
    )
  })

  const x = cur ? (cur.k === 'fee' ? { v: cur.r.fee, pg: cur.r.pg, hist: cur.r.feeHist } : cur.r.it[cur.k]) : null

  return (
    <div className="qf" ref={flashRef}>
      <style>{CSS}</style>
      <div className="topo"><div>
      <h1>💰 {ehDef ? 'Quadro de Deferido' : 'Quadro Financeiro'} · Mãe Retroativo</h1>
      <div className="sub">{ehDef ? 'Data do deferimento: ' : ''}{rotPer} · {FEmp ? EMPRESAS.find(x => x[0] === FEmp)[1] : 'KR + RT CRÉDITOS'} · {nomeVend ? 'Vendedor ' + nomeVend : nomeTime || 'Todas as equipes e vendedores'}
        {FS && !ehDef ? ' · ' + STATUS.find(x => x[0] === FS)?.[1] : ''}{FF ? ' · ' + FF : ''}{Q.trim() ? ` · busca "${Q.trim()}"` : ''}</div>
      </div>
        {!ehDef && <button className="btn hb" onClick={() => setHistAtr('')}>🕘 Pagos com atraso ({pagosAtraso.length})</button>}
        <div className="modo" role="radiogroup" aria-label="Qual quadro mostrar">
          {[['fin', 'Quadro Financeiro'], ['def', 'Quadro de Deferido']].map(([k, t]) => (
            <label key={k}><input type="radio" name="qf-modo" checked={modo === k}
              onChange={() => { setModo(k); setP(k === 'def' ? 'all' : 'mes'); setFE(''); setFV(''); setFF('') }} />{t}</label>
          ))}
        </div>
      </div>
      <div className="bar">
        {[['dia', 'Hoje'], ['sem', 'Semana'], ['mes', 'Mês'], ['all', 'Todo período'], ['per', 'Entre datas']].map(([k, t]) => (
          <button key={k} className={`pill${P === k ? ' on' : ''}`} onClick={() => setP(k)}>{t}</button>
        ))}
        {P === 'per' && (<>
          <input type="date" className="dt" value={PD.de} max={PD.ate || undefined} onChange={e => setPD(x => ({ ...x, de: e.target.value }))} title="De" />
          <span style={{ color: 'var(--mut)', fontSize: 13 }}>até</span>
          <input type="date" className="dt" value={PD.ate} min={PD.de || undefined} onChange={e => setPD(x => ({ ...x, ate: e.target.value }))} title="Até" />
        </>)}
        <select value={FEmp} onChange={e => { setFEmp(e.target.value); setFE(''); setFV('') }}>
          {EMPRESAS.map(([k, n]) => <option key={k} value={k}>Empresa: {n}</option>)}
        </select>
        {FEmp !== 'rt' && (
          <select value={FE} onChange={e => { setFE(e.target.value); setFV('') }}>
            <option value="">Equipe: Todos</option>
            {times.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        )}
        <select value={FV} onChange={e => setFV(e.target.value)}>
          <option value="">Vendedor: Todos</option>
          {vendedores.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
        {!ehDef && <select value={FS} onChange={e => setFS(e.target.value)}>
          <option value="">Status: Todos</option>
          {STATUS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>}
        <select value={FF} onChange={e => setFF(e.target.value)}>
          <option value="">Forma pgto: Todas</option>
          <option value="PREVSEMPRE">PREVSEMPRE</option><option value="MANUAL">MANUAL</option>{ehDef && <option value="A DEFINIR">A DEFINIR</option>}
        </select>
        <input className="busca" value={Q} onChange={e => setQ(e.target.value)} placeholder="Buscar nome, CPF ou telefone" />
      </div>

      {erro && <div className="card" style={{ color: 'var(--not)', marginBottom: 12 }}>{erro}</div>}

      <div className="card">
        <div className="wrap"><table>
          <thead><tr>
            <th>Cliente</th><th>Forma pgto</th><th>Vendedor</th><th>Honorário</th><th title="Comissão do vendedor">Vendedor</th>
            <th>Fabio</th><th>Bruno</th><th>Maithe</th><th>Jéssica</th><th>Karol</th><th>DARF</th><th>Lucro</th>
          </tr></thead>
          <tbody>
            {!dados ? <tr><td colSpan={12} style={{ textAlign: 'center', padding: 30 }}>Carregando…</td></tr>
              : corpo.length ? corpo : <tr><td colSpan={12} style={{ textAlign: 'center', padding: 30 }}>Nenhum registro neste filtro</td></tr>}
          </tbody>
          <tfoot>
            <tr className={ehDef ? undefined : 'b'}>
              <td>TOTAL ({L.length})</td><td></td><td></td><td data-fl="1">{brl(S.fee)}</td>
              {KEYS.map(k => <td key={k} data-fl="1">{brl(S[k])}</td>)}
              <td data-fl="1" style={{ color: 'var(--empt)' }}>{brl(S.emp)}</td>
            </tr>
            {!ehDef && <tr>
              <td>PAGO / RECEBIDO<small>Lucro = sobra em caixa</small></td><td></td><td></td>
              <td data-fl="1" style={{ color: 'var(--okt)' }}>{brl(S.rec)}</td>
              {KEYS.map(k => <td key={k} data-fl="1" style={{ color: 'var(--okt)' }}>{brl(S[k + 'p'])}</td>)}
              <td data-fl="1" style={{ color: 'var(--empt)' }}>{brl(sobra)}</td>
            </tr>}
          </tfoot>
        </table></div>
        {ehDef ? <div className="leg">Deferidos que ainda não têm data de recebimento. Quando a data entra no Acompanhamento, o cliente passa sozinho para o Quadro Financeiro. Valores previstos pelas regras de hoje · só leitura.</div> : <div className="leg">
          <i style={{ background: 'var(--ok)' }} />Pago<i style={{ background: 'var(--no)' }} />Atrasado / não pago<i style={{ background: '#fff', border: '1px solid var(--bd)' }} />A pagar (no prazo)<i style={{ background: 'var(--emp)' }} />
          Lucro (azul, só leitura: ⏳ aguardando cliente · ✔ tudo liquidado)· cliente pago vem do Acompanhamento · Maithe fica verde sozinha quando o cliente paga · clique em qualquer célula para editar · DARF começa vazia: clique para lançar
        </div>}
      </div>

      <div className="kp">
        {ehDef ? KD.map(k => (
          <div key={k[0]} className={`k ${k[2]}`} style={{ '--kc': k[4] }}><b>{k[0]}</b><span data-fl="1">{k[5] === 'n' ? k[1] : brl(k[1])}</span><i>{k[3]}</i></div>
        )) : K.map(k => (
          <div key={k[0]} className={`k ${k[2]}`} style={{ '--kc': k[4] }}>
            <b>{k[0]}</b><span data-fl="1">{brl(k[1])}</span><i>{k[3]}</i>
            {k[5] != null && <div className="br"><div style={{ width: `${k[5]}%` }} /></div>}
          </div>
        ))}
      </div>
      {!ehDef && <div className="pp">
        {KEYS.filter(k => k !== 'darf').map(k => (
          <div key={k} className="pc">
            <div className="t"><b>{LBL[k]}</b><em>{S[k] ? `${pct(S[k + 'p'], S[k])}% pago` : 'sem valor'}</em></div>
            <div className="br"><div style={{ width: `${S[k] ? pct(S[k + 'p'], S[k]) : 0}%` }} /></div>
            <div className="ln"><span>pago</span><b className="g" data-fl="1">{brl(S[k + 'p'])}</b></div>
            <div className="ln" title="Cliente já pagou, falta pagar o colaborador"><span>em aberto</span><b className={S[k + 'a'] ? 'r' : undefined} data-fl="1">{brl(S[k + 'a'])}</b></div>
            <div className="ln" title="Honorário do cliente ainda vai chegar (no prazo)"><span>previsto</span><b data-fl="1" style={{ color: 'var(--empt)' }}>{brl(S[k + 'f'])}</b></div>
            {S[k + 'i'] > 0 && <div className="ln" title="Cliente passou da data e não pagou o honorário"><span>inadimplência</span><b data-fl="1" style={{ color: 'var(--mut)' }}>{brl(S[k + 'i'])}</b></div>}
          </div>
        ))}
      </div>}

      {!ehDef && <GraficoEvolucao linhas={linhas} times={times} hoje={hoje} />}

      {cur && cur.k === 'darf' && cur.r.guias && form.g && (
        <div className="mod" onClick={e => { if (e.target === e.currentTarget) setCur(null) }}>
          <div className="box">
            <h3>DARF · {cur.r.n}</h3>
            <p>Complementação de guia paga pela KR · vem do Protocolo. Mudar o valor aqui atualiza o Protocolo e o Acompanhamento.</p>
            {form.g.map((g, i) => (
              <div key={g.id} style={{ borderTop: i ? '1px solid var(--bd)' : 'none', paddingTop: i ? 8 : 0, marginTop: i ? 8 : 0 }}>
                <label>Guia {form.g.length > 1 ? i + 1 : ''} (Protocolo){!Number(String(g.v).replace(',', '.')) && <span style={{ color: 'var(--mut)', fontWeight: 500 }}> · zerada, não conta</span>}</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select value={g.pago ? 'pago' : 'vai'} disabled={!podeEditar} title="Situação da guia" style={{ flex: '0 0 108px', minWidth: 0 }}
                    onChange={e => setForm(f => ({ ...f, g: f.g.map((y, j) => (j === i ? { ...y, pago: e.target.value === 'pago' } : y)) }))}>
                    <option value="vai">Vai pagar</option><option value="pago">Pago</option>
                  </select>
                  <input type="number" step="0.01" min="0" value={g.v} disabled={!podeEditar} title="Valor (R$)" style={{ flex: '1 1 80px', minWidth: 0 }}
                    onChange={e => setForm(f => ({ ...f, g: f.g.map((y, j) => (j === i ? { ...y, v: e.target.value } : y)) }))} />
                  <input type="date" value={g.d} disabled={!podeEditar} title="Data do pagamento" style={{ flex: '0 0 138px', minWidth: 0 }}
                    onChange={e => setForm(f => ({ ...f, g: f.g.map((y, j) => (j === i ? { ...y, d: e.target.value } : y)) }))} />
                </div>
              </div>
            ))}
            {form.ex && (form.ex.on ? (
              <div style={{ borderTop: '1px solid var(--bd)', paddingTop: 8, marginTop: 8 }}>
                <label>Guia extra · não está no Protocolo (fica só no quadro)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select value={form.ex.pago ? 'pago' : 'vai'} disabled={!podeEditar} style={{ flex: '0 0 108px', minWidth: 0 }} onChange={e => setForm(f => ({ ...f, ex: { ...f.ex, pago: e.target.value === 'pago' } }))}>
                    <option value="vai">Vai pagar</option><option value="pago">Pago</option>
                  </select>
                  <input type="number" step="0.01" min="0" value={form.ex.v} disabled={!podeEditar} placeholder="R$" title="Valor (R$)" style={{ flex: '1 1 80px', minWidth: 0 }}
                    onChange={e => setForm(f => ({ ...f, ex: { ...f.ex, v: e.target.value } }))} />
                  <input type="date" value={form.ex.d} disabled={!podeEditar} title="Data do pagamento" style={{ flex: '0 0 138px', minWidth: 0 }}
                    onChange={e => setForm(f => ({ ...f, ex: { ...f.ex, d: e.target.value } }))} />
                </div>
                {podeEditar && <button className="btn" style={{ marginTop: 6 }} onClick={() => setForm(f => ({ ...f, ex: { ...f.ex, on: false } }))}>Remover guia extra</button>}
              </div>
            ) : podeEditar && (
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setForm(f => ({ ...f, ex: { ...f.ex, on: true } }))}>+ Adicionar guia paga (fora do Protocolo)</button>
            ))}
            <label>Usuário que está alterando</label>
            <select value={form.u} disabled={!podeEditar} onChange={e => setForm(f => ({ ...f, u: e.target.value }))}>
              {admins.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
            <p style={{ margin: '10px 0 0' }}>Valor, data e "pago / vai pagar" das guias voltam para a pendência de complementação no Protocolo.{!podeEditar && <><br /><b>Só visualização.</b></>}</p>
            <div className="ac">
              {podeEditar && darfAberta && <button className="btn p" disabled={salvando} onClick={() => salvarGuias(true)}>{salvando ? 'Salvando…' : 'Salvar como pago'}</button>}
              {podeEditar && <button className={`btn${darfAberta ? '' : ' p'}`} disabled={salvando} onClick={() => salvarGuias(false)}>{darfAberta ? 'Só salvar' : salvando ? 'Salvando…' : 'Salvar'}</button>}
              <button className="btn" onClick={() => setCur(null)}>{podeEditar ? 'Cancelar' : 'Fechar'}</button>
            </div>
          </div>
        </div>
      )}
      {cur && x && !(cur.k === 'darf' && cur.r.guias) && (
        <div className="mod" onClick={e => { if (e.target === e.currentTarget) setCur(null) }}>
          <div className="box">
            <h3>{LBL[cur.k]} · {cur.r.n}</h3>
            <p>{cur.k === 'fee'
              ? `Vendedor: ${cur.r.s} · ${cur.r.tn} · ${cur.r.f} · pgto ${brAno(cur.r.d)}`
              : `Honorário do cliente: ${brl(cur.r.fee)}`}</p>
            <label>Data do pagamento{cur.k === 'fee' ? ' (do Acompanhamento)' : ''}</label>
            <input type="date" value={form.d} disabled={cur.k === 'fee' || !podeEditar} onChange={e => setForm(f => ({ ...f, d: e.target.value }))} />
            <label>Valor (R$)</label>
            <input type="number" step="0.01" min="0" value={form.v} disabled={!podeEditar} onChange={e => setForm(f => ({ ...f, v: e.target.value }))} />
            {cur.k === 'fee' && (
              <p style={{ margin: '6px 0 0' }}>
                {cur.r.origemSistema ? `Valor no Acompanhamento: ${brl(cur.r.feeOrig)}` : `Sem valor no Acompanhamento · padrão ${brl(cur.r.feeOrig)}`} · mudar aqui atualiza o Acompanhamento
              </p>
            )}
            <label>Usuário que está alterando</label>
            <select value={form.u} disabled={!podeEditar} onChange={e => setForm(f => ({ ...f, u: e.target.value }))}>
              {admins.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
            <p style={{ margin: '10px 0 0' }}>
              {cur.k === 'fee' && (x.pg ? `Cliente pagou em ${brAno(x.pg.d)} (Acompanhamento). ` : 'Cliente ainda não pagou (Acompanhamento). ')}
              {x.hist ? `Última alteração: ${x.hist.u} em ${brAno(String(x.hist.em).slice(0, 10))}`
                : cur.k !== 'fee' ? (x.pg ? `Pago em ${brAno(x.pg.d)}${x.pg.u ? ' · ' + x.pg.u : ''}` : 'Ainda não pago.') : ''}
              {!podeEditar && <><br /><b>Só visualização.</b></>}
            </p>
            <div className="ac">
              {podeEditar && (cur.k === 'fee'
                ? <button className="btn p" disabled={salvando} onClick={() => salvar(null)}>{salvando ? 'Salvando…' : 'Salvar valor'}</button>
                : <button className="btn p" disabled={salvando} onClick={() => salvar(true)}>{salvando ? 'Salvando…' : x.pg ? 'Salvar alterações' : 'Salvar como pago'}</button>)}
              {podeEditar && cur.k !== 'fee' && x.pg && <button className="btn d" disabled={salvando} onClick={() => salvar(false)}>Marcar não pago</button>}
              <button className="btn" onClick={() => setCur(null)}>{podeEditar ? 'Cancelar' : 'Fechar'}</button>
            </div>
          </div>
        </div>
      )}
      {avisosNovos.length > 0 && avisosNovos[0].id !== popFechado ? (
        <div className="pop" role="status" aria-label="Honorário atrasado pago">
          <div className="pt"><b>🔔 {avisosNovos.length === 1 ? 'Honorário atrasado pago' : `${avisosNovos.length} honorários atrasados pagos`}</b>
            <button className="x" aria-label="Fechar o aviso" title="Fechar (continua como não visto)" onClick={() => setPopFechado(avisosNovos[0].id)}>×</button></div>
          <div className="pl">
            {avisosNovos.map(n => {
              const campos = String(n.mensagem || '').split(' · ').map(c => { const i = c.indexOf(': '); return i > 0 ? [c.slice(0, i), c.slice(i + 2)] : ['', c] })
              const cpf = (campos.find(c => c[0] === 'CPF') || [])[1]
              return (
                <div key={n.id} className="avc">
                  <b className="avn">{String(n.titulo || '').replace(/^.*?: /, '')}</b>
                  <dl>{campos.map((c, i) => <div key={i} className={/^(Pagou|Deveria|Atraso)/.test(c[0]) ? 'dst' : undefined}><dt>{c[0]}</dt><dd>{c[1]}</dd></div>)}</dl>
                  <div className="avb">
                    <button className="lk" onClick={() => marcarVisto([n.id])}>Marcar como visto</button>
                    {cpf && <button className="lk" onClick={() => verNoQuadro(cpf)}>Ver no quadro</button>}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="pf">
            <button className="lk" onClick={() => setHistAtr('')}>Ver histórico</button>
            {avisosNovos.length > 1 && <button className="lk" onClick={() => marcarVisto(avisosNovos.map(n => n.id))}>Marcar todos como vistos</button>}
          </div>
        </div>
      ) : avisosNovos.length > 0 && (
        <button className="popm" onClick={() => setPopFechado(null)}>🔔 {avisosNovos.length} {avisosNovos.length === 1 ? 'atrasado pago' : 'atrasados pagos'}</button>
      )}

      {histAtr !== null && (
        <div className="mod" onClick={e => { if (e.target === e.currentTarget) setHistAtr(null) }}>
          <div className="box hist" role="dialog" aria-label="Histórico de quem pagou atrasado">
            <h3>Clientes que pagaram o honorário atrasado</h3>
            <p>{pagosAtraso.length} {pagosAtraso.length === 1 ? 'cliente' : 'clientes'} · {brl(pagosAtraso.reduce((a, r) => a + r.fee, 0))} · atraso médio de {pagosAtraso.length ? (pagosAtraso.reduce((a, r) => a + r.atr, 0) / pagosAtraso.length).toFixed(1).replace('.', ',') : 0} dia(s) · KR e RT, do pagamento mais recente para o mais antigo</p>
            <input value={histAtr} onChange={e => setHistAtr(e.target.value)} placeholder="Buscar nome, CPF, telefone, vendedor ou equipe" aria-label="Buscar no histórico" />
            <div className="htb"><table>
              <thead><tr><th>Cliente</th><th>Telefone</th><th>Vendedor</th><th>Forma</th><th>Honorário</th><th>Deveria pagar</th><th>Pagou em</th><th>Atraso</th></tr></thead>
              <tbody>
                {histLista.map(r => (
                  <tr key={r.id} title="Ver no quadro" onClick={() => { setHistAtr(null); verNoQuadro(r.cpf || r.n) }}>
                    <td><b>{r.n}</b><small>{fmtCpf(r.cpf)}</small></td><td>{fmtTel(r.tel)}</td><td>{r.s}<small>{r.tn}</small></td><td>{r.f === 'PREVSEMPRE' ? 'PrevSempre' : 'Manual'}</td>
                    <td>{brl(r.fee)}</td><td>{brAno(r.d)}</td><td>{brAno(r.pg.d)}</td><td><b className="r">{r.atr} {r.atr === 1 ? 'dia' : 'dias'}</b></td>
                  </tr>
                ))}
                {!histLista.length && <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--mut)' }}>Nenhum cliente encontrado</td></tr>}
              </tbody>
            </table></div>
            <div className="ac"><button className="btn" onClick={() => setHistAtr(null)}>Fechar</button></div>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

// ---------- grafico de evolucao (filtros proprios) ----------
const SERIES = [
  { k: 'fee', cor: '#2563eb' }, { k: 'com', cor: '#7c3aed' }, { k: 'fabio', cor: '#0891b2' }, { k: 'bruno', cor: '#ea580c' },
  { k: 'maithe', cor: '#db2777' }, { k: 'jessica', cor: '#0d9488' }, { k: 'karol', cor: '#65a30d' }, { k: 'darf', cor: '#a16207' }, { k: 'emp', cor: '#1e40af' },
]

function GraficoEvolucao({ linhas, times, hoje }) {
  const [grupo, setGrupo] = useState('data')     // data | semana | mes
  const [base, setBase] = useState('previsto')   // previsto | pago | todos (23/12/2026)
  const [eq, setEq] = useState('')
  const [empG, setEmpG] = useState('kr')   // nao chamar de 'emp': ja existe a funcao emp(r)
  const [jan, setJan] = useState('all')          // all | 90 | mes
  const [on, setOn] = useState(() => new Set(['fee', 'com', 'emp']))
  const [hover, setHover] = useState(null)
  const caixa = useRef(null)

  const pontos = useMemo(() => {
    const ini = jan === '90' ? somaDias(hoje, -90) : jan === 'mes' ? hoje.slice(0, 7) + '-01' : ''
    const m = new Map()
    linhas.filter(r => (!empG || empresaDe(r.t) === empG) && (!eq || r.t === eq) && (!ini || r.d >= ini)).forEach(r => {
      const ch = grupo === 'mes' ? r.d.slice(0, 7) : grupo === 'semana' ? segunda(r.d) : r.d
      const zero = () => ({ fee: 0, emp: 0, ...Object.fromEntries(KEYS.map(k => [k, 0])) })
      if (!m.has(ch)) m.set(ch, { ch, previsto: zero(), pago: zero() })
      const { previsto: a, pago: b } = m.get(ch)
      a.fee += r.fee; KEYS.forEach(k => { a[k] += r.it[k].v }); a.emp += emp(r)
      if (r.pg) b.fee += r.fee
      KEYS.forEach(k => { b[k] += pagoV(r.it[k]) })
      b.emp += empR(r)
    })
    return [...m.values()].sort((a, b) => (a.ch < b.ch ? -1 : 1))
  }, [linhas, grupo, empG, eq, jan, hoje])
  // "Todos" = previsto (linha cheia) e pago / recebido (tracejada) de cada valor escolhido
  const bases = base === 'todos' ? ['previsto', 'pago'] : [base]

  const rot = (ch) => (grupo === 'mes' ? `${MESES[Number(ch.slice(5, 7)) - 1]}/${ch.slice(2, 4)}` : grupo === 'semana' ? `sem ${br(ch)}` : br(ch))
  const ativas = SERIES.filter(s => on.has(s.k))
  const W = 900, H = 260, ml = 64, mr = 16, mt = 14, mb = 30
  const max = Math.max(1, ...pontos.flatMap(p => bases.flatMap(b => ativas.map(s => p[b][s.k]))))
  const min = Math.min(0, ...pontos.flatMap(p => bases.flatMap(b => ativas.map(s => p[b][s.k]))))
  const xs = (i) => ml + (pontos.length <= 1 ? (W - ml - mr) / 2 : i * (W - ml - mr) / (pontos.length - 1))
  const ys = (v) => mt + (H - mt - mb) * (1 - (v - min) / (max - min || 1))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => min + (max - min) * f)
  const curto = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(v).toLocaleString('pt-BR'))

  function mover(e) {
    if (!pontos.length) return
    const box = caixa.current.getBoundingClientRect()
    const xv = (e.clientX - box.left) * (W / box.width)
    let i = 0, dmin = Infinity
    pontos.forEach((_, j) => { const d = Math.abs(xs(j) - xv); if (d < dmin) { dmin = d; i = j } })
    setHover({ i, left: (xs(i) / W) * box.width })
  }
  const alterna = (k) => setOn(s => { const n = new Set(s); if (n.has(k)) { if (n.size > 1) n.delete(k) } else n.add(k); return n })

  return (
    <div className="card gr">
      <h2>📈 Evolução dos valores</h2>
      <div className="sub">{base === 'todos' ? 'Valores previstos e pagos / recebidos' : base === 'previsto' ? 'Valores previstos' : 'Valores pagos / recebidos'} por {grupo === 'data' ? 'data de pagamento do cliente' : grupo === 'semana' ? 'semana' : 'mês'} · filtros próprios do gráfico</div>
      <div className="bar" style={{ marginBottom: 8 }}>
        {[['data', 'Por data'], ['semana', 'Por semana'], ['mes', 'Por mês']].map(([k, t]) => <button key={k} className={`pill${grupo === k ? ' on' : ''}`} onClick={() => setGrupo(k)}>{t}</button>)}
        <select value={base} onChange={e => setBase(e.target.value)}>
          <option value="todos">Todos</option><option value="previsto">Previsto</option><option value="pago">Pago / recebido</option>
        </select>
        <select value={jan} onChange={e => setJan(e.target.value)}>
          <option value="all">Todo período</option><option value="90">Últimos 90 dias</option><option value="mes">Mês atual</option>
        </select>
        <select value={empG} onChange={e => { setEmpG(e.target.value); setEq('') }}>
          {EMPRESAS.map(([k, n]) => <option key={k} value={k}>Empresa: {n}</option>)}
        </select>
        {empG !== 'rt' && (
          <select value={eq} onChange={e => setEq(e.target.value)}>
            <option value="">Equipe: Todos</option>
            {times.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        )}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {SERIES.map(s => (
          <button key={s.k} className={`chip${on.has(s.k) ? ' on' : ''}`} onClick={() => alterna(s.k)}>
            <span className="dot" style={{ background: on.has(s.k) ? s.cor : '#d1d5db' }} />{LBL[s.k]}
          </button>
        ))}
        {base === 'todos' && <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center', fontSize: 12, color: 'var(--mut)', marginLeft: 6 }}>
          {[['Previsto', undefined], ['Pago / recebido', '5 4']].map(([t, dash]) => <span key={t} style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><svg width="26" height="6"><line x1="0" x2="26" y1="3" y2="3" stroke="#4b5563" strokeWidth="2" strokeDasharray={dash} /></svg>{t}</span>)}
        </span>}
      </div>
      {!pontos.length ? <div style={{ textAlign: 'center', padding: 30, color: 'var(--mut)' }}>Sem dados neste filtro</div> : (
        <div ref={caixa} style={{ position: 'relative' }} onMouseMove={mover} onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Evolução dos valores">
            {ticks.map((v, i) => (
              <g key={i}>
                <line x1={ml} x2={W - mr} y1={ys(v)} y2={ys(v)} stroke="#eef0f3" />
                <text x={ml - 8} y={ys(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{curto(v)}</text>
              </g>
            ))}
            {pontos.map((p, i) => (pontos.length <= 12 || i % Math.ceil(pontos.length / 12) === 0) && (
              <text key={p.ch} x={xs(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7280">{rot(p.ch)}</text>
            ))}
            {hover && <line x1={xs(hover.i)} x2={xs(hover.i)} y1={mt} y2={H - mb} stroke="#9ca3af" strokeDasharray="3 3" />}
            {bases.flatMap(b => ativas.map(s => { const pg = base === 'todos' && b === 'pago'; return (
              <g key={b + s.k}>
                <polyline fill="none" stroke={s.cor} strokeWidth="2" strokeLinejoin="round" strokeDasharray={pg ? '5 4' : undefined} points={pontos.map((p, i) => `${xs(i)},${ys(p[b][s.k])}`).join(' ')} />
                {pontos.map((p, i) => <circle key={i} cx={xs(i)} cy={ys(p[b][s.k])} r={hover?.i === i ? 4.5 : 3} fill={pg ? '#fff' : s.cor} stroke={pg ? s.cor : '#fff'} strokeWidth="1.5" />)}
              </g>
            ) }))}
          </svg>
          {hover && (
            <div className="tip" style={{ left: Math.min(Math.max(hover.left + 12, 0), (caixa.current?.offsetWidth || 600) - (base === 'todos' ? 320 : 200)), top: 8 }}>
              <b>{rot(pontos[hover.i].ch)}</b>
              {ativas.map(s => <div key={s.k}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 9, background: s.cor, marginRight: 6 }} />{LBL[s.k]}: {bases.map(b => brl(pontos[hover.i][b][s.k])).join(' previsto · ')}{base === 'todos' ? ' pago' : ''}</div>)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
