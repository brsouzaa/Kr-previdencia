import { useState, useEffect, useCallback } from 'react'
import { AuthProvider, useAuth } from './lib/AuthContext'
import { supabase } from './lib/supabase'
import Login from './pages/Login'
import Layout from './components/Layout'
import Advogados from './pages/Advogados'
import Funil from './pages/Funil'
import Compras from './pages/Compras'
import Equipe from './pages/Equipe'
import Dashboard from './pages/Dashboard'
import PainelFinanceiro from './pages/PainelFinanceiro'
import MeuLink from './pages/MeuLink'
import FilaEntregas from './pages/FilaEntregas'
import GerarContratos from './pages/GerarContratos'
import SupervisorProducao from './pages/SupervisorProducao'
import NovoCliente from './pages/NovoCliente'
import MeusClientes from './pages/MeusClientes'
import MeuDesempenho from './pages/MeuDesempenho'
import FilaDigitacao from './pages/FilaDigitacao'
import RankingProducao from './pages/RankingProducao'
import Entregas from './pages/Entregas'
import LotesEntregues from './pages/LotesEntregues'
import Devolucoes from './pages/Devolucoes'
import PosVenda from './pages/PosVenda'
import PosVendaHistorico from './pages/PosVendaHistorico'
import Portal from './pages/Portal'
import RevisaoIA from './pages/RevisaoIA'
import PerformanceIA from './pages/PerformanceIA'
import PrimeiroAcesso from './pages/PrimeiroAcesso'
import CoordenadorB2C from './pages/CoordenadorB2C'
import DashboardProducao from './pages/DashboardProducao'
import Metas from './pages/Metas'
import BIBruno from './pages/BIBruno'
import Reposicoes from './pages/Reposicoes'
import SimulacaoEmprestimo from './pages/SimulacaoEmprestimo'
import AcompanhamentoMae from './pages/AcompanhamentoMae'
import DistribuicaoGabriela from './pages/DistribuicaoGabriela'
import ParceriaPensao from './pages/ParceriaPensao'
import Resgate from './pages/Resgate'
import ResgateVendedor from './pages/ResgateVendedor'
import Financeiro from './pages/Financeiro'
import DespesasCustos from './pages/DespesasCustos'
import RecebimentosAdvogados from './pages/RecebimentosAdvogados'
import MetasFinanceiras from './pages/MetasFinanceiras'
import RevisaoIABolsaFamilia from './pages/RevisaoIABolsaFamilia'
import RevisaoIARetroativo from './pages/RevisaoIARetroativo'
import MeuPlanejamento from './pages/MeuPlanejamento'
import PainelVendas from './pages/PainelVendas'
import ValidacaoAdvogado from './pages/ValidacaoAdvogado'
import RevisaoIAGestante from './pages/RevisaoIAGestante'
import RevisaoIACLT from './pages/RevisaoIACLT'
import ConfereCNIS from './pages/ConfereCNIS'
import PainelDigitador from './pages/PainelDigitador'
import Clientes from './pages/Clientes'
import CentralRetorno from './pages/CentralRetorno'
import RevisaoCrefaz from './pages/RevisaoCrefaz'
import MesaAdvogada from './pages/MesaAdvogada'
import FichaCNIS from './pages/FichaCNIS'
import Protocolo from './pages/Protocolo'
import ProtocoloFichaPagina from './pages/ProtocoloFicha'
import PosDeferimento from './pages/PosDeferimento'
import VendAcompanhamento from './pages/VendAcompanhamento'
import PainelInadimplencia from './pages/PainelInadimplencia'
import PainelLeads from './pages/PainelLeads'
import PrevSempreMaithe from './pages/PrevSempreMaithe'
// 14/11/2026 (Bruno): Dashboard novo do Mae Retroativo + 2FA dos admins
import DashboardRetroativo from './pages/DashboardRetroativo'
import QuadroFinanceiro from './pages/QuadroFinanceiro'   // 16/12/2026 (Bruno)
import MfaAdmin from './components/MfaAdmin'
// 16/11/2026 (Bruno): alem dos admins, estes logins tambem precisam do 2FA
const IDS_2FA = [
  'e2f0ee1a-e6f2-474c-9485-64e96f94a569', // Gustavo Morandi (investidor)
]

// Vendedoras do Retroativo: Revisao IA Retroativo ja e a tela delas (so ve pre-aprovado real)
const IDS_VENDAS_RETROATIVO = [
  'a1d7dbfb-bc0d-46a3-b523-bfdc15aac0c9', // Leticia — entrou no setor 27/08
  'bb85a0f3-2d79-499e-8b19-6219bd0cef56', // Gislaine — entrou no setor 27/08
  'be98f268-314f-4114-acc3-7bb9ce7635fd', // Maryana Kodos
  '88929e81-7223-4754-a17b-1cd08f46195d', // Sthefany Mendes
  '9fbda3fe-22aa-4179-b1a7-005e99660c8d', // Duda — a que ja atuava no setor
  '0a5958b9-d43b-4bac-a01d-af60247dd721', // Agatha Barreto — entrou no setor 27/08
  '4a1db9e1-0b10-48bc-85d6-23b728b9fd4f', // Luciane — 15/09: sai do pos-venda e vira vendedora do retroativo
  '4bf01e58-2d1e-417a-878b-786094f1ad01', // Fernanda (femalves) — 19/10: entrou no time de 12 da KR
  '84461a51-1aff-4c54-839b-e10a12f5ae5b', // Leandro Souza (leandrosouza) — 27/10: time de 12 da KR
  'be51e2b0-121e-4de0-95e0-b6ad43226470', // Ruan — 02/12/2026: vendedor da KR (time da Karol); por enquanto so acesso, sem receber lead
  // 19/10 — RT CRÉDITOS (Ronaldo Arcari), a parceria. O acesso dele foi criado no
  // BANCO em 17/10 (bf_agentes faixa 'rt') e o front ficou de fora: ele recebeu
  // 2 leads em 19/10 e nao conseguia abrir a tela pra ver nenhum dos dois.
  '7dcd2bef-c0c5-41ac-b104-ff8eed300ca5', // RT CRÉDITOS — Ronaldo Arcari
  '71a5b26a-28c3-421a-bc25-d9dee6e577a2', // Dani (RT) — 16/11/2026: mesmo acesso do Ronaldo (RT CREDITOS)
  '1d62560e-49f8-41b1-90ef-7c045d92034e', // Kayllaine (RT) — 17/11/2026: mesmo acesso do Ronaldo (RT CREDITOS)
  '7190e7cc-01e2-4f05-95a3-b6e119d9537f', // Guilherme Haru (dev) — 17/11/2026 (Bruno): tela do Retroativo (ve como admin)
]

