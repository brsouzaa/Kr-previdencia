// Validacao da venda pela I.A (Maternidade Mae) - KR Previdencia - 20/10/2026
// O vendedor escolhe o perfil, anexa os documentos obrigatorios e responde as perguntas.
// A I.A (edge function `validar-venda-ia`) devolve: aprovado | pendente | reprovado.
// So com "aprovado" a venda pode ir para a fila de digitacao (aguardando_emissao).
//
// Uso (dentro da tela de subir a venda de Maternidade Mae):
//   import ValidacaoVendaIA from '../components/ValidacaoVendaIA';
//   <ValidacaoVendaIA
//      supabase={supabase}
//      cpf={form.cpf}
//      ficha={{ nome: form.nome, data_nascimento_bebe: form.dados_produto?.data_nascimento_bebe, motivo_aprovacao: form.dados_produto?.motivo_aprovacao }}
//      onResultado={(r) => setValidacao(r)}      // r.resultado === 'aprovado' libera o botao de enviar
//   />
// Sem dependencias novas: so React.

import React, { useEffect, useMemo, useRef, useState } from 'react';

const FN_PATH = '/functions/v1/validar-venda-ia';
const BUCKET = 'documentos-clientes';
const MAX_MB = 9;

const C = { navy: '#132A3E', ink: '#1B2430', muted: '#6B7785', line: '#E3DDD1', paper: '#F7F5F0',
  ok: '#1E7B4F', okBg: '#E8F5EE', warn: '#9A6700', warnBg: '#FFF6DD', bad: '#B02A37', badBg: '#FCEBEC' };

export const PERFIS = {
  '12_clt':     { nome: '12 meses — CLT', docs: ['certidao', 'rg', 'ctps|cnis'] },
  '12_contrib': { nome: '12 meses — facultativa ou autônoma (guia)', docs: ['certidao', 'rg', 'cnis'] },
  '24_seguro':  { nome: '24 meses — seguro-desemprego', docs: ['certidao', 'rg', 'ctps|cnis', 'seguro_lista', 'seguro_detalhe'] },
  '24_fgts':    { nome: '24 meses — sem seguro (FGTS / judicial)', docs: ['certidao', 'rg', 'ctps|cnis', 'fgts'] },
  '24_120':     { nome: '24 meses — 120 contribuições', docs: ['certidao', 'rg', 'cnis'] },
};
const DOC = {
  certidao: { t: 'Certidão de nascimento da criança', d: 'Foto ou PDF da certidão inteira.' },
  rg: { t: 'Documento da mãe (RG ou CNH)', d: 'Frente (e verso, se tiver dados).' },
  ctps: { t: 'Carteira de Trabalho Digital', d: 'PDF do app Carteira de Trabalho Digital.' },
  cnis: { t: 'Extrato CNIS completo', d: 'Meu INSS → Extrato Previdenciário (PDF). Tem que mostrar a DATA DE PAGAMENTO das guias.' },
  seguro_lista: { t: 'Seguro-desemprego — lista', d: 'App Carteira de Trabalho → Benefícios → Seguro-Desemprego (tela com os requerimentos).' },
  seguro_detalhe: { t: 'Seguro-desemprego — detalhe', d: 'Abra o requerimento certo e tire print da situação e das parcelas pagas.' },
  fgts: { t: 'Extrato do FGTS', d: 'Extrato do app FGTS mostrando o saque por demissão sem justa causa.' },
};
const ROTULO_ALT = { 'ctps|cnis': { t: 'Carteira de Trabalho Digital OU Extrato CNIS', d: 'Um dos dois. Se tiver o CNIS completo, prefira.' } };

