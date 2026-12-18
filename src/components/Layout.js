import { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabase'
import NotificacoesBell from './NotificacoesBell'
import CampanhaFimAno from './CampanhaFimAno'   // 14/12/2026: campanha de fim de ano (icone fixo + tela)
import { carregarFonte, fundoMesh, fonte } from '../lib/tema'

// ===== VISUAL ESCURO PREMIUM (v2) =====
// Sidebar escura com glow, menu em grupos, fonte Inter, conteúdo claro com mesh.
// TODAS as regras de acesso/injeção por ID foram preservadas na íntegra.

// Agentes BF (Joana, Pamela, Juliana/Ju, Nadia): itens no menu por ID, sem perder os roles atuais
const IDS_AGENTES_BF = [
  '758a33f7-e5a2-4ef7-943a-dfe0ac72a387', // Joana
  '64ced61d-fdae-4399-97c9-900c59120fff', // Pamela
  '7ad37a1d-e5be-438c-9afd-982646d507d4', // Juliana (Ju Ferreira)
  'a3e94f8b-7e64-479b-9d72-1414afb83d1c', // Nadia Cajado
  '2c71c435-f5c2-49cf-984b-3629438045d2', // Hellen (helenlima451)
]

// Agente Retroativo (Duda): item Revisao IA Retroativo no menu por ID
const IDS_AGENTES_RETROATIVO = [
  '9fbda3fe-22aa-4179-b1a7-005e99660c8d', // Supervisora Duda
]

// Supervisores de board (Egle): itens Revisao IA (BF + Retroativo) no menu por ID
const IDS_SUPERVISOR_BOARD = [
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela
]

// 19/10 (Bruno) — SO RETROATIVO. MESMA lista do App.js (IDS_SO_RETROATIVO): se as
// duas nao baterem, o item aparece no menu e a pagina nega (bug de 02/09).
// Quem esta aqui tem o menu SUBSTITUIDO pelo pacote do vendedor do retroativo.
// O porque de cada nome esta no App.js, junto da lista — inclusive quem ficou de
// fora de proposito (Maryana, Agatha, Duda, Sthefany e o time de 24).
// RT CRÉDITOS (Ronaldo) NAO entra aqui: e parceiro externo e este pacote tem o
// Painel de vendas. Ele entra em IDS_VENDAS_RETROATIVO, mais abaixo.
// 16/11/2026 (Bruno): vendedoras da RT so com a tela do Retroativo (busca por telefone).
// Nao recebem lead da mesa. MESMA lista do App.js (IDS_RT_BUSCA).
const IDS_RT_BUSCA = [
  // 17/11/2026 (Bruno): Kayllaine saiu daqui — agora tem o acesso do Ronaldo (IDS_VENDAS_RETROATIVO)
  'c22ed96c-b2e2-4e1b-b3ad-6d71f83e2882', // Thamires (RT)
  '68fda177-b412-4014-b72b-646afbd65b07', // Tamires (RT)
  '3c2d5397-4956-49af-97e4-56f865b8a2ce', // Brenda (RT)
  '9ea8edb6-2398-444f-aa28-1b1caece671c', // Kisse (RT)
]
const IDS_SO_RETROATIVO = [
  'a1d7dbfb-bc0d-46a3-b523-bfdc15aac0c9', // Leticia
  'bb85a0f3-2d79-499e-8b19-6219bd0cef56', // Gislaine
  '4a1db9e1-0b10-48bc-85d6-23b728b9fd4f', // Luciane
  '4bf01e58-2d1e-417a-878b-786094f1ad01', // Fernanda (femalves) — 19/10
  '84461a51-1aff-4c54-839b-e10a12f5ae5b', // Leandro Souza — 27/10
  'be51e2b0-121e-4de0-95e0-b6ad43226470', // Ruan — 02/12/2026
]
// A ordem aqui e a ordem do dia dela: a mesa primeiro, o numero dela depois,
// e por fim o que ela usa quando a cliente fecha.
// 'fila_digitacao' NAO entra: e a tela da supervisao, com 718 notificacoes de
// admin/supervisor dentro. Quem digita cliente usa 'novo_cliente'.
const NAV_SO_RETROATIVO = [
  { key: 'revisao_ia_retroativo', label: '🤱 Minha mesa' },
  { key: 'painel_vendas', label: '💵 Painel de vendas' },
  { key: 'novo_cliente', label: '➕ Novo cliente' },
  { key: 'meus_clientes', label: '📋 Meus clientes' },
  { key: 'meu_desempenho', label: '🏆 Meu desempenho' },
  { key: 'devolucoes', label: '⚠️ Meus devolvidos' },
]

// Revisao IA Gestante por ID: entra SO nessa revisao, sem o pacote das quatro
// que o time da Maryana recebe (IDS_TIME_MARYANA)
const IDS_REVISAO_GESTANTE = [
  '6cc8ec02-4aac-4fc7-98f4-d2060f5a6732', // Leandro — 03/09
  '8ddd99bd-9b8c-4205-a108-f7fefa88295f', // Brenda Ribeiro — 09/09: vendedora do gestante, responde ao Jose
]

// Fila de entregas: item por ID, sem mexer no menu do papel (coordenador_b2c
// nao tem essa tela por padrao)
const IDS_FILA_ENTREGAS = [
  '0a5958b9-d43b-4bac-a01d-af60247dd721', // Agatha Barreto — 02/09
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 02/10: mesmo pacote de telas da Agatha
]

// Clientes (consulta geral de clientes e documentos): item por ID
const IDS_ACESSO_CLIENTES = [
  '906f9a57-bd4a-4b0e-9973-0968ef4f1e15', // Bruno Souza
  'ac29daff-3ade-47e0-9f23-23df0ac10480', // Fábio — 16/11/2026 (Bruno): aba Clientes
  '7190e7cc-01e2-4f05-95a3-b6e119d9537f', // Guilherme Haru (dev) — 17/11/2026 (Bruno): aba Clientes
  '0a5958b9-d43b-4bac-a01d-af60247dd721', // Agatha Barreto
  // 14/11/2026 (Bruno): Maryana Kodos saiu — agora e so vendedora
  'ca0d5035-7275-43f6-b4f2-3c3b4569facb', // Bianca — 02/09
  '6cc8ec02-4aac-4fc7-98f4-d2060f5a6732', // Leandro Enrico — 04/09: supervisiona o gestante
  'bfbbea6d-bd7b-4f31-b896-74d92f0594f8', // Rita (ritarh) — 08/09
  'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // José Carlos Galvão — 09/09: supervisiona o gestante e segue vendendo
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 02/10: mesmo pacote de telas da Agatha
  '7dcd2bef-c0c5-41ac-b104-ff8eed300ca5', // RT CRÉDITOS — Ronaldo — 18/11/2026 (Bruno): so os clientes da RT (RLS ronaldo_rt_le_clientes)
]

// Supervisao Producao por ID (mesma lista do App.js — se as duas nao baterem,
// o item aparece no menu e a pagina nega, que foi o bug do painel de vendas em 02/09)
const IDS_SUPERVISAO_PRODUCAO = [
  '6cc8ec02-4aac-4fc7-98f4-d2060f5a6732', // Leandro Enrico — 04/09
  'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // José Carlos Galvão — 09/09: supervisiona o gestante e segue vendendo
]

// Supervisao de SETOR por ID (09/09): quem supervisiona um setor sem largar a
// venda. Uma lista para as quatro telas, em vez de quatro listas de um nome so —
// as excecoes por ID ja passam de meia duzia neste arquivo.
// Jose Carlos Galvao entrou aqui em 09/09: virou supervisor do gestante mas
// CONTINUA vendendo, entao o papel dele segue vendedor_operador. Trocar para
// supervisor_producao tiraria dele "Meus clientes" e "Meu desempenho", que sao
// justamente as telas de quem vende.
const IDS_SUPERVISAO_SETOR = [
  'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // José Carlos Galvão — 09/09: supervisiona o gestante e segue vendendo
]

// Pos-venda por ID (10/09) — mesma lista do App.js (se as duas nao baterem, o item
// aparece no menu e a pagina nega, bug de 02/09). Quem analisa pos-venda sem ter o papel pos_venda.
// Jose Carlos Galvao entrou aqui pra fazer as analises junto com a Luciane; dentro
// dessas duas telas ele so ve e so age nas gravidas (Maternidade e Gestante ate 5
// meses) — o recorte esta em PosVenda.js / PosVendaHistorico.js e vale SO la.
const IDS_POS_VENDA = [
  'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // José Carlos Galvão — 10/09
  // 14/09 (Bruno): time do pós-venda de Maternidade Mãe (o retroativo).
  // MESMA lista do App.js — se as duas não baterem, o item aparece no menu e a
  // página nega (bug de 02/09).
  '1eaeb4ad-75c0-44a7-ab3f-ad13be47309b', // Mariana Marques
  '8922cbe6-854c-4f40-8db5-76197620eef8', // Larissa Lara
  '88929e81-7223-4754-a17b-1cd08f46195d', // Sthefany Mendes
]
const TELAS_POS_VENDA = ['pos_venda', 'pos_venda_historico']

// Revisao IA (fila dos cadastros que a IA fez e precisam de conferencia humana):
// item no menu por ID, sem mexer nas telas do papel. Mesma lista do App.js — se as
// duas nao baterem, o item aparece no menu e a pagina nega (bug de 02/09).
const IDS_REVISAO_IA = [
  '8ddd99bd-9b8c-4205-a108-f7fefa88295f', // Brenda Ribeiro — 10/09
]

// Revisao Crefaz (09/09): mesma lista do App.js — se as duas nao baterem, o item
// aparece no menu e a pagina nega (bug de 02/09).
const IDS_REVISAO_CREFAZ = [
  '9fbda3fe-22aa-4179-b1a7-005e99660c8d', // Duda — opera a fila
  '906f9a57-bd4a-4b0e-9973-0968ef4f1e15', // Bruno Souza
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — acompanha
]

// Simulacao de Emprestimo por ID: quem usa a tela sem ter (ou sem ter mais) o
// papel simulador_emprestimo. MESMA lista do App.js — se as duas nao baterem,
// o item aparece no menu e a pagina nega (bug de 02/09).
// 02/10 (Bruno): Egle entrou aqui porque o papel dela virou coordenador_b2c para
// igualar as telas da Agatha. O acesso a esta tela vinha do papel antigo —
// sem este ID ela PERDE a Simulacao de Emprestimo.
const IDS_SIMULACAO_EMPRESTIMO = [
  'a3e94f8b-7e64-479b-9d72-1414afb83d1c', // Nadia Cajado — vendedora B2C que tambem vende emprestimo
  '7ad37a1d-e5be-438c-9afd-982646d507d4', // Ju Ferreira — vendedora B2C que tambem vende emprestimo
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 02/10: era simulador_emprestimo, virou coordenador_b2c
]

// Digitacao por ID (02/10, Bruno) — MESMA lista do App.js (se as duas nao baterem,
// o item aparece no menu e a pagina nega, bug de 02/09). Joana e Pamela fecham
// venda no Revisao IA Retroativo e precisam digitar a cliente, mas o papel delas
// (simulador_emprestimo) nao da essas telas. "Supervisora" no nome e so apelido.
// As outras tres do time de 24 ja sao vendedor_operador e ja tinham o menu.
const IDS_DIGITACAO_RETROATIVO = [
  '758a33f7-e5a2-4ef7-943a-dfe0ac72a387', // Supervisora Joana
  '64ced61d-fdae-4399-97c9-900c59120fff', // Supervisora Pamela
  '88929e81-7223-4754-a17b-1cd08f46195d', // Sthefany Mendes — 16/11/2026 (Bruno): digita propostas e pega link de contrato
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 30/11/2026 (Bruno): recebe os leads do time dela e digita a venda
]
const TELAS_DIGITACAO_RETROATIVO = ['novo_cliente', 'meus_clientes', 'meu_desempenho', 'devolucoes']

const TELAS_SUPERVISAO_SETOR = ['fila_digitacao', 'revisao_ia', 'ranking', 'contratos']

const NAV_PRODUTOR = [
  { key: 'contratos', label: '📄 Gerar contratos' },
]
const NAV_SUPERVISOR_PRODUCAO = [
  { key: 'novo_cliente', label: '➕ Novo cliente (Mãe)' },
  { key: 'fila_digitacao', label: '📥 Fila de digitação' },
  { key: 'devolucoes', label: '⚠️ Devoluções' },
  { key: 'ranking', label: '🏆 Ranking vendedoras' },
  { key: 'supervisor_producao', label: '📊 Supervisão' },
  { key: 'contratos', label: '📄 Gerar contratos (manual)' },
]
// 02/12/2026 (Bruno): Gustavo (investidor) ve so numeros — saiu a Supervisao Producao (tinha CPF, RG e endereco)
const NAV_SUPERVISOR_VIEW = [
  { key: 'dash_retro', label: '📊 Dashboard Retroativo' },
]
// 14/11/2026 (Bruno): analista perde Dashboard, Painel Financeiro e Metas & Saude (financeiro so admin e Fabio)
const NAV_ANALISTA = [
  { key: 'advogados', label: '⚖️ Advogados' },
  { key: 'devolucoes', label: '⚠️ Devoluções' },
  { key: 'fila', label: '📦 Fila de entregas' },
  { key: 'ranking', label: '🏆 Ranking vendedoras' },
  { key: 'supervisor_producao', label: '📊 Supervisão produção' },
]
const NAV_VENDEDOR = [
  { key: 'dashboard', label: '📊 Dashboard' },
  { key: 'advogados', label: 'Advogados' },
  { key: 'funil', label: 'Funil' },
  { key: 'compras', label: 'Histórico' },
  { key: 'fila', label: '📦 Fila de entregas' },
  { key: 'devolucoes', label: '⚠️ Devoluções' },
  { key: 'resgate_vendedor', label: '🛟 Resgate' },
]
const NAV_VENDEDOR_OPERADOR = [
  { key: 'meus_clientes', label: '📋 Meus clientes' },
  { key: 'novo_cliente', label: '➕ Novo cliente' },
  { key: 'devolucoes', label: '⚠️ Meus devolvidos' },
  { key: 'meu_desempenho', label: '🏆 Meu desempenho' },
]
const NAV_POS_VENDA = [
  { key: 'pos_venda', label: '📞 Fila de pós-venda' },
  { key: 'pos_venda_historico', label: '📚 Histórico' },
]
const NAV_SIMULADOR_EMPRESTIMO = [
  { key: 'simulacao_emprestimo', label: '💰 Simulação Empréstimo' },
]
const NAV_AGENTE_BF = [
  { key: 'revisao_ia_bf', label: '🩷 Revisão IA Bolsa Família' },
  { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' },
]
const NAV_ADVOGADA = [
  { key: 'mesa_advogada', label: '⚖️ Mesa da Advogada' },
]
const NAV_RESGATE = [
  { key: 'resgate', label: '🛟 Ala de resgate' },
]
const NAV_FINANCEIRO = [
  { key: 'dash_retro', label: '📊 Dashboard Retroativo' }, // 14/11/2026 (Bruno)
  { key: 'despesas', label: '📋 Despesas & Custos' },
]
const NAV_RH = [
  { key: 'financeiro', label: '💸 Financeiro (despesas)' },
]
const NAV_ANALISTA_IA = [
  { key: 'supervisor_producao', label: '👁️ Supervisão Produção' },
  { key: 'revisao_ia', label: '🤖 Revisão IA' },
  { key: 'performance_ia', label: '📈 Performance IA' },
]
const NAV_COORDENADOR_B2C = [
  { key: 'painel_coordenador', label: '🎛️ Painel da coordenadora' },
  { key: 'meus_clientes', label: '📋 Clientes do setor' },
  { key: 'supervisor_producao', label: '📊 Supervisão produção' },
  { key: 'fila_digitacao', label: '📥 Fila de digitação' },
  { key: 'ranking', label: '🏆 Ranking vendedoras' },
  { key: 'pos_venda', label: '📞 Pós-venda' },
  { key: 'pos_venda_historico', label: '📚 Histórico pós-venda' },
  { key: 'devolucoes', label: '⚠️ Devoluções' },
  // Bloco IA só aparece se setor_responsavel = captacao (filtrado abaixo no map do nav)
  { key: 'revisao_ia', label: '🤖 Revisão IA', soCaptacao: true },
  { key: 'performance_ia', label: '📈 Performance IA', soCaptacao: true },
]
// 14/11/2026 (Bruno): Dashboard, Painel Financeiro e Metas & Saude eram do modelo antigo (lote para advogado)
// e sairam do menu (as telas continuam no codigo). Entrou o Dashboard do Mae Retroativo.
const NAV_ADMIN = [
  { key: 'dash_retro', label: '📊 Dashboard Retroativo' },
  { key: 'novo_cliente', label: '➕ Novo cliente (digitar)' },
  { key: 'despesas', label: '📋 Despesas & Custos' },
  { key: 'quadro_financeiro', label: '💰 Quadro Financeiro' },   // 16/12/2026 (Bruno)
  { key: 'advogados', label: 'Advogados' },
  { key: 'funil', label: 'Funil' },
  { key: 'compras', label: 'Histórico' },
  { key: 'reposicoes', label: '🔄 Reposições' },
  { key: 'painel_vendas', label: '💵 Painel de vendas' },
  { key: 'validacao_advogado', label: '⚖️ O advogado aceitou?' },
  { key: 'revisao_ia_bf', label: '🩷 Revisão IA Bolsa Família' },
  { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' },
  { key: 'revisao_ia_gestante', label: '🤰 Revisão IA Gestante' },
  { key: 'revisao_ia_clt', label: '💼 Revisão IA CLT' },
  { key: 'mesa_advogada', label: '⚖️ Mesa da Advogada' },
  { key: 'confere_cnis', label: '🔬 Confere CNIS' },
  { key: 'central_retorno', label: '📣 Central de Retorno' },
  { key: 'painel_digitador', label: '🖨️ Painel Digitador BF' },
  { key: 'protocolo', label: '📑 Protocolo INSS' },
  { key: 'posdef', label: '📋 Acompanhamento de clientes' },
  { key: 'inadimplencia', label: '📉 Inadimplência' },
  { key: 'fila', label: '📦 Fila de entregas' },
  { key: 'fila_digitacao', label: '📥 Fila de digitação' },
  { key: 'devolucoes', label: '⚠️ Devoluções' },
  { key: 'ranking', label: '🏆 Ranking vendedoras' },
  { key: 'contratos', label: '📄 Gerar contratos (manual)' },
  { key: 'supervisor_producao', label: '📊 Supervisão Produção' },
  { key: 'pos_venda', label: '📞 Pós-venda' },
  { key: 'pos_venda_historico', label: '📚 Histórico pós-venda' },
  { key: 'revisao_ia', label: '🤖 Revisão IA' },
  { key: 'performance_ia', label: '📈 Performance IA' },
]

// ===== agrupamento visual do menu (só organização — não muda acesso) =====
const GRUPO_DE = {
  dashboard: 'Gestão', dash_retro: 'Gestão', painel_financeiro: 'Gestão', metas_financeiras: 'Gestão',
  despesas: 'Gestão', quadro_financeiro: 'Gestão', recebimentos: 'Gestão', financeiro: 'Gestão', metas: 'Gestão',
  bi: 'Gestão', equipe: 'Gestão', advogados: 'Gestão', funil: 'Gestão',
  compras: 'Gestão', reposicoes: 'Gestão', meulink: 'Gestão',
  painel_vendas: 'Gestão', validacao_advogado: 'Gestão',
  revisao_ia_bf: 'Operação IA', revisao_ia_retroativo: 'Operação IA', revisao_ia_gestante: 'Operação IA',
  revisao_ia_clt: 'Operação IA', confere_cnis: 'Operação IA', central_retorno: 'Operação IA',
  revisao_crefaz: 'Operação IA',
  mesa_advogada: 'Operação IA', protocolo: 'Operação IA', posdef: 'Operação IA', inadimplencia: 'Operação IA', vend_acomp: 'Operação IA', prevsempre_maithe: 'Operação IA',
  painel_digitador: 'Operação IA', revisao_ia: 'Operação IA',
  performance_ia: 'Operação IA', distribuicao_gabriela: 'Operação IA',
  simulacao_emprestimo: 'Operação IA',
}
const ORDEM_GRUPOS = ['Gestão', 'Operação IA', 'Produção']
const grupoDe = (key) => GRUPO_DE[key] || 'Produção'

const t = {
  sidebar: {
    width: 236, flexShrink: 0, display: 'flex', flexDirection: 'column',
    background: '#1e2430',
    backgroundImage: 'radial-gradient(500px 220px at 50% -60px, rgba(96,165,250,.14), transparent 70%)',
    borderRight: '1px solid rgba(15,23,42,0.08)',
    boxShadow: '4px 0 28px rgba(0,0,0,0.35)',
    padding: '18px 12px 14px', height: '100vh', position: 'sticky', top: 0, overflowY: 'auto',
  },
  logoIco: {
    width: 32, height: 32, borderRadius: 10, display: 'grid', placeItems: 'center',
    background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: '#fff',
    fontWeight: 800, fontSize: 14, flexShrink: 0,
    boxShadow: '0 0 0 1px rgba(255,255,255,.08), 0 4px 14px rgba(59,130,246,.45)',
  },
  grupo: {
    fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.4px',
    color: '#7c8aa3', padding: '14px 10px 6px',
  },
  item: (ativo) => ({
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    width: '100%', padding: '9px 11px', borderRadius: 11, border: 'none',
    textAlign: 'left', cursor: 'pointer', marginBottom: 2,
    fontSize: 13, fontWeight: ativo ? 600 : 500, fontFamily: 'inherit',
    color: ativo ? '#ffffff' : '#a3adbd',
    background: ativo ? 'linear-gradient(90deg, rgba(96,165,250,.22), rgba(96,165,250,.05))' : 'transparent',
    boxShadow: ativo ? 'inset 0 0 0 1px rgba(96,165,250,.28)' : 'none',
    transition: 'background .15s, color .15s',
  }),
  badgeVerde: {
    background: 'rgba(52,211,153,.18)', color: '#34d399',
    fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999,
    boxShadow: 'inset 0 0 0 1px rgba(52,211,153,.35)', minWidth: 18, textAlign: 'center',
  },
  userBox: {
    marginTop: 'auto', padding: '11px 10px', borderRadius: 12,
    background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)',
    boxShadow: 'none',
  },
  avatar: {
    width: 32, height: 32, borderRadius: 999, display: 'grid', placeItems: 'center',
    background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: '#fff',
    fontWeight: 700, fontSize: 12, flexShrink: 0,
  },
}

function iniciais(nome) {
  const p = (nome || '?').trim().split(/\s+/)
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '?'
}

export default function Layout({ children, page, setPage }) {
  const { profile, signOut } = useAuth()
  const isMobile = useIsMobile()
  const [menuOpen, setMenuOpen] = useState(false)
  const [novosLotes, setNovosLotes] = useState(0)

  useEffect(() => { carregarFonte() }, [])

  const navBase = profile?.role === 'admin' ? NAV_ADMIN
    : profile?.role === 'produtor' ? NAV_PRODUTOR
    : profile?.role === 'supervisor_producao' ? NAV_SUPERVISOR_PRODUCAO
    : profile?.role === 'supervisor_visualizacao' ? NAV_SUPERVISOR_VIEW
    : profile?.role === 'analista' ? NAV_ANALISTA
    : profile?.role === 'analista_ia' ? NAV_ANALISTA_IA
    : profile?.role === 'coordenador_b2c' ? NAV_COORDENADOR_B2C
    : profile?.role === 'vendedor_operador' ? NAV_VENDEDOR_OPERADOR
    : profile?.role === 'resgate' ? NAV_RESGATE
    : profile?.role === 'financeiro' ? NAV_FINANCEIRO
    : profile?.role === 'rh' ? NAV_RH
    : profile?.role === 'pos_venda' ? NAV_POS_VENDA
    : profile?.role === 'simulador_emprestimo' ? NAV_SIMULADOR_EMPRESTIMO
    : profile?.role === 'agente_bf' ? NAV_AGENTE_BF
    : profile?.role === 'advogada' ? NAV_ADVOGADA
    : NAV_VENDEDOR

  // Coordenadora de autônomos não vê itens marcados como soCaptacao
  let nav = (profile?.role === 'coordenador_b2c' && profile?.setor_responsavel !== 'captacao')
    ? navBase.filter(n => !n.soCaptacao)
    : navBase

  // Setor resgate: garante o item da ala no menu (independente do role base)
  if (profile?.setor === 'resgate' && !nav.some(n => n.key === 'resgate')) {
    nav = [{ key: 'resgate', label: '🛟 Ala de resgate' }, ...nav]
  }

  // Karol (resgate) tambem valida os Maternidade Mae no pos-venda
  if (profile?.id === '1c9e99ee-02c4-4500-9dd5-9706f95d0ee9' && !nav.some(n => n.key === 'pos_venda')) {
    nav = [...nav, { key: 'pos_venda', label: '📞 Pós-venda (Mãe)' }]
  }
  // 28/10 (Bruno): o item 'Acompanhamento Mãe' da Karol saiu — substituido pelo setor de Protocolo.
  // Karol: acesso ao Confere CNIS (conferir CNIS das clientes Maternidade Mae)
  if (profile?.id === '1c9e99ee-02c4-4500-9dd5-9706f95d0ee9' && !nav.some(n => n.key === 'confere_cnis')) {
    nav = [...nav, { key: 'confere_cnis', label: '🔬 Confere CNIS' }]
  }
  // 28/10 (Bruno) — SETOR DE PROTOCOLO: quem tem profiles.protocolo_papel (Jessica,
  // Sthefany) ganha o item no TOPO do menu. Mesma regra do App.js (paginaPermitida).
  // O 'Acompanhamento Mãe' da Sthefany saiu: ela acompanha os protocolos por aqui.
  if (profile?.protocolo_papel && !nav.some(n => n.key === 'protocolo')) {
    nav = [{ key: 'protocolo', label: '📑 Protocolo INSS' }, ...nav]
  }
  // Simulacao de Emprestimo por ID (Nadia, Ju, Egle): o papel delas nao tem essa tela
  if (IDS_SIMULACAO_EMPRESTIMO.includes(profile?.id) && !nav.some(n => n.key === 'simulacao_emprestimo')) {
    nav = [...nav, { key: 'simulacao_emprestimo', label: '💰 Simulação Empréstimo' }]
  }
  // Digitacao por ID (Joana, Pamela): cadastrar cliente e acompanhar a propria producao
  if (IDS_DIGITACAO_RETROATIVO.includes(profile?.id)) {
    const rot = {
      meus_clientes: '📋 Meus clientes', novo_cliente: '➕ Novo cliente',
      devolucoes: '⚠️ Meus devolvidos', meu_desempenho: '🏆 Meu desempenho',
    }
    TELAS_DIGITACAO_RETROATIVO.forEach(k => {
      if (!nav.some(n => n.key === k)) nav = [...nav, { key: k, label: rot[k] }]
    })
  }
  // Agentes BF (Joana, Pamela, Juliana/Ju, Nadia): itens Revisao IA (Bolsa Familia + Retroativo) por ID
  if (IDS_AGENTES_BF.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_bf')) {
    nav = [...nav, { key: 'revisao_ia_bf', label: '🩷 Revisão IA Bolsa Família' }]
  }
  if (IDS_AGENTES_BF.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_retroativo')) {
    nav = [...nav, { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' }]
  }
  // Duda (retroativo): item Revisao IA Retroativo por ID
  if (IDS_AGENTES_RETROATIVO.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_retroativo')) {
    nav = [...nav, { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' }]
  }
  // Egle (supervisora de board): itens Revisao IA (Bolsa Familia + Retroativo) por ID
  if (IDS_SUPERVISOR_BOARD.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_bf')) {
    nav = [...nav, { key: 'revisao_ia_bf', label: '🩷 Revisão IA Bolsa Família' }]
  }
  if (IDS_SUPERVISOR_BOARD.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_retroativo')) {
    nav = [...nav, { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' }]
  }
  if (IDS_SUPERVISOR_BOARD.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_clt')) {
    nav = [...nav, { key: 'revisao_ia_clt', label: '💼 Revisão IA CLT' }]
  }
  if (IDS_SUPERVISOR_BOARD.includes(profile?.id) && !nav.some(n => n.key === 'fila_digitacao')) {
    nav = [...nav, { key: 'fila_digitacao', label: '📥 Fila de digitação' }]
  }
  // Time Maryana Kodos: itens Revisao IA no menu por ID (mantendo o menu do role)
  const IDS_TIME_MARYANA = [
    // 30/10 (Bruno): Maryana Kodos saiu desta lista (perdeu Revisao IA Gestante/BF/CLT)
    '78e022dd-b499-4e7d-85ce-65922ddbf9cf', // Eduarda (B2C)
    'a1d7dbfb-bc0d-46a3-b523-bfdc15aac0c9', // Leticia
    'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // Jose Carlos Galvao (o comentario dizia 'Daniele' — errado, corrigido 03/09)
    'bb85a0f3-2d79-499e-8b19-6219bd0cef56', // Gislaine
  ]
  if (IDS_TIME_MARYANA.includes(profile?.id)) {
    if (!nav.some(n => n.key === 'revisao_ia_gestante')) nav = [...nav, { key: 'revisao_ia_gestante', label: '🤰 Revisão IA Gestante' }]
    if (!nav.some(n => n.key === 'revisao_ia_bf')) nav = [...nav, { key: 'revisao_ia_bf', label: '🩷 Revisão IA Bolsa Família' }]
    if (!nav.some(n => n.key === 'revisao_ia_retroativo')) nav = [...nav, { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' }]
    if (!nav.some(n => n.key === 'revisao_ia_clt')) nav = [...nav, { key: 'revisao_ia_clt', label: '💼 Revisão IA CLT' }]
  }

  // Operações LICENCIADAS (Ronaldo/Leandro): menu EXCLUSIVO — só as revisões, nada do sistema KR
  const IDS_OPERACAO_LICENCIADA = [
    '72fa4914-e8de-4c0c-a954-b05241e9d1bd', // Thamires (sup. Ronaldo)
    '8bff997b-e43f-4b65-bafc-b4e7e704b14b', // Brenda Bettini (Ronaldo) — NAO e a Brenda Ribeiro do gestante
    '3a9c1779-2008-4aaa-9cfb-e64336b9207a', // Tamy
    'ed181784-484b-4ad9-9e8c-4f35b1279940', // Kisse
    '7085f131-b2db-4b96-a4db-2a1e2a5bf6f6', // Kayllaine
    'cf6444f5-7e03-4cc7-9442-9b0cb963695a', // Isabelle (sup. Leandro)
    '5d8cf47f-47e8-4d15-a4b8-48308d4b0840', // Rafaelle
    '977a4664-eb04-4a51-84ab-b61449720dc2', // Sara
  ]
  if (IDS_OPERACAO_LICENCIADA.includes(profile?.id)) {
    nav = [
      { key: 'revisao_ia_bf', label: '🩷 Revisão IA Bolsa Família' },
      { key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' },
      { key: 'revisao_ia_clt', label: '💼 Revisão IA CLT' },
    ]
  }

  // Confere CNIS (auditoria temporaria): Egle + Duda por ID
  if ((IDS_SUPERVISOR_BOARD.includes(profile?.id) || IDS_AGENTES_RETROATIVO.includes(profile?.id)) && !nav.some(n => n.key === 'confere_cnis')) {
    nav = [...nav, { key: 'confere_cnis', label: '🔬 Confere CNIS' }]
  }

  // Painel de vendas: quem vende ve o proprio numero; quem atende advogado valida o aceite.
  if (['vendedor','supervisor_producao'].includes(profile?.role) && !nav.some(n => n.key === 'validacao_advogado')) {
    nav = [{ key: 'validacao_advogado', label: '⚖️ O advogado aceitou?' },
           { key: 'painel_vendas', label: '💵 Painel de vendas' }, ...nav]
  }
  // 02/09: 'simulador_emprestimo' e 'analista' entraram na lista. A Duda (11.828
  // leads na carteira) e a Sthefany atendem cliente e podem fechar venda, mas o
  // papel delas nao dava acesso ao painel — elas abriam o sistema e o item nem
  // aparecia no menu. Decisao do Bruno: incluir, porque em algum momento elas
  // tambem vao querer anotar uma venda.
  if (['vendedor_operador','coordenador_b2c','simulador_emprestimo','analista']
        .includes(profile?.role) && !nav.some(n => n.key === 'painel_vendas')) {
    nav = [{ key: 'painel_vendas', label: '💵 Painel de vendas' }, ...nav]
  }

  // Planejamento pessoal do Bruno: primeiro item do menu, so pra ele (por ID).
  if (profile?.id === '906f9a57-bd4a-4b0e-9973-0968ef4f1e15' && !nav.some(n => n.key === 'meu_planejamento')) {
    nav = [{ key: 'meu_planejamento', label: '🎯 Meu planejamento' }, ...nav]
  }

  // Vendedoras do Retroativo (Maryana, Sthefany, Eduarda): board do Retroativo no menu,
  // sem tirar nada do que elas ja tinham. La elas so enxergam pre-aprovado real pra frente.
  const IDS_VENDAS_RETROATIVO = [
    'a1d7dbfb-bc0d-46a3-b523-bfdc15aac0c9', // Leticia — entrou no setor 27/08
    'bb85a0f3-2d79-499e-8b19-6219bd0cef56', // Gislaine — entrou no setor 27/08
    'be98f268-314f-4114-acc3-7bb9ce7635fd', // Maryana Kodos
    '88929e81-7223-4754-a17b-1cd08f46195d', // Sthefany Mendes
    '9fbda3fe-22aa-4179-b1a7-005e99660c8d', // Duda — a que ja atuava no setor
    '0a5958b9-d43b-4bac-a01d-af60247dd721', // Agatha Barreto — entrou no setor 27/08
    '4a1db9e1-0b10-48bc-85d6-23b728b9fd4f', // Luciane — 15/09: sai do pos-venda e vira vendedora do retroativo
    '4bf01e58-2d1e-417a-878b-786094f1ad01', // Fernanda (femalves) — 19/10: time de 12 da KR
    '84461a51-1aff-4c54-839b-e10a12f5ae5b', // Leandro Souza (leandrosouza) — 27/10: time de 12 da KR
    'be51e2b0-121e-4de0-95e0-b6ad43226470', // Ruan — 02/12/2026: vendedor da KR (time da Karol)
    // 19/10 — RT CRÉDITOS (Ronaldo Arcari): o acesso dele foi criado no banco em
    // 17/10 e o menu ficou de fora, entao ele recebeu 2 leads em 19/10 sem ter
    // como abrir a tela. MESMA lista do App.js.
    '7dcd2bef-c0c5-41ac-b104-ff8eed300ca5', // RT CRÉDITOS — Ronaldo Arcari
    '71a5b26a-28c3-421a-bc25-d9dee6e577a2', // Dani (RT) — 16/11/2026: mesmo acesso do Ronaldo (RT CREDITOS)
    '1d62560e-49f8-41b1-90ef-7c045d92034e', // Kayllaine (RT) — 17/11/2026: mesmo acesso do Ronaldo (RT CREDITOS)
    '7190e7cc-01e2-4f05-95a3-b6e119d9537f', // Guilherme Haru (dev) — 17/11/2026 (Bruno): tela do Retroativo (ve como admin)
  ]
  if (IDS_VENDAS_RETROATIVO.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_retroativo')) {
    nav = [{ key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' }, ...nav]
  }

  // Clientes (consulta geral de clientes e documentos): item por ID (Bruno, Agatha, Maryana, Egle)
  if (IDS_ACESSO_CLIENTES.includes(profile?.id) && !nav.some(n => n.key === 'clientes')) {
    nav = [...nav, { key: 'clientes', label: '📋 Clientes' }]
  }

  // Supervisao Producao por ID: o papel do Leandro (vendedor_operador) nao tem essa tela
  if (IDS_SUPERVISAO_PRODUCAO.includes(profile?.id) && !nav.some(n => n.key === 'supervisor_producao')) {
    nav = [...nav, { key: 'supervisor_producao', label: '📊 Supervisão Produção' }]
  }

  // Supervisao de setor por ID: as quatro telas de quem supervisiona sem largar a venda
  if (IDS_SUPERVISAO_SETOR.includes(profile?.id)) {
    const rotulos = {
      fila_digitacao: '📥 Fila de digitação', revisao_ia: '🤖 Revisão IA',
      ranking: '🏆 Ranking vendedoras', contratos: '📄 Gerar contratos (manual)',
    }
    TELAS_SUPERVISAO_SETOR.forEach(k => {
      if (!nav.some(n => n.key === k)) nav = [...nav, { key: k, label: rotulos[k] }]
    })
  }

  // Pos-venda por ID: as duas telas nao fazem parte do papel vendedor_operador
  if (IDS_POS_VENDA.includes(profile?.id)) {
    const rotulos = { pos_venda: '📞 Fila de pós-venda', pos_venda_historico: '📚 Histórico pós-venda' }
    TELAS_POS_VENDA.forEach(k => {
      if (!nav.some(n => n.key === k)) nav = [...nav, { key: k, label: rotulos[k] }]
    })
  }

  // Revisao IA por ID: a fila da IA nao faz parte do papel vendedor_operador
  if (IDS_REVISAO_IA.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia')) {
    nav = [...nav, { key: 'revisao_ia', label: '🤖 Revisão IA' }]
  }

  // Revisao Crefaz por ID: a tela nao pertence a papel nenhum (a Duda e simulador_emprestimo)
  if (IDS_REVISAO_CREFAZ.includes(profile?.id) && !nav.some(n => n.key === 'revisao_crefaz')) {
    nav = [...nav, { key: 'revisao_crefaz', label: '💡 Revisão Crefaz' }]
  }

  // Fila de entregas por ID: a coordenadora nao tem essa tela no menu do papel dela
  if (IDS_FILA_ENTREGAS.includes(profile?.id) && !nav.some(n => n.key === 'fila')) {
    nav = [...nav, { key: 'fila', label: '📦 Fila de entregas' }]
  }

  // Revisao IA Gestante por ID: uma revisao so, sem o pacote das quatro
  if (IDS_REVISAO_GESTANTE.includes(profile?.id) && !nav.some(n => n.key === 'revisao_ia_gestante')) {
    nav = [...nav, { key: 'revisao_ia_gestante', label: '🤰 Revisão IA Gestante' }]
  }

  // 19/10 (Bruno) — SO RETROATIVO: menu SUBSTITUIDO pelo pacote do vendedor.
  // Fica no FIM de proposito, depois de TODAS as injecoes por ID acima — e um
  // corte, e qualquer linha que rode depois dele voltaria a empilhar item no menu.
  // Leticia e Gislaine estao em IDS_TIME_MARYANA e em IDS_VENDAS_RETROATIVO: se
  // este bloco subisse, elas continuariam com BF, Gestante e CLT no menu.
  // 30/10 (Bruno) — Maryana Kodos deixa de ver: Revisao IA Gestante, Bolsa Familia e CLT, Gerar contratos (manual),
  // Ranking de vendedoras e "O advogado aceitou?". MESMA lista do App.js (paginaPermitida).
  if (profile?.id === 'be98f268-314f-4114-acc3-7bb9ce7635fd') {
    const TELAS_TIRADAS_MARYANA = ['revisao_ia_gestante', 'revisao_ia_bf', 'revisao_ia_clt', 'contratos', 'ranking', 'validacao_advogado']
    nav = nav.filter(n => !TELAS_TIRADAS_MARYANA.includes(n.key))
  }
  if (IDS_SO_RETROATIVO.includes(profile?.id)) {
    nav = NAV_SO_RETROATIVO
  }
  // 29/10 (Bruno) — ACOMPANHAMENTO DE CLIENTES (posdef): quem tem profiles.posdef_papel ganha o item
  // (responsavel, ver_tudo ou vendedora — a vendedora so le o pos das vendas dela).
  // Fica DEPOIS do corte do SO RETROATIVO de proposito: o Leandro Souza esta nesse
  // corte e acompanha as proprias vendas. Mesma regra do App.js (paginaPermitida).
  if (profile?.posdef_papel && !nav.some(n => n.key === 'posdef')) {
    nav = [...nav, { key: 'posdef', label: '📋 Acompanhamento de clientes' }]
  }
  // 16/12/2026 (Bruno) — Rita (RH): Acompanhamento de clientes SO o Funil, so visualizacao. Mesma lista do App.js (IDS_POSDEF_SO_FUNIL).
  // Nao ganha Inadimplencia nem Painel do vendedor (ela nao tem posdef_papel).
  if (['bfbbea6d-bd7b-4f31-b896-74d92f0594f8'].includes(profile?.id) && !nav.some(n => n.key === 'posdef')) {
    nav = [...nav, { key: 'posdef', label: '📋 Acompanhamento de clientes' }]
  }
  // 25/11/2026 (Bruno) — PAINEL DE INADIMPLENCIA: mesma turma do Acompanhamento + admin. Mesma regra do App.js.
  if ((profile?.posdef_papel || profile?.role === 'admin') && !nav.some(n => n.key === 'inadimplencia')) {
    const i = nav.findIndex(n => n.key === 'posdef')
    const item = { key: 'inadimplencia', label: '📉 Inadimplência' }
    nav = i >= 0 ? [...nav.slice(0, i + 1), item, ...nav.slice(i + 1)] : [...nav, item]
  }
  // 26/11/2026 (Bruno) — PAINEL DE LEADS (tabulacao obrigatoria): admin + Haru. Mesma lista do App.js (IDS_PAINEL_LEADS).
  if ((profile?.role === 'admin' || ['7190e7cc-01e2-4f05-95a3-b6e119d9537f'].includes(profile?.id)) && !nav.some(n => n.key === 'painel_leads')) {
    const i = nav.findIndex(n => n.key === 'revisao_ia_retroativo')
    const item = { key: 'painel_leads', label: '📨 Painel de leads' }
    nav = i >= 0 ? [...nav.slice(0, i + 1), item, ...nav.slice(i + 1)] : [...nav, item]
  }
  // 16/12/2026 (Bruno) — PAINEL FINANCEIRO (quadro_financeiro) para o Haru (so visualiza). Mesma lista do App.js (IDS_QUADRO_FIN_VER).
  if (['7190e7cc-01e2-4f05-95a3-b6e119d9537f'].includes(profile?.id) && !nav.some(n => n.key === 'quadro_financeiro')) {
    nav = [...nav, { key: 'quadro_financeiro', label: '💰 Quadro Financeiro' }]
  }
  // 04/12/2026 (Bruno) — MESA DA ADVOGADA para o Haru (quadro de consultas no Gerid). Mesma lista do App.js (IDS_MESA_ADVOGADA_EXTRA).
  if (['7190e7cc-01e2-4f05-95a3-b6e119d9537f'].includes(profile?.id) && !nav.some(n => n.key === 'mesa_advogada')) {
    nav = [...nav, { key: 'mesa_advogada', label: '⚖️ Mesa da Advogada' }]
  }
  // 09/11 (Bruno) — PAINEL DO VENDEDOR (relacionamento): tarefas de contato + acompanhamento das vendas. Mesma regra do App.js.
  if ((profile?.posdef_papel || profile?.role === 'admin') && !nav.some(n => n.key === 'vend_acomp')) {
    nav = [...nav, { key: 'vend_acomp', label: '🤝 Minhas clientes (contato)' }]
  }
  // 04/11 (Bruno) — ABA PREVSEMPRE: Maithe + admin. Mesma lista do App.js (IDS_PREVSEMPRE).
  if ((profile?.role === 'admin' || ['f53681cf-1467-41a9-b679-211ca4225865'].includes(profile?.id)) && !nav.some(n => n.key === 'prevsempre_maithe')) {
    nav = [...nav, { key: 'prevsempre_maithe', label: '🏦 PrevSempre' }]
  }
  // 16/11/2026 (Bruno): RT so de busca — menu EXCLUSIVO, fica por ultimo pra vencer tudo acima
  if (IDS_RT_BUSCA.includes(profile?.id)) {
    nav = [{ key: 'revisao_ia_retroativo', label: '🤱 Revisão IA Retroativo' }]
  }
  // 01/12/2026 (Bruno) — PAINEL DE VENDAS (comissoes): vendedora e supervisor do Acompanhamento (posdef_papel
  // vendedora/responsavel). Fica DEPOIS do menu exclusivo do RT de busca para Egle e Joana ganharem o item sem
  // perder a Revisao IA. So acrescenta. Mesma regra do App.js (paginaPermitida). Karol fica fora (Bruno, 01/12).
  if (['vendedora', 'responsavel'].includes(profile?.posdef_papel) && profile?.id !== '1c9e99ee-02c4-4500-9dd5-9706f95d0ee9'
      && !nav.some(n => n.key === 'painel_vendas')) {
    nav = [...nav, { key: 'painel_vendas', label: '💵 Painel de vendas' }]
  }

  // Conta novos lotes liberados (badge no menu) — só pra vendedor de advogado e admin
  useEffect(() => {
    if (profile?.role !== 'vendedor' && profile?.role !== 'admin') return
    let q = supabase.from('lotes').select('id', { count: 'exact', head: true }).eq('notificacao_pendente', true)
    if (profile?.role === 'vendedor') q = q.eq('vendedor_id', profile.id)
    q.then(({ count }) => setNovosLotes(count || 0))
    const i = setInterval(() => {
      let qq = supabase.from('lotes').select('id', { count: 'exact', head: true }).eq('notificacao_pendente', true)
      if (profile?.role === 'vendedor') qq = qq.eq('vendedor_id', profile.id)
      qq.then(({ count }) => setNovosLotes(count || 0))
    }, 60000)
    return () => clearInterval(i)
  }, [profile, page])

  const rotulo = profile?.role === 'admin' ? 'Administrador'
    : profile?.role === 'supervisor_producao' ? 'Supervisor de Produção'
    : profile?.role === 'supervisor_visualizacao' ? 'Supervisor (Visualização)'
    : profile?.role === 'analista' ? 'Analista'
    : profile?.role === 'analista_ia' ? 'Analista IA'
    : profile?.role === 'coordenador_b2c' ? `Coordenadora ${profile?.setor_responsavel === 'autonomos' ? 'Autônomos' : 'Captação'}`
    : profile?.role === 'pos_venda' ? 'Pós-Venda / Qualidade'
    : profile?.role === 'produtor' ? 'Produtor'
    : profile?.role === 'financeiro' ? 'Financeiro / Pagador'
    : profile?.role === 'rh' ? 'RH'
    : profile?.role === 'vendedor_operador' ? 'Vendedor Operador'
    : profile?.role === 'agente_bf' ? 'Agente Bolsa Família'
    : profile?.role === 'advogada' ? 'Advogada'
    : 'Vendedor'

  // organiza em grupos (mantendo a ordem interna original de cada grupo)
  const mostrarGrupos = nav.length > 6
  const grupos = mostrarGrupos
    ? ORDEM_GRUPOS.map(g => ({ nome: g, itens: nav.filter(n => grupoDe(n.key) === g) })).filter(g => g.itens.length > 0)
    : [{ nome: null, itens: nav }]

  const itemMenu = (n) => {
    const ativo = page === n.key
    const isLotesEntregues = n.key === 'lotes_entregues'
    const showBadge = isLotesEntregues && novosLotes > 0 && page !== 'lotes_entregues'
    return (
      <button
        key={n.key}
        onClick={() => { setPage(n.key); setMenuOpen(false) }}
        style={t.item(ativo)}
        onMouseEnter={e => { if (!ativo) { e.currentTarget.style.background = 'rgba(255,255,255,.05)'; e.currentTarget.style.color = '#e2e8f0' } }}
        onMouseLeave={e => { if (!ativo) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#a3adbd' } }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.label}</span>
        {showBadge && <span style={t.badgeVerde}>{novosLotes}</span>}
      </button>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: fonte.familia, ...fundoMesh }}>
      {isMobile && menuOpen && (
        <div onClick={() => setMenuOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(3,7,18,0.55)', zIndex: 299, backdropFilter: 'blur(2px)' }} />
      )}

      {(!isMobile || menuOpen) && (
        <div style={{
          ...t.sidebar,
          ...(isMobile ? { position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 300, boxShadow: '8px 0 40px rgba(0,0,0,0.5)' } : {}),
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 8px 16px' }}>
            <div style={t.logoIco}>KR</div>
            <div>
              <div style={{ color: '#f1f5fb', fontWeight: 700, fontSize: 14.5, letterSpacing: '.1px' }}>KR Previdência</div>
              <div style={{ color: '#7c8aa3', fontSize: 10, fontWeight: 600, letterSpacing: '1.6px', textTransform: 'uppercase' }}>CRM Operacional</div>
            </div>
          </div>

          {grupos.map(g => (
            <div key={g.nome || 'menu'}>
              {g.nome && <div style={t.grupo}>{g.nome}</div>}
              {g.itens.map(itemMenu)}
            </div>
          ))}

          <div style={t.userBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={t.avatar}>{iniciais(profile?.nome)}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ color: '#e2e8f0', fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile?.nome}</div>
                <div style={{ color: '#7c8aa3', fontSize: 10.5 }}>{rotulo}</div>
              </div>
              <NotificacoesBell onNavigate={(p) => setPage(p)} />
            </div>
            <button onClick={signOut} style={{ marginTop: 8, width: '100%', padding: '6px 0', borderRadius: 8, border: '1px solid rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)', color: '#f87171', fontSize: 11.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              Sair
            </button>
          </div>
        </div>
      )}

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {isMobile && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 56, background: '#1e2430', borderBottom: '1px solid rgba(148,163,184,0.10)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 1rem', zIndex: 100 }}>
            <button onClick={() => setMenuOpen(!menuOpen)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 22, color: '#e6edf7', padding: '4px 8px', lineHeight: 1, position: 'relative' }}>
              ☰
              {novosLotes > 0 && (
                <span style={{ position: 'absolute', top: 0, right: 0, background: '#34d399', color: '#052e1c', fontSize: 9, fontWeight: 700, padding: '1px 4px', borderRadius: 6 }}>
                  {novosLotes}
                </span>
              )}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ ...t.logoIco, width: 26, height: 26, fontSize: 11, borderRadius: 8 }}>KR</div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: '#f1f5fb' }}>KR Previdência</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <NotificacoesBell onNavigate={(p) => { setPage(p); setMenuOpen(false) }} />
              <button onClick={signOut} style={{ fontSize: 12, color: '#f87171', background: 'none', border: 'none', cursor: 'pointer' }}>Sair</button>
            </div>
          </div>
        )}
        {/* 17/12/2026 (Bruno): faixa da campanha no topo de todas as abas (o CampanhaFimAno desenha aqui dentro) */}
        <div id="kr-camp-faixa" style={{ position: 'sticky', top: isMobile ? 56 : 0, marginTop: isMobile ? 56 : 0, zIndex: 90 }} />
        <div style={{ padding: isMobile ? '1rem' : '1.5rem', paddingTop: isMobile ? '1rem' : '1.5rem', overflowY: 'auto', flex: 1 }}>
          {children}
        </div>
      </div>
      <CampanhaFimAno />
    </div>
  )
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isMobile
}