// 19/10 (Bruno) — SO RETROATIVO. Quem esta aqui perde TODAS as outras telas do
// sistema e fica com o pacote de vendedor do retroativo (TELAS_SO_RETROATIVO).
// Vale sobre qualquer outra regra deste arquivo, inclusive as injecoes por ID.
//
// POR QUE ESTES TRES E NAO AS OUTRAS SETE de IDS_VENDAS_RETROATIVO: conferido no
// banco em 19/10, por produto digitado nos ultimos 90 dias.
//   Leticia  — Maternidade ate 08/09, Gestante ate 27/08; de setembro pra ca SO Maternidade Mae
//   Gislaine — Maternidade ate 03/09, Gestante ate 04/09; de setembro pra ca SO Maternidade Mae
//   Luciane  — SO Maternidade Mae desde 17/09 (veio do pos-venda)
// As tres ja migraram de fato ha mais de seis semanas: cortar nao tira trabalho
// de ninguem, so tira menu que elas nao usam mais.
//
// FICARAM FORA DE PROPOSITO, porque cortar quebraria outra operacao:
//   Maryana Kodos  — supervisor_producao, supervisiona time (SUPERVISORAS_TIME)
//   Agatha Barreto — coordenador_b2c, supervisora do time de 12
//   Duda           — opera a Revisao Crefaz e o Confere CNIS
//   Sthefany       — analista, valida direito no Acompanhamento Mae e no pos-venda
//   Joana / Pamela / Nadia / Ju / Hellen — time de 24, tambem vendem Simulacao de Emprestimo
// Tirar alguem dessa lista de fora = tirar a tela do trabalho dela. Nao fazer
// sem conferir o que a pessoa digita hoje.
//
// RT CRÉDITOS (Ronaldo Arcari) NAO entra aqui de proposito, mesmo sendo vendedor
// do retroativo: e PARCEIRO EXTERNO, e este pacote inclui o Painel de vendas.
// Ele entra so em IDS_VENDAS_RETROATIVO, que libera a tela do retroativo e nada
// mais — o resto do menu dele continua vindo do papel (vendedor_operador).
const IDS_SO_RETROATIVO = [
  'a1d7dbfb-bc0d-46a3-b523-bfdc15aac0c9', // Leticia
  'bb85a0f3-2d79-499e-8b19-6219bd0cef56', // Gislaine
  '4a1db9e1-0b10-48bc-85d6-23b728b9fd4f', // Luciane
  '4bf01e58-2d1e-417a-878b-786094f1ad01', // Fernanda (femalves) — 19/10: entra ja so no retroativo
  '84461a51-1aff-4c54-839b-e10a12f5ae5b', // Leandro Souza — 27/10: entra ja so no retroativo
  'be51e2b0-121e-4de0-95e0-b6ad43226470', // Ruan — 02/12/2026: mesmo pacote dos vendedores da KR
]
// O pacote completo do vendedor do retroativo: a mesa, o proprio numero e o que
// ele precisa pra digitar a cliente que fechou.
// 'fila_digitacao' NAO entra: e a tela da SUPERVISAO (718 notificacoes de
// admin/supervisor dentro dela). Quem digita cliente usa 'novo_cliente'.
// MESMA lista do Layout.js: se as duas nao baterem, o item aparece no menu e a
// pagina nega (bug de 02/09).
const TELAS_SO_RETROATIVO = [
  'revisao_ia_retroativo', 'painel_vendas',
  'novo_cliente', 'meus_clientes', 'meu_desempenho', 'devolucoes',
]

// 16/11/2026 (Bruno): vendedoras da RT (time RT CREDITOS). Ainda NAO recebem lead da mesa
// (bf_agentes setor retroativo_busca, fora da distribuicao). So a tela do Retroativo, pra
// achar a cliente pela busca por telefone. MESMA lista do Layout.js.
const IDS_RT_BUSCA = [
  // 17/11/2026 (Bruno): Kayllaine saiu daqui — agora tem o acesso do Ronaldo (IDS_VENDAS_RETROATIVO)
  'c22ed96c-b2e2-4e1b-b3ad-6d71f83e2882', // Thamires (RT)
  '68fda177-b412-4014-b72b-646afbd65b07', // Tamires (RT)
  '3c2d5397-4956-49af-97e4-56f865b8a2ce', // Brenda (RT)
  '9ea8edb6-2398-444f-aa28-1b1caece671c', // Kisse (RT)
]

// Agentes BF (Joana, Pamela, Juliana/Ju, Nadia): acesso por ID, sem perder os roles atuais
const IDS_AGENTES_BF = [
  '758a33f7-e5a2-4ef7-943a-dfe0ac72a387', // Joana
  '64ced61d-fdae-4399-97c9-900c59120fff', // Pamela
  '7ad37a1d-e5be-438c-9afd-982646d507d4', // Juliana (Ju Ferreira)
  'a3e94f8b-7e64-479b-9d72-1414afb83d1c', // Nadia Cajado
  '2c71c435-f5c2-49cf-984b-3629438045d2', // Hellen (helenlima451)
]

// Agentes Retroativo (Duda): acesso por ID a tela Revisao IA Retroativo, sem perder role atual
const IDS_AGENTES_RETROATIVO = [
  '9fbda3fe-22aa-4179-b1a7-005e99660c8d', // Supervisora Duda
]

// Supervisores de board (Egle): veem as telas Revisao IA (BF + Retroativo) em modo supervisor
// (todos os atendentes + filtro por atendente + cores), sem ser admin do resto do sistema
const IDS_SUPERVISOR_BOARD = [
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela
]