// 03/11 (Bruno): tamanho ao lado do arquivo + trava de arquivo vazio (CNIS da Maryana subiu com 0 KB)
const fmtTam = (b) => (b == null ? '' : b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);
const VAZIO_MSG = (n) => `"${n}" chegou VAZIO (0 KB). Salve o PDF de novo no computador (área de trabalho), confira se abre e anexe outra vez.`;
async function tamanhoNoServidor(url) {
  try { const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }); const n = r.headers.get('content-length'); return n == null ? null : Number(n); }
  catch (_e) { return null; }
}
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
// 05/12/2026 (Bruno): AVISO de arquivo repetido na hora do anexo (so avisa, nao bloqueia nem troca nada).
// Antes so a I.A acusava "mesmo arquivo em 2 campos" depois de validar, e a vendedora validava de novo.
// Impressao digital = SHA-256 do conteudo; sem crypto no navegador, compara nome + tamanho.
async function digitalDoArquivo(f) {
  try {
    if (!window.crypto || !window.crypto.subtle || !f.arrayBuffer) return '';
    const h = await window.crypto.subtle.digest('SHA-256', await f.arrayBuffer());
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (_e) { return ''; }
}
function repetidoEm(arq, x) {
  for (const [k, lista] of Object.entries(arq || {})) {
    for (const y of (lista || [])) {
      if (y.id === x.id || !y.url) continue;
      const igual = (x.hash && y.hash) ? x.hash === y.hash : (x.nome === y.nome && x.tamanho != null && x.tamanho === y.tamanho);
      if (igual) return k;
    }
  }
  return '';
}
const soDig = (s) => String(s || '').replace(/\D/g, '');

// ===== 02/12/2026 (Bruno): RESULTADO EM LINGUAGEM DE VENDEDOR =====
// Antes: "PENDENTE"/"REPROVADO" + textao tecnico -> o vendedor achava que era grave e chamava o supervisor
// ate para erro simples (pergunta sem resposta, arquivo repetido, documento trocado).
// Agora: titulo curto pelo MOTIVO, selo dizendo QUEM resolve, 1 frase do que aconteceu e os passos.
// O texto tecnico fica recolhido em "Ver detalhes" (supervisor/advogada).
// So muda a TELA: o resultado da I.A e a regra de liberar o cadastro continuam os mesmos.
const slotDoCampo = (campo) => {
  const t = String(campo || '').toLowerCase();
  if (t.includes('certid')) return 'certidao';
  if (t.includes('cnis') || t.includes('extrato previd')) return 'cnis';
  if (t.includes('carteira de trabalho') || t.includes('ctps')) return 'ctps';
  if (t.includes('seguro') && t.includes('lista')) return 'seguro_lista';
  if (t.includes('seguro')) return 'seguro_detalhe';
  if (t.includes('fgts')) return 'fgts';
  if (t.includes('rg') || t.includes('cnh') || t.includes('documento da m')) return 'rg';
  return null;
};
const NOME_CURTO = { certidao: 'Certidão', rg: 'RG/CNH', ctps: 'Carteira de Trabalho', cnis: 'CNIS', seguro_lista: 'Seguro (lista)', seguro_detalhe: 'Seguro (detalhe)', fgts: 'FGTS' };
const PEDIR_CLIENTE = {
  certidao: 'a certidão de nascimento do bebê (foto ou PDF da certidão inteira)',
  rg: 'uma foto do seu RG ou CNH, frente e verso',
  ctps: 'o PDF da sua Carteira de Trabalho Digital (pelo app Carteira de Trabalho Digital)',
  cnis: 'o Extrato Previdenciário completo do Meu INSS, em PDF — é o que mostra a data de pagamento de cada contribuição',
  seguro_lista: 'um print da tela do Seguro-Desemprego no app Carteira de Trabalho Digital (Benefícios → Seguro-Desemprego)',
  seguro_detalhe: 'um print do requerimento do Seguro-Desemprego mostrando a situação e as parcelas pagas',
  fgts: 'o extrato do app FGTS mostrando o saque',
};
const docsDaIA = (res) => (Array.isArray(res?.analise?.documentos) ? res.analise.documentos : []).filter(Boolean);
export const docsParaTrocar = (res) => docsDaIA(res)
  .filter((d) => d.confere === false || d.legivel === false)
  .map((d) => ({ ...d, slot: slotDoCampo(d.campo) }));
const limpaCampo = (s) => String(s || '').replace(/\s*\(\d+\)\s*$/, '').replace(/\s*\(Meu INSS[^)]*\)/i, '').trim();
// "O mesmo arquivo foi anexado em "A" e em "B"."
const arquivosRepetidos = (res) => (Array.isArray(res?.motivos) ? res.motivos : [])
  .map((m) => String(m).match(/mesmo arquivo foi anexado em "([^"]+)" e em "([^"]+)"/i))
  .filter(Boolean).map((m) => [limpaCampo(m[1]), limpaCampo(m[2]), slotDoCampo(m[2])]);
const primeiraFrase = (t) => { const s = String(t || '').trim(); const i = s.search(/[.!?](\s|$)/); const f = i > 0 ? s.slice(0, i + 1) : s; return f.length > 170 ? f.slice(0, 167) + '…' : f; };
const fmtDia = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || ''); };

// 03/12/2026 (Bruno): CERTIDAO DE OUTRO FILHO (a cliente mandou a do irmao). A I.A ja dizia isso na observacao,
// mas o cartao so mostrava "Foto ou PDF da certidao inteira" e o vendedor nao entendia o que estava errado.
// Agora o cartao mostra o porque da I.A (vale para qualquer documento) e, na certidao, a data do filho certo.
export const certidaoOutroFilho = (d, dnBebe) => {
  if (!d || d.confere !== false || slotDoCampo(d.campo) !== 'certidao') return null;
  const dn = fmtDia(dnBebe);
  const m = String(d.identificado_como || '').match(/nascid[oa]\s+(?:em\s+)?(\d{2}\/\d{2}\/\d{4})/i);   // so a data de NASCIMENTO (nao a do registro)
  const nasc = m ? m[1] : null;
  const txt = `${d.observacao || ''} ${d.identificado_como || ''}`;
  // a I.A tem que DIZER que e outra crianca E a data de nascimento tem que ser outra (se so a data difere,
  // pode ser a ficha que esta errada — ai vale o "O que esta errado" escrito pela I.A)
  const diz = /(filh[oa]|crian[çc]a)\s+(errad|diferente)|outr[oa]\s+(filh|crian|beb)|\birm[ãa]|n[ãa]o\s+(?:[ée]\s+)?d?[oa]\s+(filh|crian|beb)\S*\s+(dest|da\s+ficha)|filh[oa]\s+desta\s+venda\s+[ée]\s/i.test(txt)
    && !/n[ãa]o\s+[ée]\s+d[oa]\s+(filh[oa]|crian[çc]a)\s+errad/i.test(txt);
  const difere = !!(dn && nasc && nasc !== dn);
  return diz && difere ? { dn, nascAnexado: nasc } : null;
};

