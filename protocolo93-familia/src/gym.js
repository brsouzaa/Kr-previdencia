/* =========================================================
   Academia: equipamentos, exercícios com alternativas e planos
   Cada exercício (slot) lista opções em ordem de preferência; o app usa a primeira
   cujo equipamento existe na academia. "eq: []" = peso do corpo (sempre disponível).
   ========================================================= */
export const EQUIP = [
  { id: 'barra', n: 'Barra e anilhas', def: true },
  { id: 'halter', n: 'Halteres', def: true },
  { id: 'banco', n: 'Banco reto/inclinado', def: true },
  { id: 'smith', n: 'Smith', def: true },
  { id: 'polia', n: 'Polia / crossover', def: true },
  { id: 'puxador', n: 'Puxador (pulldown)', def: true },
  { id: 'remada', n: 'Remada sentada (máquina)', def: true },
  { id: 'supmaq', n: 'Supino máquina', def: true },
  { id: 'voador', n: 'Voador (peck deck)', def: true },
  { id: 'legpress', n: 'Leg press', def: true },
  { id: 'extensora', n: 'Cadeira extensora', def: true },
  { id: 'flexora', n: 'Mesa/cadeira flexora', def: true },
  { id: 'abdutora', n: 'Cadeira abdutora', def: true },
  { id: 'gluteo', n: 'Máquina de glúteo', def: false },
  { id: 'hack', n: 'Hack machine', def: false },
  { id: 'paralela', n: 'Barra fixa / paralela', def: false },
  { id: 'kettlebell', n: 'Kettlebell', def: false },
  { id: 'elastico', n: 'Elásticos / caneleiras', def: false },
  { id: 'esteira', n: 'Esteira', def: true },
  { id: 'bike', n: 'Bicicleta', def: true },
  { id: 'eliptico', n: 'Elíptico', def: false },
];
export const defaultEquip = () => Object.fromEntries(EQUIP.map((e) => [e.id, e.def]));