// Operações LICENCIADAS (Ronaldo/Leandro): acesso EXCLUSIVO às telas Revisão IA (BF + Retroativo).
// Nada do resto do sistema KR — dashboard, financeiro, funil etc. ficam bloqueados.
const IDS_OPERACAO_LICENCIADA = [
  '72fa4914-e8de-4c0c-a954-b05241e9d1bd', // Thamires (sup. Ronaldo)
  '8bff997b-e43f-4b65-bafc-b4e7e704b14b', // Brenda Bettini (Ronaldo) — NAO e a Brenda Ribeiro do gestante
  '3a9c1779-2008-4aaa-9cfb-e64336b9207a', // Tamy (Ronaldo)
  'ed181784-484b-4ad9-9e8c-4f35b1279940', // Kisse (Ronaldo)
  '7085f131-b2db-4b96-a4db-2a1e2a5bf6f6', // Kayllaine (Ronaldo)
  'cf6444f5-7e03-4cc7-9442-9b0cb963695a', // Isabelle (sup. Leandro)
  '5d8cf47f-47e8-4d15-a4b8-48308d4b0840', // Rafaelle (Leandro)
  '977a4664-eb04-4a51-84ab-b61449720dc2', // Sara (Leandro)
]

// Revisao IA Gestante por ID: entra SO nessa revisao, sem o pacote das quatro
// que o time da Maryana recebe (IDS_TIME_MARYANA)
const IDS_REVISAO_GESTANTE = [
  '6cc8ec02-4aac-4fc7-98f4-d2060f5a6732', // Leandro — 03/09
  '8ddd99bd-9b8c-4205-a108-f7fefa88295f', // Brenda Ribeiro — 09/09: vendedora do gestante, responde ao Jose
]

// Fila de entregas: acesso por ID, sem mexer nas telas do papel
const IDS_FILA_ENTREGAS = [
  '0a5958b9-d43b-4bac-a01d-af60247dd721', // Agatha Barreto — 02/09
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 02/10: mesmo pacote de telas da Agatha
]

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

// Supervisao Producao por ID: quem supervisiona um setor sem ter o papel
// supervisor_producao. O papel do Leandro e vendedor_operador, que nao tem
// essa tela — mas ele cuida do funil gestante e precisa acompanhar a producao.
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

// Pos-venda por ID (10/09): quem analisa pos-venda sem ter o papel pos_venda.
// Jose Carlos Galvao entrou aqui pra fazer as analises junto com a Luciane; dentro
// dessas duas telas ele so ve e so age nas gravidas (Maternidade e Gestante ate 5
// meses) — o recorte esta em PosVenda.js / PosVendaHistorico.js e vale SO la.
const IDS_POS_VENDA = [
  'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // José Carlos Galvão — 10/09
  // 14/09 (Bruno): time do pós-venda de Maternidade Mãe (o retroativo).
  // Elas entram nas duas telas, mas só enxergam/agem no produto Maternidade Mãe —
  // o recorte está no PosVenda.js e no PosVendaHistorico.js (IDS_MATERNIDADE_MAE).
  '1eaeb4ad-75c0-44a7-ab3f-ad13be47309b', // Mariana Marques
  '8922cbe6-854c-4f40-8db5-76197620eef8', // Larissa Lara
  '88929e81-7223-4754-a17b-1cd08f46195d', // Sthefany Mendes
]
const TELAS_POS_VENDA = ['pos_venda', 'pos_venda_historico']

// Revisao IA (fila dos cadastros que a IA fez e precisam de conferencia humana):
// acesso por ID, sem mexer nas telas do papel.
const IDS_REVISAO_IA = [
  '8ddd99bd-9b8c-4205-a108-f7fefa88295f', // Brenda Ribeiro — 10/09
]

// Revisao Crefaz (09/09): quem trabalha os clientes que o robo pre-aprovou no
// Credito Conta de Luz. A Duda opera; Bruno e Egle acompanham. Nao existe mais
// botao de "entregar" na Central — todo pre-aprovado sobe pra tela sozinho.
const IDS_REVISAO_CREFAZ = [
  '9fbda3fe-22aa-4179-b1a7-005e99660c8d', // Duda — opera a fila
  '906f9a57-bd4a-4b0e-9973-0968ef4f1e15', // Bruno Souza
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — acompanha
]

// Simulacao de Emprestimo por ID: quem usa a tela sem ter (ou sem ter mais) o
// papel simulador_emprestimo.
// 02/10 (Bruno): Egle entrou aqui porque o papel dela virou coordenador_b2c para
// igualar as telas da Agatha. O acesso a esta tela vinha do papel antigo —
// sem este ID ela PERDE a Simulacao de Emprestimo. MESMA lista do Layout.js:
// se as duas nao baterem, o item aparece no menu e a pagina nega (bug de 02/09).
const IDS_SIMULACAO_EMPRESTIMO = [
  'a3e94f8b-7e64-479b-9d72-1414afb83d1c', // Nadia Cajado — vendedora B2C que tambem vende emprestimo
  '7ad37a1d-e5be-438c-9afd-982646d507d4', // Ju Ferreira — vendedora B2C que tambem vende emprestimo
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 02/10: era simulador_emprestimo, virou coordenador_b2c
]

// Digitacao por ID (02/10, Bruno): quem fecha venda no Revisao IA Retroativo e
// precisa digitar a cliente e acompanhar a propria producao, mas cujo papel nao
// da essas telas. Joana e Pamela sao 'simulador_emprestimo' — "Supervisora" no
// nome delas e so apelido, elas vendem e digitam igual as outras. Trocar o papel
// delas pra vendedor_operador tiraria a Simulacao de Emprestimo (foi o que quase
// aconteceu com a Egle), entao entra por ID.
// As outras tres do time de 24 (helenlima451, juhferreira, nadiacajado) ja sao
// vendedor_operador e ja tinham essas telas — nao precisam estar aqui.
// MESMA lista do Layout.js: se as duas nao baterem, o item aparece no menu e a
// pagina nega (bug de 02/09).
const IDS_DIGITACAO_RETROATIVO = [
  '758a33f7-e5a2-4ef7-943a-dfe0ac72a387', // Supervisora Joana
  '64ced61d-fdae-4399-97c9-900c59120fff', // Supervisora Pamela
  '88929e81-7223-4754-a17b-1cd08f46195d', // Sthefany Mendes — 16/11/2026 (Bruno): digita propostas e pega link de contrato
  '6db43f01-71e6-4972-b84e-eb49375e8e70', // Egle Marcela — 30/11/2026 (Bruno): recebe os leads do time dela e digita a venda
]
const TELAS_DIGITACAO_RETROATIVO = ['novo_cliente', 'meus_clientes', 'meu_desempenho', 'devolucoes']