export const NIVEL = {
  ok:         { cor: '#15803d', fundo: '#ECFDF3', selo: 'Pode cadastrar' },
  voce:       { cor: '#1d4ed8', fundo: '#EFF4FF', selo: 'Você resolve agora' },
  supervisor: { cor: '#b45309', fundo: '#FFF7E8', selo: 'Chame o supervisor' },
  confira:    { cor: '#b42318', fundo: '#FDF0EF', selo: 'Confira antes de seguir' },
};

// decide o cartao: { tipo, nivel, icone, titulo, aconteceu, lista, passos: [{ t, acao, slot }], trocar: [docs] }
// Os textos fixos usados aqui (resumos) vem da edge validar-venda-ia.
const CONFERE_FILHO = { t: 'Confira se a data de nascimento do filho está certa. Se estava errada, corrija e valide de novo.' };
export function classificarResultado(res, empresa) {
  if (!res) return null;
  const mp = res.analise?.motivo_principal || '';
  const resumo = String(res.resumo || '');
  const motivos = (Array.isArray(res.motivos) ? res.motivos : []).map(String);
  const trocar = docsParaTrocar(res);
  const repetidos = arquivosRepetidos(res);
  const emp = res.empresa_gravidez || res.analise?.empresa_gravidez || (empresa && empresa !== 'a empresa' ? empresa : '');
  if (res.resultado === 'aprovado') return { tipo: 'aprovado', nivel: 'ok', icone: '✅', titulo: 'Aprovado',
    aconteceu: /LIBERADA manualmente/i.test(resumo) ? 'Venda liberada manualmente pela diretoria.' : 'A I.A conferiu os documentos e o direito da cliente.',
    passos: [{ t: 'Pode enviar para a digitação.' }] };
  if (res.resultado === 'erro') return { tipo: 'erro', nivel: 'supervisor', icone: '⚠️', titulo: 'Não deu para validar agora',
    aconteceu: 'O sistema não conseguiu terminar a análise. A venda ainda não está liberada.',
    passos: [{ t: 'Espere 1 minuto e clique em Validar de novo.' }, { t: 'Se acontecer de novo, avise o supervisor.' }] };
  if (res.precisa_pergunta === 'processou_empresa' || res.analise?.precisa_pergunta === 'processou_empresa') return { tipo: 'pergunta', nivel: 'voce', icone: '❓', titulo: 'Falta responder 1 pergunta',
    aconteceu: emp ? <>O emprego em <b>{emp}</b> terminou quando ela estava grávida. A I.A precisa saber se ela processou a empresa.</> : 'Um emprego terminou quando ela estava grávida. A I.A precisa saber se ela processou a empresa.',
    passos: [{ t: 'Pergunte à cliente se ela entrou com ação trabalhista contra a empresa.' }, { t: 'Marque Sim ou Não e clique em Validar de novo.', acao: 'pergunta' }] };
  if (repetidos.length) return { tipo: 'repetido', nivel: 'voce', icone: '📎', titulo: 'Mesmo arquivo em 2 campos',
    aconteceu: 'Você anexou o mesmo arquivo em dois lugares:', lista: repetidos.map(([a, b]) => `"${a}" e "${b}"`),
    passos: [{ t: 'No campo errado, clique em remover e anexe o documento certo.', acao: 'anexos', slot: repetidos[0][2] }, { t: 'Clique em Validar de novo.' }] };
  if (trocar.length && (!mp || mp === 'documento')) return { tipo: 'documento', nivel: 'voce', icone: '📎',
    titulo: trocar.length > 1 ? `Falta trocar ${trocar.length} documentos` : 'Falta trocar 1 documento',
    aconteceu: 'Não é reprovação: um arquivo foi anexado errado, por isso a I.A ainda não conseguiu analisar o direito.', trocar,
    passos: [{ t: 'Troque o arquivo marcado em vermelho e clique em Validar de novo.' }] };
  if (resumo === 'Há problema nos arquivos anexados.') return { tipo: 'arquivo', nivel: 'voce', icone: '📎', titulo: 'Problema em um arquivo',
    aconteceu: 'A I.A não conseguiu abrir um dos arquivos:', lista: motivos.slice(0, 3),
    passos: [{ t: 'Anexe de novo em PDF, JPG ou PNG e clique em Validar de novo.', acao: 'anexos' }] };
  if (/^Faltam itens obrigatórios/.test(resumo)) return { tipo: 'falta', nivel: 'voce', icone: '📝', titulo: 'Falta um item obrigatório',
    aconteceu: 'Para este perfil ainda falta:', lista: motivos.map((m) => m.replace(/^Falta:\s*/, '')).slice(0, 4),
    passos: [{ t: 'Complete o que falta e clique em Validar de novo.', acao: 'anexos' }] };
  if (/^A base real desta cliente é de 24 MESES/.test(resumo)) return { tipo: 'perfil24', nivel: 'voce', icone: '🔄', titulo: 'Troque para o perfil 24 meses',
    aconteceu: 'Pelos documentos, a base desta cliente é de 24 meses, não de 12.',
    passos: [{ t: 'Troque o perfil para 24 meses.' }, { t: 'Anexe uma prova: print do seguro-desemprego (lista + detalhe), extrato do FGTS (saque cód. 01/03) ou CNIS com 120 contribuições.' }, { t: 'Clique em Validar de novo.' }] };
  if (/^Para o perfil 24 meses FGTS a cliente precisa ter consulta no Gerid/.test(resumo)) return { tipo: 'sem_gerid', nivel: 'supervisor', icone: '🗂️', titulo: 'Falta a consulta do Gerid',
    aconteceu: 'O perfil 24 meses FGTS só é validado com a consulta do Gerid da cliente.',
    passos: [{ t: 'Peça ao supervisor para colocar a cliente na fila do Gerid.' }, { t: 'Quando a consulta sair, valide de novo.' }] };
  if (mp === 'guia_atrasada') return { tipo: 'guia', nivel: 'supervisor', icone: '⏰', titulo: 'Guia paga com atraso',
    aconteceu: 'A guia que daria o direito foi paga em atraso e, pela regra da KR, não vale. Só a diretoria pode liberar este caso.',
    passos: [{ t: 'Não prometa valor nem prazo para a cliente ainda.' }, { t: 'Chame o supervisor e mostre esta tela.' }] };
  if (mp === 'fora_da_graca') return { tipo: 'prazo', nivel: 'confira', icone: '📅', titulo: 'Fora do prazo para este filho',
    aconteceu: 'Pelas contribuições que valem, ela não estava coberta pelo INSS na data do parto.',
    passos: [CONFERE_FILHO, { t: 'Se a data estiver certa, ela não tem direito por esta base. Avise o supervisor.' }] };
  if (mp === 'empregada_no_parto') return { tipo: 'empregada', nivel: 'confira', icone: '💼', titulo: 'Estava de carteira assinada no parto',
    aconteceu: 'No dia do parto ela estava empregada. Nesse caso quem paga o salário-maternidade é a empresa, não o INSS.',
    passos: [CONFERE_FILHO, { t: 'Se a data estiver certa, não seguimos com esta venda. Avise o supervisor.' }] };
  if (mp === 'ja_recebeu' || /^A cliente já recebeu salário-maternidade deste parto/.test(resumo)) return { tipo: 'ja_recebeu', nivel: 'confira', icone: '🔁', titulo: 'Já recebeu por este filho',
    aconteceu: 'O INSS já pagou o salário-maternidade deste parto. Não há retroativo a pedir.',
    passos: [CONFERE_FILHO, { t: 'Se a data estiver certa, não seguimos com esta venda. Avise o supervisor.' }] };
  if (/^Perfil 24 meses FGTS não se aplica/.test(resumo)) return { tipo: 'fgts24_nao', nivel: 'confira', icone: '🚫', titulo: 'Perfil 24 meses FGTS não se aplica',
    aconteceu: resumo.replace(/^Perfil 24 meses FGTS não se aplica:\s*/, '').replace(/^./, (x) => x.toUpperCase()),
    passos: [{ t: 'Trocar de perfil não muda o resultado. Avise o supervisor.' }] };
  if (/^ANÁLISE MANUAL/.test(resumo)) return { tipo: 'contradicao', nivel: 'supervisor', icone: '🔎', titulo: 'Precisa de análise',
    aconteceu: 'A I.A ficou em dúvida e não fechou uma decisão segura. Não é falta de documento.',
    passos: [{ t: 'Chame o supervisor e mostre esta tela.' }] };
  if (res.resultado === 'reprovado') return { tipo: 'sem_direito', nivel: 'confira', icone: '⛔', titulo: 'A I.A não encontrou o direito',
    aconteceu: primeiraFrase(resumo) || 'Pelos documentos, a cliente não tem direito por esta base.',
    passos: [CONFERE_FILHO, { t: 'Se estiver certa, avise o supervisor antes de falar com a cliente.' }] };
  return { tipo: 'analise', nivel: 'supervisor', icone: '🔎', titulo: 'Precisa de análise',
    aconteceu: 'A I.A encontrou um ponto técnico no CNIS ou nas regras que precisa de conferência.',
    passos: [{ t: 'Chame o supervisor e mostre esta tela.' }] };
}