const o = (n, eq, cue) => ({ n, eq, cue });
export const SLOTS = {
  agach: { g: 'Quadríceps e glúteo', opts: [o('Agachamento livre', ['barra'], 'Desça até a coxa paralela, tronco firme, joelho na linha do pé.'), o('Agachamento no smith', ['smith'], 'Pés um pouco à frente, desça controlado.'), o('Leg press 45°', ['legpress'], 'Lombar colada no encosto; não trave o joelho em cima.'), o('Agachamento goblet', ['halter'], 'Halter junto ao peito, cotovelos por dentro dos joelhos.'), o('Agachamento livre (peso do corpo)', [], 'Desça em 3 segundos, suba firme.')] },
  legpress: { g: 'Quadríceps', opts: [o('Leg press 45°', ['legpress'], 'Pés na altura do quadril; desça até 90°.'), o('Hack machine', ['hack'], 'Desça até 90°, empurre com o pé inteiro.'), o('Agachamento no smith', ['smith'], 'Pés à frente, foco na coxa.'), o('Afundo alternado com halteres', ['halter'], 'Passo largo, joelho de trás quase no chão.'), o('Afundo alternado (peso do corpo)', [], 'Passo largo, tronco reto.')] },
  extensora: { g: 'Quadríceps', opts: [o('Cadeira extensora', ['extensora'], 'Segure 1 segundo em cima, desça em 3.'), o('Step-up no banco com halteres', ['halter', 'banco'], 'Suba com a perna da frente, sem impulso.'), o('Agachamento búlgaro (peso do corpo)', [], 'Pé de trás apoiado num degrau ou cadeira.')] },
  hipthrust: { g: 'Glúteo', opts: [o('Elevação pélvica com barra', ['barra', 'banco'], 'Escápulas no banco, queixo baixo, contraia 1 s em cima.'), o('Elevação pélvica no smith', ['smith', 'banco'], 'Mesma execução, barra guiada.'), o('Máquina de glúteo (elevação)', ['gluteo'], 'Contraia em cima, desça controlado.'), o('Elevação pélvica com halter', ['halter', 'banco'], 'Halter no quadril.'), o('Elevação pélvica no chão', [], 'Uma perna de cada vez para ficar mais difícil.')] },
  abdutora: { g: 'Glúteo médio', opts: [o('Cadeira abdutora', ['abdutora'], 'Tronco levemente à frente para pegar mais glúteo.'), o('Abdução com elástico', ['elastico'], 'Elástico acima do joelho, passos laterais ou sentada.'), o('Abdução deitada de lado', [], 'Perna de cima sobe sem girar o quadril.')] },
  panturrilha: { g: 'Panturrilha', opts: [o('Panturrilha no leg press', ['legpress'], 'Amplitude total, pausa embaixo.'), o('Panturrilha em pé com halter', ['halter'], 'Num degrau, um pé de cada vez.'), o('Panturrilha em pé no degrau', [], 'Pausa de 1 s em cima e embaixo.')] },
  terra: { g: 'Posterior e glúteo', opts: [o('Levantamento terra romeno com barra', ['barra'], 'Joelho levemente dobrado, quadril para trás, barra rente à perna.'), o('Terra romeno com halteres', ['halter'], 'Mesmo movimento, halteres na frente das coxas.'), o('Terra romeno com kettlebell', ['kettlebell'], 'Coluna neutra o tempo todo.'), o('Good morning (peso do corpo)', [], 'Mãos na nuca, quadril para trás.')] },
  flexora: { g: 'Posterior de coxa', opts: [o('Mesa flexora', ['flexora'], 'Quadril colado no banco, desça em 3 s.'), o('Stiff unilateral com halter', ['halter'], 'Uma perna, quadril alinhado.'), o('Flexão de joelho com elástico', ['elastico'], 'Deitada, puxe o calcanhar ao glúteo.'), o('Ponte unilateral', [], 'Calcanhar longe do quadril para pegar posterior.')] },
  kickback: { g: 'Glúteo', opts: [o('Coice na polia', ['polia'], 'Tornozeleira na polia baixa, perna estendida para trás.'), o('Máquina de glúteo (coice)', ['gluteo'], 'Sem arquear a lombar.'), o('Coice com caneleira', ['elastico'], 'Em quatro apoios.'), o('Coice em quatro apoios', [], 'Pausa de 1 s em cima.')] },
  bulgaro: { g: 'Quadríceps e glúteo', opts: [o('Agachamento búlgaro com halteres', ['halter', 'banco'], 'Tronco levemente à frente pega mais glúteo.'), o('Agachamento búlgaro no smith', ['smith', 'banco'], 'Barra guiada, mais estável.'), o('Agachamento búlgaro (peso do corpo)', [], 'Pé de trás num degrau ou cadeira.')] },
  puxada: { g: 'Costas', opts: [o('Puxada frente aberta', ['puxador'], 'Puxe a barra ao peito, cotovelos para baixo.'), o('Barra fixa', ['paralela'], 'Assistida com elástico se precisar.'), o('Remada curvada com halteres', ['halter'], 'Tronco inclinado, puxe ao quadril.'), o('Remada com elástico', ['elastico'], 'Escápulas juntas no final.')] },
  puxadaNeutra: { g: 'Costas', opts: [o('Puxada pegada neutra', ['puxador'], 'Puxe ao peito, peito estufado.'), o('Pulldown na polia alta', ['polia'], 'Braço estendido, puxe até a coxa.'), o('Pullover com halter', ['halter', 'banco'], 'Cotovelo levemente dobrado.'), o('Barra fixa supinada', ['paralela'], 'Palmas para você.')] },
  supino: { g: 'Peito', opts: [o('Supino reto com barra', ['barra', 'banco'], 'Escápulas presas, barra desce até o meio do peito.'), o('Supino reto com halteres', ['halter', 'banco'], 'Desça até o halter ficar na linha do peito.'), o('Supino máquina', ['supmaq'], 'Empurre sem tirar as costas do encosto.'), o('Supino no smith', ['smith', 'banco'], 'Barra guiada.'), o('Flexão de braço', [], 'Corpo em linha; se precisar, joelhos no chão.')] },
  supinoHalter: { g: 'Peito', opts: [o('Supino reto com halteres', ['halter', 'banco'], 'Amplitude completa, controle na descida.'), o('Supino máquina', ['supmaq'], 'Encosto ajustado na altura do peito.'), o('Supino reto com barra', ['barra', 'banco'], 'Escápulas presas.'), o('Flexão de braço', [], 'Corpo em linha.')] },
  supinoInc: { g: 'Peito superior', opts: [o('Supino inclinado com halteres', ['halter', 'banco'], 'Banco a 30°, cotovelos a 45°.'), o('Supino inclinado no smith', ['smith', 'banco'], 'Banco a 30°.'), o('Supino inclinado com barra', ['barra', 'banco'], 'Barra desce na parte de cima do peito.'), o('Supino máquina', ['supmaq'], 'Assento mais baixo pega mais peito superior.'), o('Flexão com pés elevados', [], 'Pés num banco ou degrau.')] },
  crucifixo: { g: 'Peito', opts: [o('Voador (peck deck)', ['voador'], 'Cotovelos levemente dobrados, aperte 1 s no meio.'), o('Crucifixo na polia (crossover)', ['polia'], 'Mãos se encontram na altura do peito.'), o('Crucifixo com halteres', ['halter', 'banco'], 'Desça até sentir alongar, sem forçar o ombro.'), o('Flexão aberta', [], 'Mãos mais abertas que o ombro.')] },
  remada: { g: 'Costas', opts: [o('Remada sentada na máquina', ['remada'], 'Peito apoiado, puxe com os cotovelos.'), o('Remada baixa na polia', ['polia'], 'Tronco firme, escápulas juntas no final.'), o('Remada unilateral com halter', ['halter', 'banco'], 'Joelho e mão no banco, puxe ao quadril.'), o('Remada com elástico', ['elastico'], 'Segure 1 s no final.'), o('Remada invertida na mesa', [], 'Corpo reto, puxe o peito à borda.')] },
  remadaCurvada: { g: 'Costas', opts: [o('Remada curvada com barra', ['barra'], 'Tronco a 45°, barra no umbigo.'), o('Remada no smith', ['smith'], 'Tronco inclinado, barra guiada.'), o('Remada sentada na máquina', ['remada'], 'Peito apoiado.'), o('Remada unilateral com halter', ['halter', 'banco'], 'Puxe ao quadril.')] },
  remadaUni: { g: 'Costas', opts: [o('Remada unilateral com halter', ['halter', 'banco'], 'Puxe ao quadril, sem girar o tronco.'), o('Remada unilateral na polia', ['polia'], 'Polia baixa, um braço.'), o('Remada sentada na máquina', ['remada'], 'Um braço de cada vez.'), o('Remada invertida na mesa', [], 'Corpo reto.')] },
  desenv: { g: 'Ombros', opts: [o('Desenvolvimento com halteres', ['halter', 'banco'], 'Sentado, halteres sobem até quase encostar.'), o('Desenvolvimento no smith', ['smith', 'banco'], 'Barra desce até o queixo.'), o('Desenvolvimento com barra em pé', ['barra'], 'Abdômen travado, sem arquear a lombar.'), o('Flexão pike', [], 'Quadril alto, cabeça desce entre as mãos.')] },
  elevLat: { g: 'Ombro lateral', opts: [o('Elevação lateral com halteres', ['halter'], 'Até a linha do ombro, cotovelo levemente dobrado.'), o('Elevação lateral na polia', ['polia'], 'Um braço por vez, cabo cruzando o corpo.'), o('Elevação lateral com elástico', ['elastico'], 'Controle na descida.')] },
  facepull: { g: 'Ombro posterior', opts: [o('Face pull na polia', ['polia'], 'Corda na altura do rosto, abra os cotovelos.'), o('Crucifixo invertido com halteres', ['halter'], 'Tronco inclinado, braços abrem para os lados.'), o('Voador invertido', ['voador'], 'Peito no encosto, braços abrem para trás.'), o('Face pull com elástico', ['elastico'], 'Puxe ao rosto.')] },
  triceps: { g: 'Tríceps', opts: [o('Tríceps na polia com corda', ['polia'], 'Cotovelos colados, abra a corda no final.'), o('Tríceps francês com halter', ['halter'], 'Cotovelos apontando para cima.'), o('Tríceps testa com barra', ['barra', 'banco'], 'Barra desce até a testa.'), o('Mergulho no banco', ['banco'], 'Cotovelos para trás.'), o('Flexão fechada', [], 'Mãos juntas embaixo do peito.')] },
  tricepsPesado: { g: 'Tríceps', opts: [o('Mergulho nas paralelas', ['paralela'], 'Tronco reto para focar tríceps.'), o('Tríceps testa com barra', ['barra', 'banco'], 'Controle na descida.'), o('Tríceps francês com halter', ['halter'], 'Desça atrás da cabeça.'), o('Tríceps na polia com barra', ['polia'], 'Carga mais alta, cotovelo fixo.'), o('Flexão fechada', [], 'Mãos juntas.')] },
  rosca: { g: 'Bíceps', opts: [o('Rosca direta com barra', ['barra'], 'Cotovelos parados, sem balançar.'), o('Rosca alternada com halteres', ['halter'], 'Gire o punho na subida.'), o('Rosca na polia', ['polia'], 'Tensão constante.'), o('Rosca com elástico', ['elastico'], 'Segure 1 s em cima.')] },
  martelo: { g: 'Bíceps e antebraço', opts: [o('Rosca martelo com halteres', ['halter'], 'Pegada neutra.'), o('Rosca martelo na polia com corda', ['polia'], 'Cotovelo parado.'), o('Rosca com elástico', ['elastico'], 'Pegada neutra.')] },
  roscaConc: { g: 'Bíceps', opts: [o('Rosca concentrada com halter', ['halter', 'banco'], 'Cotovelo apoiado na coxa, aperte em cima.'), o('Rosca na polia baixa unilateral', ['polia'], 'Um braço por vez.'), o('Rosca direta com barra', ['barra'], 'Sem balançar.')] },
  abdPolia: { g: 'Abdômen', opts: [o('Abdominal na polia (crunch)', ['polia'], 'Ajoelhado, enrole a coluna.'), o('Abdominal infra no banco', ['banco'], 'Suba o quadril, não só as pernas.'), o('Abdominal infra no chão', [], 'Lombar colada no chão.')] },
  prancha: { g: 'Core', opts: [o('Prancha', [], 'Glúteo contraído, corpo em linha.')] },
  pranchaLat: { g: 'Core', opts: [o('Prancha lateral', [], 'Quadril alto, cada lado.')] },
};