const TELAS_SUPERVISAO_SETOR = ['fila_digitacao', 'revisao_ia', 'ranking', 'contratos']

function PortalRoute() {
  const [vendedor, setVendedor] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const path = window.location.pathname
    const match = path.match(/\/cadastro\/([^/]+)/)
    if (match) {
      const id = match[1]
      supabase.from('profiles').select('id, nome').eq('id', id).single().then(({ data }) => {
        setVendedor(data); setLoading(false)
      })
    } else { setLoading(false) }
  }, [])

  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8f8f6', fontSize: 14, color: '#888' }}>Carregando...</div>
  if (!vendedor) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8f8f6', fontSize: 14, color: '#888' }}>Link inválido</div>
  return <Portal vendedorId={vendedor.id} vendedorNome={vendedor.nome} />
}

function paginaInicial(role) {
  if (role === 'produtor') return 'contratos'
  if (role === 'resgate') return 'resgate'
  if (role === 'financeiro') return 'despesas'
  if (role === 'rh') return 'financeiro'
  if (role === 'supervisor_producao') return 'fila_digitacao'
  // 02/12/2026 (Bruno): Gustavo (investidor, unico supervisor_visualizacao) ve SO NUMEROS: abre no Dashboard Retroativo
  if (role === 'supervisor_visualizacao') return 'dash_retro'
  if (role === 'analista') return 'entregas'
  if (role === 'analista_ia') return 'revisao_ia'
  if (role === 'coordenador_b2c') return 'painel_coordenador'
  if (role === 'vendedor_operador') return 'meus_clientes'
  if (role === 'pos_venda') return 'pos_venda'
  if (role === 'simulador_emprestimo') return 'simulacao_emprestimo'
  if (role === 'agente_bf') return 'revisao_ia_bf'
  if (role === 'advogada') return 'mesa_advogada'
  // 14/11/2026 (Bruno): admin abre no Dashboard novo do Mae Retroativo
  if (role === 'admin') return 'dash_retro'
  return 'dashboard'
}

// 19/10 — tela de abertura. Centralizado aqui porque antes a conta estava
// repetida em dois lugares (o useEffect e o paginaSegura) e acrescentar um caso
// exigia lembrar dos dois. Quem e so do retroativo abre na mesa dele.
function paginaDeAbertura(profile) {
  if (IDS_OPERACAO_LICENCIADA.includes(profile?.id)) return 'revisao_ia_bf'
  if (IDS_RT_BUSCA.includes(profile?.id)) return 'revisao_ia_retroativo'
  if (IDS_SO_RETROATIVO.includes(profile?.id)) return 'revisao_ia_retroativo'
  return paginaInicial(profile?.role)
}

// Time Maryana Kodos (supervisora + vendedoras B2C): acesso extra as telas Revisao IA, sem perder roles
const IDS_TIME_MARYANA = [
  // 30/10 (Bruno): Maryana Kodos saiu desta lista (perdeu Revisao IA Gestante/BF/CLT)
  '78e022dd-b499-4e7d-85ce-65922ddbf9cf', // Eduarda (B2C)
  'a1d7dbfb-bc0d-46a3-b523-bfdc15aac0c9', // Leticia
  'a3b8aea4-1b5f-45cb-ba06-192a99bdbf85', // Jose Carlos Galvao (o comentario dizia 'Daniele' — errado, corrigido 03/09)
  'bb85a0f3-2d79-499e-8b19-6219bd0cef56', // Gislaine
]

// 04/11 (Bruno): quem tem a aba PrevSempre (abertura de conta Mercantil + desconto dos honorarios)
const IDS_PREVSEMPRE = ['f53681cf-1467-41a9-b679-211ca4225865'] // Maithe (Advogada)
const IDS_PAINEL_LEADS = ['7190e7cc-01e2-4f05-95a3-b6e119d9537f'] // Guilherme Haru (Supervisão)
// 04/12/2026 (Bruno): quem abre a Mesa da Advogada sem ser advogada/admin (quadro de consultas no Gerid). Mesma lista do Layout.js.
// So abre a tela: decidir lead continua so advogada/admin (o banco confere em advogada_decidir).
const IDS_MESA_ADVOGADA_EXTRA = ['7190e7cc-01e2-4f05-95a3-b6e119d9537f'] // Guilherme Haru (Supervisão)
// 16/12/2026 (Bruno): QUADRO FINANCEIRO — admin + Haru (so visualiza). Mesma lista do Layout.js; o banco confere de novo (app_config quadro_fin_regras.acesso_ver).
const IDS_QUADRO_FIN_VER = ['7190e7cc-01e2-4f05-95a3-b6e119d9537f'] // Guilherme Haru (Supervisão)
// 16/12/2026 (Bruno): Acompanhamento de clientes SO o Funil, so visualizacao. Mesma lista do Layout.js e do PosDeferimento.js.
// O banco confere de novo: app_config posdef_so_ver (ve os casos, nao age).
const IDS_POSDEF_SO_FUNIL = ['bfbbea6d-bd7b-4f31-b896-74d92f0594f8'] // Rita (RH)