export function CartaoResultado({ res, empresa, dnBebe, perfilNome, onIr }) {
  const c = classificarResultado(res, empresa);
  const [copiado, setCopiado] = useState('');
  if (!c) return null;
  const n = NIVEL[c.nivel];
  const docs = docsDaIA(res);
  const alertas = Array.isArray(res?.analise?.alertas_advogada) ? res.analise.alertas_advogada : [];
  const copiar = async (slot, d) => {
    const of = certidaoOutroFilho(d, dnBebe);
    const txt = of
      ? `Oi! Tudo bem? 😊\n\nA certidão que você me mandou não é a do bebê deste pedido${of.nascAnexado ? ` (é de uma criança nascida em ${of.nascAnexado})` : ''}.\n\nPra seguir com o seu pedido, preciso da certidão de nascimento ${of.dn ? `do bebê que nasceu em ${of.dn}` : 'do bebê deste pedido'} — foto ou PDF da certidão inteira.\n\nAssim que chegar, já dou andamento! 💛`
      : `Oi! Tudo bem? 😊\n\nPra seguir com o seu pedido, preciso que você me mande ${PEDIR_CLIENTE[slot] || 'o documento certo'}.\n\nAssim que chegar, já dou andamento! 💛`;
    try { await navigator.clipboard.writeText(txt); setCopiado(slot); setTimeout(() => setCopiado(''), 2500); } catch (_e) { window.prompt('Copie a mensagem:', txt); }
  };
  const btnP = { background: C.navy, color: '#fff', border: 'none', borderRadius: 8, padding: '7px 12px', fontWeight: 700, cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' };
  const btnS = { background: '#fff', color: C.ok, border: `1px solid ${C.ok}`, borderRadius: 8, padding: '7px 12px', fontWeight: 700, cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' };
  return (
    <div style={{ marginTop: 14, background: '#fff', border: `1px solid ${C.line}`, borderLeft: `6px solid ${n.cor}`, borderRadius: 14, padding: 16 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: n.fundo, display: 'grid', placeItems: 'center', fontSize: 22, flex: '0 0 44px' }}>{c.icone}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 18, color: C.ink, lineHeight: 1.2 }}>{c.titulo}</div>
          <span style={{ display: 'inline-block', marginTop: 4, background: n.fundo, color: n.cor, fontWeight: 800, fontSize: 12, borderRadius: 999, padding: '2px 10px' }}>{n.selo}</span>
        </div>
      </div>
      <div style={{ marginTop: 10, fontSize: 14.5, color: C.ink }}>{c.aconteceu}</div>
      {(c.lista || []).length > 0 && <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: 14 }}>{c.lista.map((x, i) => <li key={i}>{x}</li>)}</ul>}

      {docs.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
          {docs.map((d, i) => { const ruim = d.confere === false || d.legivel === false; const s = slotDoCampo(d.campo);
            return <span key={i} style={{ fontSize: 12, fontWeight: 700, borderRadius: 999, padding: '3px 10px', background: ruim ? '#FDF0EF' : '#ECFDF3', color: ruim ? '#b42318' : '#15803d' }}>{ruim ? '✗' : '✓'} {NOME_CURTO[s] || limpaCampo(d.campo)}</span>; })}
        </div>)}

      {(c.trocar || []).map((d, i) => {
        const info = (d.slot && DOC[d.slot]) || { t: limpaCampo(d.campo), d: '' };
        const ilegivel = d.legivel === false && d.confere !== false;
        const of = certidaoOutroFilho(d, dnBebe);
        const porque = String(d.observacao || '').trim();
        const rot = (cor) => ({ color: cor, fontWeight: 800, fontSize: 12.5 });
        const txt = { marginTop: 2, overflowWrap: 'anywhere' };
        return (
          <div key={i} style={{ background: C.paper, borderRadius: 10, padding: 12, marginTop: 10 }}>
            <div style={{ fontWeight: 800 }}>📄 {info.t}</div>
            {/* 03/12/2026 (Bruno): uma informacao por linha, para o vendedor ler sem esforco */}
            <div style={{ display: 'grid', gap: 8, marginTop: 8, fontSize: 13.5, lineHeight: 1.45 }}>
              <div><div style={rot('#b42318')}>Você anexou:</div><div style={txt}>{ilegivel ? 'um arquivo difícil de ler' : (d.identificado_como || 'outro documento')}</div></div>
              {porque && <div><div style={rot('#b45309')}>O que está errado:</div><div style={txt}>{porque}</div></div>}
              <div><div style={rot('#15803d')}>O certo é:</div><div style={txt}>{ilegivel ? 'o mesmo documento, em foto ou PDF nítido e inteiro'
                : of ? <>a certidão {of.dn ? <>do filho nascido em <b>{of.dn}</b> (o da ficha)</> : 'do filho deste pedido'} — foto ou PDF da certidão inteira. Peça essa certidão para a cliente.</>
                : (info.d || info.t)}</div></div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              {d.slot && onIr && <button type="button" style={btnP} onClick={() => onIr('slot', d.slot)}>Trocar este arquivo</button>}
              {d.slot && <button type="button" style={btnS} onClick={() => copiar(d.slot, d)}>{copiado === d.slot ? '✓ Mensagem copiada' : '💬 Copiar mensagem para a cliente'}</button>}
            </div>
          </div>);
      })}

      {c.passos.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: C.muted, marginBottom: 6 }}>O que fazer</div>
          {c.passos.map((p, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: i ? 6 : 0 }}>
              <span style={{ flex: '0 0 22px', height: 22, borderRadius: 999, background: n.fundo, color: n.cor, fontWeight: 900, fontSize: 12, display: 'grid', placeItems: 'center' }}>{i + 1}</span>
              <div style={{ flex: 1, minWidth: 0, paddingTop: 1 }}>{p.t}
                {p.acao && onIr && <button type="button" style={{ ...btnP, marginLeft: 8, padding: '3px 10px', fontSize: 12 }} onClick={() => onIr(p.acao, p.slot)}>{p.acao === 'pergunta' ? 'Responder agora' : 'Ir para os anexos'}</button>}
              </div>
            </div>))}
        </div>)}

      {(dnBebe || perfilNome) && <div style={{ marginTop: 12, fontSize: 12, color: C.muted }}>{dnBebe ? <>Filho analisado: nascido em <b>{fmtDia(dnBebe)}</b></> : null}{dnBebe && perfilNome ? ' · ' : ''}{perfilNome ? <>Perfil: {perfilNome}</> : null}</div>}

      {(res.resumo || (res.motivos || []).length > 0 || alertas.length > 0 || docs.length > 0) && (
        <details style={{ marginTop: 10 }}>
          <summary style={{ cursor: 'pointer', color: C.muted, fontSize: 13 }}>Ver detalhes da I.A (para supervisor e advogada)</summary>
          <div style={{ fontSize: 12.5, color: C.muted, marginTop: 6 }}>
            {res.resumo && <div style={{ marginBottom: 6 }}>{res.resumo}</div>}
            {(res.motivos || []).length > 0 && <ul style={{ margin: '0 0 6px 18px', padding: 0 }}>{res.motivos.map((m, i) => <li key={i}>{m}</li>)}</ul>}
            {alertas.length > 0 && <><b>Para a advogada:</b><ul style={{ margin: '2px 0 6px 18px', padding: 0 }}>{alertas.map((a, i) => <li key={i}>{a}</li>)}</ul></>}
            {docs.length > 0 && <><b>O que a I.A conferiu:</b><ul style={{ margin: '2px 0 0 18px', padding: 0 }}>
              {docs.map((d, i) => <li key={'d' + i}>{d.confere ? '✅' : '❌'} <b>{d.campo}</b>: {d.identificado_como}{d.observacao ? ' — ' + d.observacao : ''}</li>)}
              {(res.analise?.checagens || []).map((k, i) => <li key={'c' + i}>{k.ok ? '✅' : '❌'} {k.item}{k.detalhe ? ' — ' + k.detalhe : ''}</li>)}</ul></>}
          </div>
        </details>)}
      <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>Resultado da I.A: {res.resultado}{res._em ? ` · validado em ${new Date(res._em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</div>
    </div>
  );
}

// 02/12/2026 (Bruno): RASCUNHO. O que a vendedora fez aqui (perfil, anexos, relato, resposta da pergunta e o ultimo
// resultado) vai junto no rascunho do Novo cliente e volta quando ela (ou quem assumir o lead) continuar.
const campoMarcado = (r) => {
  const cl = classificarResultado(r);
  return cl && cl.tipo === 'documento' ? Object.fromEntries(docsParaTrocar(r).filter((d) => d.slot).map((d) => [d.slot, true]))
    : cl && cl.tipo === 'repetido' ? Object.fromEntries(arquivosRepetidos(r).filter((x) => x[2]).map((x) => [x[2], true])) : {};
};
export const snapshotValidacao = ({ perfil, altEscolha, arq, relato, processou, precisaProcessou, res }) => ({
  perfil: perfil || '', altEscolha: altEscolha || 'ctps',
  arq: Object.fromEntries(Object.entries(arq || {})
    .map(([k, l]) => [k, (Array.isArray(l) ? l : []).filter((x) => x && x.url && !x.enviando)
      .map((x) => ({ id: x.id, nome: x.nome, url: x.url, tamanho: x.tamanho ?? null }))])
    .filter(([, l]) => l.length)),
  relato: relato || '', processou: processou || '', precisaProcessou: precisaProcessou || null, res: res || null,
});
// resumo do ultimo resultado para a lista de rascunhos (Meus clientes)
export const resumoValidacao = (r) => {
  const cl = r ? classificarResultado(r) : null;
  return cl ? { resultado: r.resultado, tipo: cl.tipo, nivel: cl.nivel, icone: cl.icone, titulo: cl.titulo, em: r._em || null } : null;
};

// selo do rascunho (Novo cliente e Meus clientes). Aprovacao da I.A vale 7 dias: depois disso pede validar de novo.
export const seloDoRascunho = (v) => {
  if (!v || !v.titulo) return null;
  if (v.resultado === 'aprovado' && v.em && Date.now() - new Date(v.em).getTime() > 7 * 86400000)
    return { icone: '⚠️', titulo: 'Aprovação venceu — valide de novo', nivel: 'voce' };
  return { icone: v.icone || '', titulo: v.titulo, nivel: NIVEL[v.nivel] ? v.nivel : 'supervisor' };
};
export function SeloRascunho({ v }) {
  const s = seloDoRascunho(v);
  if (!s) return null;
  const n = NIVEL[s.nivel];
  return <span style={{ display: 'inline-block', fontSize: 12, fontWeight: 800, borderRadius: 999, padding: '2px 10px', background: n.fundo, color: n.cor }}>{s.icone} {s.titulo}</span>;
}

export default function ValidacaoVendaIA({ supabase, cpf, ficha = {}, clienteId, onResultado, inicial = null, onEstado }) {
  const ini = inicial && typeof inicial === 'object' ? inicial : {};
  const [perfil, setPerfil] = useState(PERFIS[ini.perfil] ? ini.perfil : '');
  const [arq, setArq] = useState(() => (ini.arq && typeof ini.arq === 'object' ? ini.arq : {}));          // { chave: [{nome, url, enviando}] }
  const [altEscolha, setAltEscolha] = useState(ini.altEscolha === 'cnis' ? 'cnis' : 'ctps');
  const [relato, setRelato] = useState(ini.relato || '');
  const [processou, setProcessou] = useState(ini.processou || '');
  const [precisaProcessou, setPrecisaProcessou] = useState(ini.precisaProcessou || null); // nome da empresa quando a I.A pede
  const [rodando, setRodando] = useState(false);
  const [erro, setErro] = useState('');
  const [res, setRes] = useState(ini.res && ini.res.resultado !== 'aprovado' ? ini.res : null);
  const [marcados, setMarcados] = useState(() => (ini.res && ini.res.resultado !== 'aprovado' ? campoMarcado(ini.res) : {}));   // campos que a I.A pediu para trocar (some quando anexa outro arquivo)
  // avisa o Novo cliente a cada mudanca (ele guarda no rascunho)
  useEffect(() => {
    if (onEstado) onEstado(snapshotValidacao({ perfil, altEscolha, arq, relato, processou, precisaProcessou, res }));
    // eslint-disable-next-line
  }, [perfil, altEscolha, arq, relato, processou, precisaProcessou, res]);
  const pasta = useRef(`validacao/${soDig(cpf) || 'sem-cpf'}/${uid()}`);

  const slots = useMemo(() => (PERFIS[perfil]?.docs || []), [perfil]);
  const chaveSlot = (s) => (s === 'ctps|cnis' ? altEscolha : s);

  async function subir(chave, files) {
    setErro('');
    for (const f of Array.from(files || [])) {
      if (f.size > MAX_MB * 1024 * 1024) { setErro(`"${f.name}" passa de ${MAX_MB} MB.`); continue; }
      if (!/pdf|png|jpe?g|webp/i.test(f.type || f.name)) { setErro(`"${f.name}": envie PDF, JPG ou PNG.`); continue; }
      if (!f.size) { setErro(VAZIO_MSG(f.name)); continue; }
      const ext = (f.name.split('.').pop() || 'bin').toLowerCase();
      const caminho = `${pasta.current}/${chave}_${uid()}.${ext}`;
      const tmp = { nome: f.name, url: '', enviando: true, id: uid(), tamanho: f.size, hash: await digitalDoArquivo(f) };
      setArq((a) => ({ ...a, [chave]: [...(a[chave] || []), tmp] }));
      const { error } = await supabase.storage.from(BUCKET).upload(caminho, f, { upsert: false, contentType: f.type || undefined });
      if (error) {
        setErro(`Falha ao enviar "${f.name}": ${error.message}`);
        setArq((a) => ({ ...a, [chave]: (a[chave] || []).filter((x) => x.id !== tmp.id) }));
        continue;
      }
      const url = supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
      // confere o que REALMENTE ficou no servidor: se chegou vazio, nao aceita o anexo
      const noServidor = await tamanhoNoServidor(url);
      if (noServidor === 0) {
        setErro(VAZIO_MSG(f.name));
        setArq((a) => ({ ...a, [chave]: (a[chave] || []).filter((x) => x.id !== tmp.id) }));
        continue;
      }
      setArq((a) => ({ ...a, [chave]: (a[chave] || []).map((x) => (x.id === tmp.id ? { ...x, url, enviando: false, tamanho: noServidor ?? x.tamanho } : x)) }));
      setMarcados((m) => { if (!m[chave]) return m; const n2 = { ...m }; delete n2[chave]; return n2; });
    }
    setRes(null);
  }
  const remover = (chave, id) => { setArq((a) => ({ ...a, [chave]: (a[chave] || []).filter((x) => x.id !== id) })); setRes(null); };

  const faltando = slots.filter((s) => !(arq[chaveSlot(s)] || []).some((x) => x.url));
  const podeValidar = perfil && soDig(cpf).length === 11 && !faltando.length && relato.trim() && !rodando
    && !(precisaProcessou && !processou) && !Object.values(arq).flat().some((x) => x.enviando);

  async function validar() {
    if (!podeValidar) return;
    setRodando(true); setErro(''); setRes(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s?.session?.access_token;
      if (!token) throw new Error('Sua sessão expirou. Entre de novo no CRM.');
      const base = supabase.supabaseUrl || supabase.rest?.url?.replace(/\/rest\/v1\/?$/, '') || process.env.REACT_APP_SUPABASE_URL;
      const documentos = {};
      for (const s of slots) { const k = chaveSlot(s); documentos[k] = (arq[k] || []).filter((x) => x.url).map((x) => x.url); }
      const r = await fetch(base + FN_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, apikey: supabase.supabaseKey || process.env.REACT_APP_SUPABASE_ANON_KEY || '' },
        body: JSON.stringify({ perfil, cpf: soDig(cpf), cliente_id: clienteId || null, ficha, documentos,
          respostas: { relato: relato.trim(), processou_empresa: processou || null } }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.erro) throw new Error(j.erro || `erro ${r.status}`);
      if (j.precisa_pergunta === 'processou_empresa') setPrecisaProcessou(j.empresa_gravidez || 'a empresa');
      j._em = Date.now();   // hora da validacao (aparece quando o rascunho volta)
      setRes(j);
      setMarcados(campoMarcado(j));
      onResultado && onResultado(j);
    } catch (e) { setErro(String(e.message || e)); }
    finally { setRodando(false); }
  }


  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 16, background: '#fff', color: C.ink, fontSize: 14 }}>
      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>Validação da venda (I.A)</div>
      <div style={{ color: C.muted, fontSize: 13, marginBottom: 12 }}>Obrigatório. A venda só vai para a digitação se a I.A aprovar.</div>

      <label style={{ fontWeight: 700 }}>1. Perfil da cliente</label>
      <select value={perfil} onChange={(e) => { setPerfil(e.target.value); setRes(null); }}
        style={{ display: 'block', width: '100%', margin: '6px 0 14px', padding: 8, borderRadius: 8, border: `1px solid ${C.line}` }}>
        <option value="">Escolha…</option>
        {Object.entries(PERFIS).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}
      </select>

      {perfil && <>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>2. Documentos obrigatórios</div>
        {slots.map((s) => {
          const k = chaveSlot(s); const info = ROTULO_ALT[s] || DOC[s]; const lista = arq[k] || [];
          return (
            <div key={s} id={'iaslot-' + k} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); subir(k, e.dataTransfer.files); }}
              style={{ border: `1.5px ${marcados[k] ? 'solid' : 'dashed'} ${marcados[k] ? C.bad : lista.some((x) => x.url) ? C.ok : C.line}`, borderRadius: 10, padding: 10, marginBottom: 8, background: marcados[k] ? C.badBg : C.paper }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div><b>{info.t}</b>{marcados[k] && <span style={{ marginLeft: 8, color: C.bad, fontWeight: 800, fontSize: 12 }}>⚠️ troque este arquivo</span>}<div style={{ color: C.muted, fontSize: 12 }}>{info.d}</div>
                  {/* 03/12/2026 (Bruno): evita anexar a certidao de outro filho */}
                  {s === 'certidao' && ficha?.data_nascimento_bebe && <div style={{ color: C.warn, fontSize: 12, fontWeight: 700, marginTop: 2 }}>Só a certidão do filho nascido em {fmtDia(ficha.data_nascimento_bebe)}. Confira a data antes de anexar.</div>}</div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {s === 'ctps|cnis' && (
                    <select value={altEscolha} onChange={(e) => setAltEscolha(e.target.value)} style={{ padding: 4, borderRadius: 6 }}>
                      <option value="ctps">Carteira Digital</option><option value="cnis">CNIS</option>
                    </select>)}
                  <label style={{ cursor: 'pointer', background: C.navy, color: '#fff', padding: '6px 10px', borderRadius: 8, fontSize: 13 }}>
                    Anexar<input type="file" multiple accept=".pdf,image/*" style={{ display: 'none' }} onChange={(e) => { subir(k, e.target.files); e.target.value = ''; }} />
                  </label>
                </div>
              </div>
              {lista.map((x) => (
                <div key={x.id} style={{ fontSize: 12, marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span>{x.enviando ? '⏳' : '📎'} {x.nome}</span>
                  {x.tamanho != null && <span style={{ color: x.tamanho ? C.muted : C.bad, fontWeight: x.tamanho ? 400 : 700 }}>{x.tamanho ? fmtTam(x.tamanho) : 'VAZIO (0 KB)'}</span>}
                  {!x.enviando && <a href={x.url} target="_blank" rel="noreferrer">ver</a>}
                  <button onClick={() => remover(k, x.id)} style={{ border: 'none', background: 'none', color: C.bad, cursor: 'pointer' }}>remover</button>
                  {!x.enviando && (() => { const r = repetidoEm(arq, x); return r ? (
                    <span style={{ color: C.warn, background: C.warnBg, fontWeight: 700, borderRadius: 6, padding: '0 6px' }}>
                      ⚠️ Mesmo arquivo de "{(DOC[r] && DOC[r].t) || r}"{r === k ? ' (anexado 2 vezes aqui)' : ''}. Confira se é o documento certo.
                    </span>) : null; })()}
                </div>))}
              {!lista.length && <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Arraste o arquivo aqui ou clique em Anexar.</div>}
            </div>);
        })}

        <div style={{ fontWeight: 700, margin: '14px 0 6px' }}>3. Perguntas obrigatórias</div>
        <label style={{ fontSize: 13 }}>A cliente relatou algo que possa interferir? (escreva "não" se nada)</label>
        <textarea value={relato} onChange={(e) => { setRelato(e.target.value); setRes(null); }} rows={2}
          style={{ display: 'block', width: '100%', margin: '6px 0 10px', padding: 8, borderRadius: 8, border: `1px solid ${C.line}`, boxSizing: 'border-box' }} />

        {precisaProcessou && (
          <div id="ia-pergunta" style={{ background: C.warnBg, border: `1px solid ${C.warn}`, borderRadius: 10, padding: 10, marginBottom: 10 }}>
            <b>Você perguntou se ela processou a empresa?</b>
            <div style={{ fontSize: 13, margin: '4px 0 8px' }}>O emprego em <b>{precisaProcessou}</b> terminou quando ela estava grávida. Pergunte se ela entrou com ação trabalhista contra a empresa.</div>
            {['nao', 'sim'].map((v) => (
              <label key={v} style={{ marginRight: 16 }}>
                <input type="radio" name="processou" checked={processou === v} onChange={() => { setProcessou(v); setRes(null); }} /> {v === 'sim' ? 'Sim, processou' : 'Não processou'}
              </label>))}
          </div>)}

        {faltando.length > 0 && <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>Falta anexar: {faltando.map((s) => (ROTULO_ALT[s] || DOC[s]).t).join(', ')}</div>}
        <button onClick={validar} disabled={!podeValidar}
          style={{ width: '100%', padding: 12, borderRadius: 10, border: 'none', fontWeight: 800, fontSize: 15, cursor: podeValidar ? 'pointer' : 'not-allowed',
            background: podeValidar ? C.navy : '#C9CFD6', color: '#fff' }}>
          {rodando ? 'Analisando documentos… (até 1 minuto)' : 'Validar com a I.A'}
        </button>
      </>}

      {erro && <div style={{ color: C.bad, marginTop: 10, fontSize: 13 }}>{erro}</div>}

      {res && (
        <CartaoResultado res={res} empresa={precisaProcessou} dnBebe={ficha?.data_nascimento_bebe} perfilNome={PERFIS[perfil]?.nome}
          onIr={(acao, slot) => {
            if (slot === 'ctps' || slot === 'cnis') { if (slots.includes('ctps|cnis')) setAltEscolha(slot); }
            setTimeout(() => {   // espera a tela trocar CTPS/CNIS antes de rolar
              const el = document.getElementById(acao === 'pergunta' ? 'ia-pergunta' : slot ? 'iaslot-' + slot : (slots[0] ? 'iaslot-' + chaveSlot(slots[0]) : ''));
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 60);
          }} />)}
    </div>
  );
}