// ex: [slot, séries, reps, descanso s]
const ex = (slot, sets, reps, rest) => ({ slot, sets, reps, rest });
export const WORKOUTS = {
  // Esposa: recomposição (definição, ganhar massa magra, perder gordura)
  e4A: { n: 'Inferiores · quadríceps e glúteo', ex: [ex('agach', 4, '8–12', 120), ex('legpress', 3, '10–12', 90), ex('hipthrust', 4, '8–12', 90), ex('extensora', 3, '12–15', 60), ex('abdutora', 3, '15–20', 45), ex('panturrilha', 3, '15', 45)] },
  e4B: { n: 'Superiores · costas e peito', ex: [ex('puxada', 4, '8–12', 90), ex('supinoHalter', 3, '8–12', 90), ex('remada', 3, '10–12', 75), ex('desenv', 3, '10–12', 75), ex('elevLat', 3, '12–15', 45), ex('triceps', 3, '12', 45), ex('rosca', 3, '12', 45)] },
  e4C: { n: 'Inferiores · posterior e glúteo', ex: [ex('terra', 4, '8–10', 120), ex('flexora', 3, '10–12', 75), ex('bulgaro', 3, '10', 90), ex('kickback', 3, '12–15', 45), ex('abdutora', 3, '15–20', 45), ex('prancha', 3, '30–45 s', 45)] },
  e4D: { n: 'Superiores · ombros e core', ex: [ex('remadaUni', 3, '10', 75), ex('supinoInc', 3, '10', 90), ex('puxadaNeutra', 3, '10', 75), ex('elevLat', 4, '12–15', 45), ex('facepull', 3, '15', 45), ex('abdPolia', 3, '12–15', 45), ex('pranchaLat', 2, '30 s', 30)] },
  e3A: { n: 'Corpo todo A', ex: [ex('agach', 4, '8–12', 120), ex('supinoHalter', 3, '8–12', 90), ex('remada', 3, '10–12', 75), ex('hipthrust', 3, '10–12', 90), ex('elevLat', 3, '12–15', 45), ex('prancha', 3, '30–45 s', 45)] },
  e3B: { n: 'Corpo todo B', ex: [ex('terra', 4, '8–10', 120), ex('puxada', 3, '8–12', 90), ex('desenv', 3, '10–12', 75), ex('bulgaro', 3, '10', 90), ex('triceps', 3, '12', 45), ex('abdutora', 3, '15–20', 45)] },
  e3C: { n: 'Corpo todo C', ex: [ex('legpress', 3, '10–12', 90), ex('supinoInc', 3, '10', 90), ex('remadaUni', 3, '10', 75), ex('flexora', 3, '10–12', 75), ex('rosca', 3, '12', 45), ex('abdPolia', 3, '12–15', 45)] },
  // Pai: superiores (sem perna por padrão), recomposição em uso de Mounjaro
  pA: { n: 'Peito e tríceps', ex: [ex('supino', 4, '6–10', 120), ex('supinoInc', 3, '8–12', 90), ex('crucifixo', 3, '12', 60), ex('tricepsPesado', 3, '8–12', 90), ex('triceps', 3, '12', 60), ex('elevLat', 3, '15', 45)] },
  pB: { n: 'Costas e bíceps', ex: [ex('puxada', 4, '8–12', 90), ex('remadaCurvada', 3, '8–10', 90), ex('remadaUni', 3, '10', 75), ex('puxadaNeutra', 3, '12', 60), ex('rosca', 3, '10', 60), ex('martelo', 3, '12', 45)] },
  pC: { n: 'Ombros e braços', ex: [ex('desenv', 4, '8–10', 120), ex('elevLat', 4, '12–15', 45), ex('facepull', 3, '15', 45), ex('roscaConc', 3, '10', 60), ex('triceps', 3, '10–12', 60), ex('martelo', 3, '12', 45)] },
  pD: { n: 'Superiores completo e core', ex: [ex('supinoInc', 3, '6–8', 120), ex('puxadaNeutra', 3, '8–10', 90), ex('crucifixo', 3, '12', 60), ex('remada', 3, '10', 75), ex('elevLat', 3, '15', 45), ex('abdPolia', 3, '12', 45), ex('prancha', 3, '45 s', 45)] },
  pE: { n: 'Pernas (opcional)', ex: [ex('legpress', 3, '10–12', 90), ex('extensora', 3, '12', 60), ex('flexora', 3, '12', 60), ex('terra', 3, '10', 90), ex('panturrilha', 3, '15', 45)] },
};
export function planFor(u, cfg = {}) {
  if (u === 'esposa') return (cfg.days === 3 ? ['e3A', 'e3B', 'e3C'] : ['e4A', 'e4B', 'e4C', 'e4D']);
  return cfg.legs ? ['pA', 'pB', 'pE', 'pC', 'pD'] : ['pA', 'pB', 'pC', 'pD'];
}
export const CARDIO = {
  pai: 'Futebol segunda e quarta conta como cardio. Mais 1 a 2 vezes por semana: 30 min de esteira inclinada, ritmo em que dá para conversar.',
  esposa: '3 vezes por semana: 30 a 40 min de caminhada inclinada ou bike, depois do treino ou em dia separado. Mais 8 a 10 mil passos por dia.',
};
export const PROGRESSAO = 'Quando fizer o topo da faixa de repetições em todas as séries, com 1 ou 2 sobrando, suba a carga na próxima vez (2 a 5%).';
export function pickOption(slotId, equip, forced) {
  const sl = SLOTS[slotId]; if (!sl) return null;
  const avail = sl.opts.map((op, i) => ({ ...op, i })).filter((op) => op.eq.every((e) => equip[e]));
  if (forced !== undefined) { const f = avail.find((x) => x.i === forced); if (f) return { op: f, avail }; }
  return { op: avail[0] || { ...sl.opts[sl.opts.length - 1], i: sl.opts.length - 1 }, avail };
}