function paginaPermitida(profile, page) {
  const role = profile.role
  // Planejamento pessoal do Bruno: so ele, por ID. Nao e feature de admin.
  if (page === 'meu_planejamento') return profile.id === '906f9a57-bd4a-4b0e-9973-0968ef4f1e15'
  // 28/10 (Bruno) — SETOR DE PROTOCOLO: libera quem tem profiles.protocolo_papel
  // (Jessica = advogada, Sthefany = acompanhamento) e o admin. Fica no TOPO porque
  // a advogada so tem a mesa no papel dela (a linha do role advogada viria antes).
  // Nao tem id fixo aqui: entrar ou sair do setor e so mudar a coluna no banco.
  if (page === 'protocolo') return role === 'admin' || !!profile.protocolo_papel
  // 29/10 (Bruno) — POS-DEFERIMENTO: quem tem profiles.posdef_papel (time que acompanha
  // carta de concessao, PrevSempre e pagamento) e o admin. No TOPO pelo mesmo motivo do
  // protocolo: vence o corte do SO RETROATIVO (o Leandro Souza acompanha as vendas dele).
  if (page === 'posdef') return role === 'admin' || !!profile.posdef_papel || IDS_POSDEF_SO_FUNIL.includes(profile.id)
  // 25/11/2026 (Bruno) — PAINEL DE INADIMPLENCIA: pagina propria, mesma turma do Acompanhamento. Mesma regra do Layout.js.
  if (page === 'inadimplencia') return role === 'admin' || !!profile.posdef_papel
  // 26/11/2026 (Bruno) — PAINEL DE LEADS (tabulacao obrigatoria): admin + Haru. Mesma lista do Layout.js; o banco confere de novo (app_config painel_leads_ids).
  if (page === 'painel_leads') return role === 'admin' || IDS_PAINEL_LEADS.includes(profile.id)
  // 04/12/2026 (Bruno) — MESA DA ADVOGADA por ID (Haru). So acrescenta acesso. Mesma lista do Layout.js.
  if (page === 'mesa_advogada' && IDS_MESA_ADVOGADA_EXTRA.includes(profile.id)) return true
  if (page === 'quadro_financeiro') return role === 'admin' || IDS_QUADRO_FIN_VER.includes(profile.id)
  // 09/11 (Bruno) — PAINEL DO VENDEDOR (relacionamento): mesma turma do Acompanhamento (posdef_papel) + admin.
  // O banco (vend_painel) so devolve as clientes da propria vendedora. Mesma regra do Layout.js.
  if (page === 'vend_acomp') return role === 'admin' || !!profile.posdef_papel
  // 01/12/2026 (Bruno) — PAINEL DE VENDAS com as abas de comissao: vendedora e supervisor do Acompanhamento
  // (posdef_papel vendedora/responsavel) tambem abrem, inclusive Egle e Joana. Fica no TOPO para vencer o
  // corte do RT de busca. So ACRESCENTA acesso, nao tira de ninguem. Mesma regra do Layout.js.
  // A Karol fica FORA de proposito (Bruno, 01/12): nao precisa do Painel de vendas.
  if (page === 'painel_vendas' && ['vendedora', 'responsavel'].includes(profile.posdef_papel)
      && profile.id !== '1c9e99ee-02c4-4500-9dd5-9706f95d0ee9') return true
  // 04/11 (Bruno) — ABA PREVSEMPRE: Maithe (advogada) + admin. Mesma lista do Layout.js; o banco confere de novo (app_config posdef_prevsempre_ids).
  if (page === 'prevsempre_maithe') return role === 'admin' || IDS_PREVSEMPRE.includes(profile.id)
  // 30/10 (Bruno) — Maryana Kodos deixa de ver: Revisao IA Gestante, Bolsa Familia e CLT, Gerar contratos (manual),
  // Ranking de vendedoras e "O advogado aceitou?". MESMA lista do Layout.js (TELAS_TIRADAS_MARYANA).
  if (profile.id === 'be98f268-314f-4114-acc3-7bb9ce7635fd' && ['revisao_ia_gestante', 'revisao_ia_bf', 'revisao_ia_clt', 'contratos', 'ranking', 'validacao_advogado'].includes(page)) return false
  // 19/10 (Bruno) — SO RETROATIVO. Fica no TOPO de proposito: e um corte, nao uma
  // adicao, e tem que vencer tudo que vem depois — inclusive a regra do
  // painel_vendas (que libera por role) e as injecoes por ID mais abaixo.
  // Leticia e Gislaine estao em IDS_TIME_MARYANA logo acima: sem este corte vir
  // primeiro, elas continuariam enxergando BF, Gestante e CLT.
  if (IDS_RT_BUSCA.includes(profile.id)) return page === 'revisao_ia_retroativo'
  if (IDS_SO_RETROATIVO.includes(profile.id)) return TELAS_SO_RETROATIVO.includes(page)
  // Painel de vendas e validacao do advogado (31/08). Aditivo: nao tira acesso de ninguem.
  // Validar quem o advogado aceitou e do vendedor que atende o advogado (role vendedor).
  // 02/09 (correcao): 'simulador_emprestimo' e 'analista' entraram na regra do MENU
  // no Layout.js e nao entraram aqui — o item aparecia e a pagina era negada, entao
  // o clique devolvia a pessoa pra tela inicial do papel dela, sem explicacao.
  // Atinge Duda, Sthefany, Joana, Pamela, Egle e Lerine. As duas listas tem que bater.
  if (page === 'painel_vendas') return ['admin','vendedor','vendedor_operador','supervisor_producao','coordenador_b2c','simulador_emprestimo','analista'].includes(role)
  if (page === 'validacao_advogado') return ['admin','vendedor','supervisor_producao'].includes(role)
  // Advogada (Maithe): mesa dela e mais nada do sistema
  if (role === 'advogada') return page === 'mesa_advogada'
  // Vendedoras do retroativo: board do Retroativo ALEM do que ja tem hoje
  if (IDS_VENDAS_RETROATIVO.includes(profile.id) && page === 'revisao_ia_retroativo') return true
  // Página Clientes (consulta geral de clientes + documentos): acesso restrito por ID
  if (IDS_ACESSO_CLIENTES.includes(profile.id) && page === 'clientes') return true
  // Supervisao Producao por ID (Leandro, Jose Carlos): a tela nao faz parte do papel vendedor_operador
  if (IDS_SUPERVISAO_PRODUCAO.includes(profile.id) && page === 'supervisor_producao') return true
  // Supervisao de setor por ID: fila de digitacao, revisao IA, ranking e contratos
  if (IDS_SUPERVISAO_SETOR.includes(profile.id) && TELAS_SUPERVISAO_SETOR.includes(page)) return true
  // Fila de entregas por ID (Agatha, Egle): a tela nao faz parte do papel coordenador_b2c
  if (IDS_FILA_ENTREGAS.includes(profile.id) && page === 'fila') return true
  // Pos-venda por ID (Jose Carlos): as duas telas nao fazem parte do papel vendedor_operador
  if (IDS_POS_VENDA.includes(profile.id) && TELAS_POS_VENDA.includes(page)) return true
  // Revisao IA por ID (Brenda Ribeiro): a fila da IA nao faz parte do papel vendedor_operador
  if (IDS_REVISAO_IA.includes(profile.id) && page === 'revisao_ia') return true
  // Revisao Crefaz por ID (Duda opera, Egle acompanha): a tela nao pertence a papel nenhum
  if (IDS_REVISAO_CREFAZ.includes(profile.id) && page === 'revisao_crefaz') return true
  // Revisao IA Gestante por ID (Leandro): so essa revisao, nao o pacote do time da Maryana
  if (IDS_REVISAO_GESTANTE.includes(profile.id) && page === 'revisao_ia_gestante') return true
  // Time Maryana: telas Revisao IA por ID (alem das telas do role atual)
  if (IDS_TIME_MARYANA.includes(profile.id) && ['revisao_ia_bf','revisao_ia_retroativo','revisao_ia_clt','revisao_ia_gestante'].includes(page)) return true
  // Operações licenciadas: SÓ as telas de Revisão IA — bloqueia todo o resto do sistema KR
  if (IDS_OPERACAO_LICENCIADA.includes(profile.id)) return ['revisao_ia_bf','revisao_ia_retroativo','revisao_ia_clt'].includes(page)
  // Setor resgate vê a tela da ala
  if (profile.setor === 'resgate' && page === 'resgate') return true
  // Karol (resgate) tambem acessa o pos-venda pra validar/barrar os Maternidade Mae
  // 28/10 (Bruno): 'acompanhamento_mae' saiu — a tela foi substituida pelo setor de Protocolo.
  if (profile.id === '1c9e99ee-02c4-4500-9dd5-9706f95d0ee9' && ['pos_venda','pos_venda_historico','confere_cnis'].includes(page)) return true
  // 28/10 (Bruno): a Sthefany saiu do Acompanhamento Mae — agora acompanha pelo setor de
  // Protocolo (regra 'protocolo' no topo). Os dados do acompanhamento_mae ficam no banco.
  // Simulacao de Emprestimo por ID (Nadia, Ju, Egle): a tela nao faz parte do papel delas
  if (IDS_SIMULACAO_EMPRESTIMO.includes(profile.id) && page === 'simulacao_emprestimo') return true
  // Digitacao por ID (Joana, Pamela): cadastrar cliente e ver a propria producao
  if (IDS_DIGITACAO_RETROATIVO.includes(profile.id) && TELAS_DIGITACAO_RETROATIVO.includes(page)) return true
  // Agentes BF (Joana, Pamela, Ju, Nadia, Hellen): acesso as telas Revisao IA por ID.
  // 01/10 (Bruno): 'revisao_ia_retroativo' entrou aqui. O item ja estava no menu
  // (Layout.js, IDS_AGENTES_BF) mas esta lista so liberava o Bolsa Familia — entao
  // elas clicavam e o App devolvia pra pagina inicial do papel delas, sem aviso
  // nenhum. E o MESMO bug de 02/09 anotado acima: as duas listas TEM que bater.
  if (IDS_AGENTES_BF.includes(profile.id) && ['revisao_ia_bf','revisao_ia_retroativo'].includes(page)) return true
  // Duda (retroativo): acesso a tela Revisao IA Retroativo por ID
  if (IDS_AGENTES_RETROATIVO.includes(profile.id) && ['revisao_ia_retroativo','confere_cnis'].includes(page)) return true
  // Egle (supervisora de board): acesso as DUAS telas Revisao IA
  if (IDS_SUPERVISOR_BOARD.includes(profile.id) && ['revisao_ia_bf','revisao_ia_retroativo','revisao_ia_clt','fila_digitacao','confere_cnis'].includes(page)) return true
  if (profile.role === 'agente_bf') return ['revisao_ia_bf','revisao_ia_retroativo'].includes(page)
  if (role === 'admin') return true
  if (role === 'vendedor') return ['dashboard','advogados','funil','compras','meulink','fila','lotes_entregues','devolucoes','resgate_vendedor'].includes(page)
  if (role === 'produtor') return ['contratos'].includes(page)
  // 14/11/2026 (Bruno): financeiro (Fabio) tambem ve o Dashboard novo do Mae Retroativo
  if (role === 'financeiro') return ['financeiro','despesas','recebimentos','dash_retro'].includes(page)
  if (role === 'rh') return ['financeiro'].includes(page)
  if (role === 'supervisor_producao') return ['fila_digitacao','ranking','supervisor_producao','contratos','devolucoes','novo_cliente'].includes(page)
  // 02/12/2026 (Bruno): so o Dashboard Retroativo (totais, sem nome/CPF). A Supervisao Producao mostrava CPF, RG e endereco.
  // O banco confere de novo: dash_retroativo libera so ele; fin_equilibrio (parte financeira) continua so admin/financeiro.
  if (role === 'supervisor_visualizacao') return ['dash_retro'].includes(page)
  // 14/11/2026 (Bruno): analista perde Dashboard, Painel Financeiro e Metas & Saude (financeiro so admin e Fabio)
  if (role === 'analista') return ['advogados','entregas','fila','ranking','supervisor_producao','devolucoes','resgate','resgate_vendedor'].includes(page)
  if (role === 'analista_ia') return ['revisao_ia','performance_ia'].includes(page)
  // 14/11/2026 (Bruno): coordenadora sem o Dashboard antigo (valores de lote = financeiro)
  if (role === 'coordenador_b2c') return ['painel_coordenador','meus_clientes','supervisor_producao','fila_digitacao','ranking','dashboard_producao','pos_venda','pos_venda_historico','revisao_ia','performance_ia','devolucoes'].includes(page)
  if (role === 'vendedor_operador') return ['meus_clientes','novo_cliente','meu_desempenho','devolucoes'].includes(page)
  if (role === 'pos_venda') return ['pos_venda','pos_venda_historico'].includes(page)
  if (role === 'simulador_emprestimo') return ['simulacao_emprestimo'].includes(page)
  return false
}

function AppInner() {
  const { user, profile, loading } = useAuth()
  const [page, setPage] = useState(null)
  // 14/11/2026 (Bruno) — 2FA do admin (MfaAdmin). useCallback: o MfaAdmin roda o efeito de novo se a funcao mudar.
  const [mfaOk, setMfaOk] = useState(false)
  const liberarMfa = useCallback(() => setMfaOk(true), [])

  // 18/11/2026 (Bruno): recarregou a pagina -> volta para a tela onde a pessoa estava (por login, neste
  // navegador). So se ela ainda tiver acesso a essa tela; senao abre a tela inicial de sempre.
  useEffect(() => {
    if (profile?.role && page === null) {
      let salva = null
      try { salva = window.localStorage.getItem('kr_pagina_' + profile.id) } catch (_) { salva = null }
      setPage(salva && paginaPermitida(profile, salva) ? salva : paginaDeAbertura(profile))
    }
  }, [profile, page])
  useEffect(() => {
    if (!profile?.id || !page) return
    try { window.localStorage.setItem('kr_pagina_' + profile.id, page) } catch (_) { /* sem armazenamento: segue normal */ }
  }, [profile?.id, page])

  const isPortal = window.location.pathname.startsWith('/cadastro/')
  if (isPortal) return <PortalRoute />

  const isParceriaPensao = window.location.pathname.startsWith('/parceria-pensao')
  if (isParceriaPensao) return <ParceriaPensao />

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8f8f6' }}>
      <div style={{ fontSize: 14, color: '#888' }}>Carregando...</div>
    </div>
  )

  if (!user) return <Login />

  if (!profile || page === null) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8f8f6' }}>
      <div style={{ fontSize: 14, color: '#888' }}>Carregando...</div>
    </div>
  )

  // Primeiro acesso: força troca de senha + nome
  if (profile.senha_temporaria === true) return <PrimeiroAcesso />

  // 14/11/2026 (Bruno) — 2FA: admin so entra depois do codigo do app autenticador
  // 16/11/2026 (Bruno): o investidor (Gustavo Morandi) tambem entra com 2FA
  // 16/11/2026 (Bruno): TODOS os usuarios (atuais e os que forem criados depois) entram com 2FA.
  //   So a conta de robo (profiles.eh_robo, ex.: IA Atendimento) fica fora. IDS_2FA ficou redundante (mantido).
  if (!profile.eh_robo && !mfaOk) return <MfaAdmin onOk={liberarMfa} />

  // 08/10 (Bruno) — FICHA CNIS: documento do pre-aprovado que a validacao imprime
  // em PDF e anexa no Drive do advogado. Rota com URL propria (/ficha/<cpf>) igual
  // ao Portal e a ParceriaPensao, porque precisa abrir em aba nova e ser colada no
  // WhatsApp/Drive — nao da pra chegar nela por setPage.
  // DIFERENCA das outras duas: fica DEPOIS do login. A ficha traz CPF, telefone e o
  // CNIS inteiro da cliente, entao nao pode ser publica como o Portal de cadastro.
  // Fica FORA do Layout de proposito: na impressao o documento sai limpo, sem menu.
  if (window.location.pathname.startsWith('/ficha/')) return <FichaCNIS />

  // 28/10 (Bruno) — FICHA DO PROTOCOLO: /protocolo/<cpf> abre a ficha do caso em aba
  // propria (mesmo esquema da /ficha/: depois do login, fora do Layout). A propria
  // pagina confere se a pessoa tem acesso ao setor.
  if (window.location.pathname.startsWith('/protocolo/')) return <ProtocoloFichaPagina />

  // 23/10 (Bruno) — botao "Fechou! Cadastrar a venda" da Mesa do Retroativo leva
  // direto pro Novo Cliente. O setPage SO vai pra quem tem a tela novo_cliente
  // (mesma regra paginaPermitida de baixo). Sem isso, quem nao tem a tela (ex.:
  // Agatha, coordenador_b2c) clicava e o paginaSegura devolvia pra tela inicial
  // sem aviso — o mesmo bug de 02/09. Sem a prop, a mesa copia o CPF e avisa.
  const setPageMesaRetro = paginaPermitida(profile, 'novo_cliente') ? setPage : undefined

  const pages = {
    dashboard: <Dashboard />,
    dash_retro: <DashboardRetroativo />,
    quadro_financeiro: <QuadroFinanceiro />,
    painel_financeiro: <PainelFinanceiro />,
    advogados: <Advogados />,
    funil: <Funil />,
    compras: <Compras />,
    equipe: <Equipe />,
    meulink: <MeuLink />,
    fila: <FilaEntregas />,
    contratos: <GerarContratos />,
    supervisor_producao: <SupervisorProducao />,
    fila_digitacao: <FilaDigitacao />,
    confere_cnis: <ConfereCNIS />,
    painel_digitador: <PainelDigitador />,
    clientes: <Clientes />,
    ranking: <RankingProducao />,
    entregas: <Entregas />,
    lotes_entregues: <LotesEntregues />,
    devolucoes: <Devolucoes />,
    // 02/12/2026 (Bruno): "Continuar" dos rascunhos abre o Novo cliente (so pra quem tem a tela)
    meus_clientes: <MeusClientes onAbrirNovo={paginaPermitida(profile, 'novo_cliente') ? () => setPage('novo_cliente') : undefined} />,
    novo_cliente: <NovoCliente onSucesso={() => setPage('meus_clientes')} />,
    meu_desempenho: <MeuDesempenho />,
    pos_venda: <PosVenda />,
    pos_venda_historico: <PosVendaHistorico />,
    revisao_ia: <RevisaoIA />,
    performance_ia: <PerformanceIA />,
    painel_coordenador: <CoordenadorB2C />,
    dashboard_producao: <DashboardProducao />,
    metas: <Metas />,
    bi: <BIBruno />,
    reposicoes: <Reposicoes />,
    simulacao_emprestimo: <SimulacaoEmprestimo />,
    acompanhamento_mae: <AcompanhamentoMae />,
    resgate: <Resgate />,
    resgate_vendedor: <ResgateVendedor />,
    distribuicao_gabriela: <DistribuicaoGabriela />,
    financeiro: <Financeiro />,
    despesas: <DespesasCustos />,
    recebimentos: <RecebimentosAdvogados />,
    metas_financeiras: <MetasFinanceiras />,
    revisao_ia_bf: <RevisaoIABolsaFamilia />,
    revisao_ia_retroativo: <RevisaoIARetroativo setPage={setPageMesaRetro} />,
    meu_planejamento: <MeuPlanejamento />,
    painel_vendas: <PainelVendas />,
    validacao_advogado: <ValidacaoAdvogado />,
    revisao_ia_gestante: <RevisaoIAGestante />,
    revisao_ia_clt: <RevisaoIACLT />,
    central_retorno: <CentralRetorno />,
    mesa_advogada: <MesaAdvogada />,
    protocolo: <Protocolo />,
    posdef: <PosDeferimento />,
    inadimplencia: <PainelInadimplencia />,
    painel_leads: <PainelLeads />,
    vend_acomp: <VendAcompanhamento />,
    prevsempre_maithe: <PrevSempreMaithe />,
    revisao_crefaz: <RevisaoCrefaz />,
  }

  const paginaSegura = paginaPermitida(profile, page) ? page : paginaDeAbertura(profile)

  return (
    <Layout page={paginaSegura} setPage={setPage}>
      {pages[paginaSegura]}
    </Layout>
  )
}

// 03/11 (Bruno): AVISO DE VERSAO NOVA — para ninguem precisar de Ctrl+Shift+R depois de cada deploy.
// A cada 10 min busca so o index.html (poucos KB, sem cache) e compara o nome do JS principal
// (o build gera main.<hash>.js) com o que esta aberto. Mudou = faixa "Atualizar agora".
// NAO recarrega sozinho: quem esta digitando um cadastro nao perde nada. Aba escondida nao consulta;
// ao voltar para a aba, confere se ja passou 10 min da ultima vez.
const VERSAO_A_CADA_MS = 10 * 60 * 1000
function AvisoNovaVersao() {
  const [nova, setNova] = useState(false)
  const [escondido, setEscondido] = useState(false)
  useEffect(() => {
    const src = Array.from(document.scripts).map(s => s.getAttribute('src') || '').find(s => /main\.\w+\.js/.test(s))
    if (!src) return undefined   // rodando em desenvolvimento (sem build): nao confere
    const aberta = src.match(/main\.\w+\.js/)[0]
    let ultima = Date.now()
    let achou = false
    const conferir = async () => {
      if (achou || document.hidden) return
      ultima = Date.now()
      try {
        const html = await fetch('/', { cache: 'no-store' }).then(r => r.text())
        const m = html.match(/main\.\w+\.js/)
        if (m && m[0] !== aberta) { achou = true; setNova(true) }
      } catch (_) { /* sem internet: tenta na proxima */ }
    }
    const t = setInterval(conferir, VERSAO_A_CADA_MS)
    const aoVoltar = () => { if (!document.hidden && Date.now() - ultima >= VERSAO_A_CADA_MS) conferir() }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', aoVoltar) }
  }, [])
  if (!nova || escondido) return null
  return (
    <div style={{ position: 'fixed', left: '50%', bottom: 18, transform: 'translateX(-50%)', zIndex: 99999, display: 'flex', alignItems: 'center', gap: 12,
      background: '#0f172a', color: '#fff', padding: '12px 14px 12px 18px', borderRadius: 14, boxShadow: '0 12px 32px rgba(15,23,42,.35)',
      fontFamily: 'inherit', fontSize: 14, maxWidth: 'calc(100vw - 24px)', flexWrap: 'wrap' }}>
      <span>🔄 Saiu uma versão nova do CRM.</span>
      <button onClick={() => window.location.reload()} style={{ background: '#22c55e', color: '#052e16', border: 'none', borderRadius: 10, padding: '8px 14px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>Atualizar agora</button>
      <button onClick={() => setEscondido(true)} title="Atualizo depois" style={{ background: 'transparent', color: '#94a3b8', border: 'none', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}>depois</button>
    </div>
  )
}

// 27/11/2026 (Bruno): REGISTRO DE VERSAO — saber QUEM esta em qual versao do CRM (rpc front_versao_ping).
// Manda o nome do JS principal (main.<hash>.js) ao abrir e a cada 30 min, so com a aba visivel e logado.
// 1 linha por pessoa no banco (upsert). Quem nao aparece la esta numa versao anterior a esta.
// Ver no banco: select * from front_versao_status()  (so admin).
const PING_VERSAO_A_CADA_MS = 30 * 60 * 1000
function RegistroVersao() {
  const { user } = useAuth()
  const uid = user?.id
  useEffect(() => {
    if (!uid) return undefined
    const src = Array.from(document.scripts).map(s => s.getAttribute('src') || '').find(s => /main\.\w+\.js/.test(s))
    if (!src) return undefined   // desenvolvimento (sem build): nao registra
    const build = src.match(/main\.\w+\.js/)[0]
    let ultima = 0
    const ping = () => {
      if (document.hidden) return
      ultima = Date.now()
      supabase.rpc('front_versao_ping', { p_build: build }).then(() => {}, () => {})
    }
    ping()
    const t = setInterval(ping, PING_VERSAO_A_CADA_MS)
    const aoVoltar = () => { if (!document.hidden && Date.now() - ultima >= PING_VERSAO_A_CADA_MS) ping() }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', aoVoltar) }
  }, [uid])
  return null
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
      <AvisoNovaVersao />
      <RegistroVersao />
    </AuthProvider>
  )
}
