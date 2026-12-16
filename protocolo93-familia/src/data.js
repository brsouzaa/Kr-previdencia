/* =========================================================
   Base de alimentos (valores por 100 g do alimento como é servido:
   carne e grão já cozidos). Fonte: TACO/USDA, arredondado.
   gr = grupo de porção · shop = item de compra · bf = g do item de compra por g servido
   ========================================================= */
export const FOODS = {
  frango: { n: 'Peito de frango', k: 159, p: 32, gr: 'p', shop: 'frango', bf: 1.35 },
  patinho: { n: 'Patinho moído', k: 219, p: 35.9, gr: 'p', shop: 'patinho', bf: 1.4 },
  alcatra: { n: 'Alcatra', k: 241, p: 31.9, gr: 'p', shop: 'alcatra', bf: 1.35 },
  musculo: { n: 'Músculo', k: 194, p: 31.2, gr: 'p', shop: 'musculo', bf: 1.6 },
  tilapia: { n: 'Tilápia', k: 128, p: 26.2, gr: 'p', shop: 'tilapia', bf: 1.3 },
  lombo: { n: 'Lombo suíno', k: 210, p: 35.7, gr: 'p', shop: 'lombo', bf: 1.4 },
  ovo: { n: 'Ovo', k: 143, p: 12.6, gr: 'p', shop: 'ovos', bf: 1, u: 50, un: ['ovo', 'ovos'], self: true },
  clara: { n: 'Clara', k: 52, p: 10.9, gr: 'p', shop: 'ovos', bf: 1.52, u: 33, un: ['clara', 'claras'], self: true },
  arroz: { n: 'Arroz cozido', k: 128, p: 2.5, gr: 'c', shop: 'arroz', bf: 0.34 },
  feijao: { n: 'Feijão cozido', k: 76, p: 4.8, gr: 'c', shop: 'feijao', bf: 0.4 },
  batatadoce: { n: 'Batata-doce cozida', k: 77, p: 0.6, gr: 'c', shop: 'batatadoce', bf: 1.15 },
  mandioquinha: { n: 'Mandioquinha cozida', k: 80, p: 0.9, gr: 'c', shop: 'mandioquinha', bf: 1.15 },
  mandioca: { n: 'Mandioca cozida', k: 125, p: 0.6, gr: 'c', shop: 'mandioca', bf: 1.25 },
  batata: { n: 'Batata assada', k: 85, p: 1.9, gr: 'c', shop: 'batata', bf: 1.15 },
  macarrao: { n: 'Macarrão integral cozido', k: 140, p: 5.5, gr: 'c', shop: 'macarrao', bf: 0.42 },
  cuscuz: { n: 'Cuscuz de milho', k: 113, p: 2.2, gr: 'c', shop: 'flocao', bf: 0.45 },
  tapioca: { n: 'Goma de tapioca', k: 240, p: 0.2, gr: 'c', shop: 'tapioca', bf: 1 },
  pao: { n: 'Pão integral', k: 253, p: 9.4, gr: 'c', shop: 'pao', bf: 1, u: 25, un: ['fatia', 'fatias'] },
  aveia: { n: 'Aveia em flocos', k: 394, p: 13.9, gr: 'c', shop: 'aveia', bf: 1 },
  whey: { n: 'Whey protein', k: 400, p: 80, gr: 's', shop: 'whey', bf: 1, u: 30, un: ['dose', 'doses'], step: 0.5 },
  iogurte: { n: 'Iogurte natural desnatado', k: 41, p: 3.8, gr: 'l', shop: 'iogurte', bf: 1 },
  iogurteint: { n: 'Iogurte natural integral', k: 51, p: 4.1, gr: 'l', shop: 'iogurteint', bf: 1 },
  leite: { n: 'Leite desnatado', k: 35, p: 3.4, gr: 'l', shop: 'leite', bf: 1, ml: true },
  leiteint: { n: 'Leite integral', k: 61, p: 3.2, gr: 'l', shop: 'leiteint', bf: 1, ml: true },
  minas: { n: 'Queijo minas frescal', k: 264, p: 17.4, gr: 'l', shop: 'minas', bf: 1 },
  ricota: { n: 'Ricota', k: 140, p: 12.6, gr: 'l', shop: 'ricota', bf: 1 },
  chia: { n: 'Chia', k: 486, p: 16.5, gr: 'g', shop: 'chia', bf: 1 },
  azeite: { n: 'Azeite', k: 884, p: 0, gr: 'g', shop: 'azeite', bf: 1, u: 5, un: ['col. chá', 'col. chá'], step: 0.5 },
  cocolight: { n: 'Leite de coco light', k: 100, p: 1, gr: 'g', shop: 'coco', bf: 1, ml: true },
  banana: { n: 'Banana', k: 98, p: 1.3, gr: 'f', shop: 'banana', bf: 1, u: 80, un: ['banana', 'bananas'], step: 0.5, self: true },
  maca: { n: 'Maçã', k: 56, p: 0.3, gr: 'f', shop: 'maca', bf: 1, u: 130, un: ['maçã', 'maçãs'], step: 0.5, self: true },
  mamao: { n: 'Mamão papaya', k: 40, p: 0.5, gr: 'f', shop: 'mamao', bf: 1.4 },
  morango: { n: 'Morango', k: 30, p: 0.9, gr: 'f', shop: 'morango', bf: 1.05 },
  fruta: { n: 'Fruta da estação', k: 50, p: 0.6, gr: 'f', shop: 'fruta', bf: 1.2 },
  brocolis: { n: 'Brócolis', k: 25, p: 2.1, gr: 'v', shop: 'brocolis', bf: 1.3 },
  cenoura: { n: 'Cenoura', k: 30, p: 0.8, gr: 'v', shop: 'cenoura', bf: 1.1 },
  abobrinha: { n: 'Abobrinha', k: 15, p: 1.1, gr: 'v', shop: 'abobrinha', bf: 1.05 },
  couve: { n: 'Couve refogada', k: 30, p: 2.9, gr: 'v', shop: 'couve', bf: 1.2 },
  alface: { n: 'Alface', k: 11, p: 1.3, gr: 'v', shop: 'alface', bf: 1.3 },
  tomate: { n: 'Tomate', k: 15, p: 1.1, gr: 'v', shop: 'tomate', bf: 1.05 },
  pepino: { n: 'Pepino', k: 10, p: 0.9, gr: 'v', shop: 'pepino', bf: 1.1 },
  pimentao: { n: 'Pimentão', k: 21, p: 1, gr: 'v', shop: 'pimentao', bf: 1.15 },
  cebola: { n: 'Cebola', k: 32, p: 1.1, gr: 'v', shop: 'cebola', bf: 1.1 },
  passata: { n: 'Molho de tomate caseiro', k: 30, p: 1.5, gr: 'x', shop: 'passata', bf: 1 },
  champignon: { n: 'Champignon', k: 25, p: 2, gr: 'x', shop: 'champignon', bf: 1 },
};

/* Fatores de porção por pessoa e grupo (Pai = 1). Filho de 3 anos usa a comida da família adaptada. */
export const PORTION = {
  pai: { p: 0.9, c: 1.0, v: 1, g: 1, f: 1, l: 1, s: 1, x: 1 },
  esposa: { p: 0.66, c: 0.6, v: 1, g: 0.6, f: 1, l: 0.8, s: 0.5, x: 0.8 },
  filho: { p: 0.35, c: 0.35, v: 0.5, g: 0.3, f: 0.6, l: 0.5, s: 0, x: 0.35 },
};

/* ---------- pratos de almoço e jantar (porção do Pai, peso servido) ---------- */
export const DISHES = {
  frangoArroz: { n: 'Frango grelhado com arroz, feijão e salada', it: [['frango', 160], ['arroz', 150], ['feijao', 100], ['alface', 40], ['tomate', 60], ['cenoura', 50], ['azeite', 5]] },
  tilapiaPure: { n: 'Tilápia crocante com purê de mandioquinha e brócolis', r: 'tilapia', it: [['tilapia', 200], ['aveia', 15], ['mandioquinha', 200], ['brocolis', 100], ['azeite', 5]] },
  almondegasArroz: { n: 'Almôndegas ao sugo com arroz e feijão', r: 'almondegas', it: [['patinho', 150], ['aveia', 6], ['passata', 70], ['arroz', 140], ['feijao', 100], ['abobrinha', 60], ['azeite', 3]] },
  omelete: { n: 'Omelete recheada com batata-doce e salada', it: [['ovo', 150], ['clara', 99], ['minas', 30], ['tomate', 50], ['cebola', 20], ['batatadoce', 220], ['alface', 40], ['pepino', 50], ['azeite', 5]] },
  alcatraArroz: { n: 'Bife de alcatra acebolado com arroz, feijão e salada', it: [['alcatra', 150], ['cebola', 40], ['arroz', 150], ['feijao', 100], ['alface', 40], ['tomate', 60], ['azeite', 5]] },
  frangoCurry: { n: 'Frango ao curry com iogurte, mandioquinha e cenoura', it: [['frango', 170], ['iogurte', 40], ['cebola', 20], ['mandioquinha', 200], ['cenoura', 80], ['azeite', 5]] },
  strogonoff: { n: 'Strogonoff fit com arroz e brócolis', r: 'strogonoff', it: [['frango', 160], ['ricota', 25], ['iogurte', 20], ['passata', 25], ['champignon', 25], ['cebola', 15], ['arroz', 150], ['brocolis', 100], ['azeite', 3]] },
  carneMoidaPure: { n: 'Carne moída com abobrinha e purê de batata-doce', r: 'pure', it: [['patinho', 150], ['abobrinha', 100], ['cebola', 20], ['batatadoce', 220], ['leite', 15], ['azeite', 5]] },
  musculo: { n: 'Músculo na pressão com mandioca e legumes', it: [['musculo', 160], ['mandioca', 160], ['cenoura', 70], ['abobrinha', 60], ['cebola', 25], ['tomate', 40], ['azeite', 3]] },
  cuscuzFrango: { n: 'Cuscuz com frango desfiado, ovo e salada', it: [['cuscuz', 200], ['frango', 120], ['ovo', 50], ['tomate', 60], ['cebola', 15], ['alface', 40], ['azeite', 5]] },
  frangoXadrez: { n: 'Frango xadrez com arroz', it: [['frango', 170], ['pimentao', 60], ['cebola', 40], ['cenoura', 40], ['arroz', 160], ['azeite', 5]] },
  lomboMandioquinha: { n: 'Lombo assado com mandioquinha e couve', it: [['lombo', 150], ['mandioquinha', 200], ['couve', 70], ['azeite', 5]] },
  escondidinho: { n: 'Escondidinho de patinho com mandioquinha e brócolis', r: 'pure', it: [['patinho', 150], ['mandioquinha', 220], ['minas', 20], ['leite', 20], ['passata', 30], ['brocolis', 80], ['azeite', 3]] },
  moqueca: { n: 'Moqueca leve de tilápia com arroz', it: [['tilapia', 210], ['tomate', 70], ['pimentao', 40], ['cebola', 40], ['cocolight', 30], ['azeite', 5], ['arroz', 150]] },
  frangoCurryArroz: { n: 'Frango ao curry com arroz, feijão e cenoura', it: [['frango', 160], ['iogurte', 40], ['cebola', 20], ['arroz', 140], ['feijao', 80], ['cenoura', 70], ['azeite', 5]] },
  almondegasPure: { n: 'Almôndegas ao sugo com purê de batata-doce', r: 'almondegas', it: [['patinho', 150], ['aveia', 6], ['passata', 70], ['batatadoce', 220], ['leite', 15], ['brocolis', 80], ['azeite', 3]] },
  lomboArroz: { n: 'Lombo acebolado com arroz, feijão e couve', it: [['lombo', 150], ['cebola', 40], ['arroz', 140], ['feijao', 100], ['couve', 60], ['azeite', 4]] },
  bolonhesa: { n: 'Macarrão integral à bolonhesa com salada', it: [['patinho', 140], ['passata', 100], ['cebola', 20], ['macarrao', 180], ['abobrinha', 60], ['alface', 40], ['tomate', 40], ['minas', 10]] },
  frangoBatata: { n: 'Frango grelhado com batata-doce e salada', it: [['frango', 180], ['batatadoce', 230], ['alface', 40], ['tomate', 60], ['pepino', 50], ['azeite', 6]] },
  carnePanela: { n: 'Carne de panela (músculo) com batata e cenoura', it: [['musculo', 160], ['batata', 180], ['cenoura', 80], ['cebola', 30], ['tomate', 40], ['azeite', 3]] },
  hamburguer: { n: 'Hambúrguer caseiro de patinho com batata rústica', it: [['patinho', 160], ['aveia', 6], ['cebola', 20], ['batata', 250], ['alface', 40], ['tomate', 60], ['azeite', 8]] },
  pizzaCrepioca: { n: 'Pizza de crepioca com frango, queijo e tomate', it: [['ovo', 100], ['clara', 66], ['tapioca', 40], ['frango', 100], ['minas', 40], ['passata', 40], ['tomate', 50], ['alface', 40]] },
  frangoAssado: { n: 'Frango assado com batata-doce, farofa de aveia e salada', it: [['frango', 180], ['batatadoce', 220], ['aveia', 10], ['alface', 40], ['tomate', 60], ['azeite', 8]] },
  sanduiche: { n: 'Sanduíche quente de frango com ricota e salada', it: [['pao', 75], ['frango', 130], ['ricota', 50], ['tomate', 40], ['alface', 30], ['cenoura', 40]] },
  churrasco: { n: 'Alcatra na grelha com mandioca e vinagrete', it: [['alcatra', 160], ['mandioca', 170], ['tomate', 60], ['cebola', 30], ['pimentao', 30], ['azeite', 5], ['alface', 40]] },
  omeleteForno: { n: 'Omelete de forno com legumes e mandioquinha', it: [['ovo', 150], ['clara', 99], ['abobrinha', 60], ['cenoura', 40], ['tomate', 40], ['minas', 30], ['mandioquinha', 180], ['azeite', 3]] },
};

/* ---------- café da manhã e lanche dos adultos ---------- */
export const CAFES = {
  c1: { n: 'Ovos mexidos, pão integral, queijo e banana', it: [['ovo', 150], ['clara', 66], ['pao', 50], ['minas', 30], ['banana', 80]] },
  c2: { n: 'Crepioca de queijo com mamão', it: [['ovo', 100], ['clara', 66], ['tapioca', 35], ['minas', 30], ['mamao', 150], ['leite', 150]] },
  c3: { n: 'Cuscuz com ovos e café com leite', it: [['cuscuz', 150], ['ovo', 150], ['minas', 20], ['leite', 150], ['fruta', 100]] },
  c4: { n: 'Omelete de tomate, pão integral e mamão', it: [['ovo', 150], ['clara', 66], ['tomate', 40], ['pao', 50], ['minas', 20], ['mamao', 150]] },
  c5: { n: 'Tapioca de frango com queijo e café com leite', it: [['tapioca', 60], ['frango', 70], ['minas', 30], ['leite', 200], ['banana', 80]] },
  c6: { n: 'Panqueca de aveia com banana e iogurte', it: [['ovo', 100], ['clara', 66], ['aveia', 40], ['banana', 80], ['iogurte', 120], ['morango', 60]] },
};
export const LANCHES = {
  s1: { n: 'Iogurte com whey, aveia, chia e morango', it: [['iogurte', 170], ['whey', 30], ['aveia', 30], ['chia', 15], ['morango', 100]] },
  s2: { n: 'Shake de whey com banana e aveia', it: [['leite', 300], ['whey', 30], ['banana', 80], ['aveia', 30]] },
  s3: { n: 'Sanduíche de frango com ricota e maçã', it: [['pao', 50], ['frango', 80], ['ricota', 40], ['tomate', 30], ['maca', 130]] },
  s4: { n: 'Panqueca de banana com whey', it: [['ovo', 100], ['whey', 30], ['banana', 80], ['aveia', 20], ['chia', 10]] },
  s5: { n: 'Pão integral com ovos cozidos e iogurte', it: [['pao', 50], ['ovo', 100], ['iogurte', 170], ['fruta', 100]] },
};

/* Ceia proteica dos adultos: distribui a proteína em 5 refeições menores (ajuda com a saciedade do Mounjaro) */
export const CEIAS = {
  e1: { n: 'Iogurte natural com ½ dose de whey e canela', it: [['iogurte', 170], ['whey', 15]] },
  e2: { n: 'Leite batido com whey', it: [['leite', 200], ['whey', 30]] },
  e3: { n: 'Ovos cozidos com tomate', it: [['ovo', 100], ['clara', 66], ['tomate', 50]] },
};
export const CEIA_SEQ = ['e1', 'e2', 'e3'];

/* ---------- filho de 3 anos (quantidades fixas, em casa) ---------- */
export const KID_CAFES = {
  k1: { n: 'Leite, pão com queijo e banana', it: [['leiteint', 200], ['pao', 25], ['minas', 15], ['banana', 40]] },
  k2: { n: 'Mingau de aveia com banana', it: [['leiteint', 200], ['aveia', 20], ['banana', 40]] },
  k3: { n: 'Panquequinha de banana e aveia com leite', it: [['ovo', 50], ['banana', 40], ['aveia', 15], ['leiteint', 150]] },
  k4: { n: 'Cuscuz com ovo mexido e leite', it: [['cuscuz', 60], ['ovo', 50], ['leiteint', 150]] },
  k5: { n: 'Pão de queijo de frigideira, leite e mamão', it: [['tapioca', 20], ['ovo', 50], ['minas', 15], ['leiteint', 150], ['mamao', 60]] },
};
export const KID_LANCHES = {
  l1: { n: 'Iogurte natural com morango picado', it: [['iogurteint', 120], ['morango', 60]] },
  l2: { n: 'Vitamina de banana com aveia', it: [['leiteint', 150], ['banana', 40], ['aveia', 10]] },
  l3: { n: 'Bolinho de banana e aveia com maçã', it: [['banana', 40], ['aveia', 15], ['ovo', 25], ['maca', 65]] },
  l4: { n: 'Pão com queijo e mamão', it: [['pao', 25], ['minas', 15], ['mamao', 80]] },
  l5: { n: 'Cubinhos de queijo com fruta da estação', it: [['minas', 20], ['fruta', 90]] },
};
export const KID_CEIA = { n: 'Leite morno', it: [['leiteint', 150]] };

/* Rodízio: pares almoço|jantar sem repetir proteína no mesmo dia */
export const WEEKDAY_PAIRS = [
  ['frangoArroz', 'tilapiaPure'],
  ['almondegasArroz', 'omelete'],
  ['alcatraArroz', 'frangoCurry'],
  ['strogonoff', 'carneMoidaPure'],
  ['musculo', 'cuscuzFrango'],
  ['frangoXadrez', 'lomboMandioquinha'],
  ['escondidinho', 'moqueca'],
  ['frangoCurryArroz', 'almondegasPure'],
  ['lomboArroz', 'frangoBatata'],
  ['bolonhesa', 'omeleteForno'],
  ['moqueca', 'carnePanela'],
];
export const WEEKEND_PAIRS = [
  ['hamburguer', 'cuscuzFrango'],
  ['frangoAssado', 'pizzaCrepioca'],
  ['churrasco', 'sanduiche'],
  ['bolonhesa', 'omeleteForno'],
];
export const CAFE_WEEK = ['c1', 'c2', 'c3', 'c4', 'c5'];
export const CAFE_WEEKEND = ['c6', 'c5'];
export const LANCHE_WEEK = ['s1', 's2', 's3', 's1', 's4'];
export const LANCHE_WEEKEND = ['s5', 's2'];
export const KID_CAFE_SEQ = ['k1', 'k2', 'k3', 'k4', 'k5'];
export const KID_LANCHE_SEQ = ['l1', 'l2', 'l3', 'l4', 'l5'];

/* ---------- itens de compra (ordem = caminho no mercado) ---------- */
export const CATS = [
  { id: 'horti', name: 'Hortifrúti', icon: 'Carrot' },
  { id: 'padaria', name: 'Padaria', icon: 'Sandwich' },
  { id: 'acougue', name: 'Açougue e peixaria', icon: 'Beef' },
  { id: 'frios', name: 'Laticínios e ovos', icon: 'Egg' },
  { id: 'mercearia', name: 'Mercearia', icon: 'Wheat' },
  { id: 'suple', name: 'Suplementos', icon: 'Pill' },
];
// t: kg | pack | un | L · freq: mes (compra grande, estoca/congela) | sem (feira da semana, perecível)
export const SHOP_ITEMS = {
  frango: { n: 'Peito de frango', c: 'acougue', t: 'kg', step: 0.5, freq: 'mes', m: 1.03 },
  patinho: { n: 'Patinho moído', c: 'acougue', t: 'kg', step: 0.5, freq: 'mes', m: 1.03 },
  alcatra: { n: 'Alcatra', c: 'acougue', t: 'kg', step: 0.5, freq: 'mes', m: 1.03 },
  musculo: { n: 'Músculo', c: 'acougue', t: 'kg', step: 0.5, freq: 'mes', m: 1.03 },
  tilapia: { n: 'Filé de tilápia', c: 'acougue', t: 'kg', step: 0.5, freq: 'mes', m: 1.03 },
  lombo: { n: 'Lombo suíno', c: 'acougue', t: 'kg', step: 0.5, freq: 'mes', m: 1.03 },
  ovos: { n: 'Ovos', c: 'frios', t: 'eggs', freq: 'sem' },
  iogurte: { n: 'Iogurte natural desnatado', c: 'frios', t: 'pack', pack: 900, label: ['pote de 900 g', 'potes de 900 g'], freq: 'sem' },
  iogurteint: { n: 'Iogurte natural integral (filho)', c: 'frios', t: 'pack', pack: 170, label: ['potinho de 170 g', 'potinhos de 170 g'], freq: 'sem' },
  leite: { n: 'Leite desnatado', c: 'frios', t: 'L', freq: 'mes' },
  leiteint: { n: 'Leite integral (filho)', c: 'frios', t: 'L', freq: 'mes' },
  minas: { n: 'Queijo minas frescal', c: 'frios', t: 'kg', step: 0.25, freq: 'sem' },
  ricota: { n: 'Ricota fresca', c: 'frios', t: 'kg', step: 0.25, freq: 'sem' },
  pao: { n: 'Pão integral de forma', c: 'padaria', t: 'pack', pack: 500, label: ['pacote de 500 g', 'pacotes de 500 g'], freq: 'sem' },
  arroz: { n: 'Arroz', c: 'mercearia', t: 'kg', step: 1, freq: 'mes' },
  feijao: { n: 'Feijão carioca', c: 'mercearia', t: 'kg', step: 1, freq: 'mes' },
  aveia: { n: 'Aveia em flocos', c: 'mercearia', t: 'pack', pack: 500, label: ['pacote de 500 g', 'pacotes de 500 g'], freq: 'mes' },
  macarrao: { n: 'Macarrão integral', c: 'mercearia', t: 'pack', pack: 500, label: ['pacote de 500 g', 'pacotes de 500 g'], freq: 'mes' },
  flocao: { n: 'Flocão de milho (cuscuz)', c: 'mercearia', t: 'pack', pack: 500, label: ['pacote de 500 g', 'pacotes de 500 g'], freq: 'mes' },
  tapioca: { n: 'Goma de tapioca', c: 'mercearia', t: 'pack', pack: 500, label: ['pacote de 500 g', 'pacotes de 500 g'], freq: 'mes' },
  chia: { n: 'Chia', c: 'mercearia', t: 'pack', pack: 200, label: ['pacote de 200 g', 'pacotes de 200 g'], freq: 'mes' },
  passata: { n: 'Passata de tomate sem açúcar', c: 'mercearia', t: 'pack', pack: 680, label: ['vidro de 680 g', 'vidros de 680 g'], freq: 'mes' },
  champignon: { n: 'Champignon fatiado', c: 'mercearia', t: 'pack', pack: 100, label: ['vidro (100 g drenado)', 'vidros (100 g drenado)'], freq: 'mes' },
  coco: { n: 'Leite de coco light', c: 'mercearia', t: 'pack', pack: 200, label: ['vidro de 200 ml', 'vidros de 200 ml'], freq: 'mes' },
  azeite: { n: 'Azeite extra virgem', c: 'mercearia', t: 'pack', pack: 500, label: ['garrafa de 500 ml', 'garrafas de 500 ml'], freq: 'mes' },
  whey: { n: 'Whey protein', c: 'suple', t: 'pack', pack: 900, label: ['pote de 900 g', 'potes de 900 g'], freq: 'mes' },
  creatina: { n: 'Creatina monohidratada', c: 'suple', t: 'pack', pack: 300, label: ['pote de 300 g', 'potes de 300 g'], freq: 'mes' },
  banana: { n: 'Banana', c: 'horti', t: 'un', unitG: 80, freq: 'sem' },
  maca: { n: 'Maçã', c: 'horti', t: 'un', unitG: 130, freq: 'sem' },
  mamao: { n: 'Mamão papaya', c: 'horti', t: 'un', unitG: 450, freq: 'sem' },
  morango: { n: 'Morango', c: 'horti', t: 'pack', pack: 250, label: ['bandeja de 250 g', 'bandejas de 250 g'], freq: 'sem' },
  fruta: { n: 'Fruta da estação (laranja, uva, manga)', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  batatadoce: { n: 'Batata-doce', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  mandioquinha: { n: 'Mandioquinha', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  mandioca: { n: 'Mandioca (ou congelada)', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  batata: { n: 'Batata inglesa', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  brocolis: { n: 'Brócolis', c: 'horti', t: 'un', unitG: 350, unitName: ['maço', 'maços'], freq: 'sem' },
  cenoura: { n: 'Cenoura', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  abobrinha: { n: 'Abobrinha', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  couve: { n: 'Couve', c: 'horti', t: 'un', unitG: 200, unitName: ['maço', 'maços'], freq: 'sem' },
  alface: { n: 'Alface', c: 'horti', t: 'un', unitG: 200, unitName: ['pé', 'pés'], freq: 'sem' },
  tomate: { n: 'Tomate', c: 'horti', t: 'kg', step: 0.5, freq: 'sem' },
  pepino: { n: 'Pepino', c: 'horti', t: 'un', unitG: 250, freq: 'sem' },
  pimentao: { n: 'Pimentão', c: 'horti', t: 'un', unitG: 150, freq: 'sem' },
  cebola: { n: 'Cebola', c: 'horti', t: 'kg', step: 0.5, freq: 'sem', base: 300 },
};
// Itens fixos que não entram nas porções (temperos e básicos), por semana ou por mês
export const STAPLES = [
  { id: 'alho', n: 'Alho', c: 'horti', q: '200 g', freq: 'sem' },
  { id: 'limao', n: 'Limão', c: 'horti', q: '1 kg', freq: 'sem' },
  { id: 'cheiro', n: 'Cheiro-verde e cebolinha', c: 'horti', q: '2 maços', freq: 'sem' },
  { id: 'cafe', n: 'Café em pó', c: 'mercearia', q: '1 kg', freq: 'mes' },
  { id: 'temperos', n: 'Temperos secos: cúrcuma, páprica, curry, orégano, noz-moscada, pimenta', c: 'mercearia', q: '1 de cada', freq: 'mes' },
  { id: 'sal', n: 'Sal e mostarda', c: 'mercearia', q: '1 de cada', freq: 'mes' },
  { id: 'saquinhos', n: 'Saquinhos de congelamento (porcionar carnes)', c: 'mercearia', q: '1 rolo', freq: 'mes' },
];

/* ---------- receitas ---------- */
export const RECIPES = [
  {
    id: 'strogonoff', name: 'Strogonoff Fit Cremoso', tag: 'Zero creme de leite', yield: '4 porções', time: '30 min',
    macros: { kcal: 400, prot: 52, carb: 11, fat: 12 },
    ingredients: ['800 g de peito de frango em cubos', '1 cebola média picada', '3 dentes de alho picados', '1 col. sopa de azeite', '200 g de champignon fatiado', '200 g de passata de tomate sem açúcar', '1 col. sopa de mostarda', '1 col. chá de páprica defumada', '200 g de ricota fresca', '170 g de iogurte natural desnatado', 'Sal, pimenta-do-reino e cheiro-verde'],
    steps: [
      { t: 'Bata a ricota com o iogurte no liquidificador até virar um creme liso. Reserve.' },
      { t: 'Tempere o frango com sal, pimenta e páprica.' },
      { t: 'Aqueça o azeite e doure o frango em fogo alto, em 2 levas, para não soltar água.', min: 8 },
      { t: 'Junte cebola e alho e refogue até murchar.', min: 3 },
      { t: 'Adicione champignon, passata e mostarda. Tampe e cozinhe em fogo baixo.', min: 10 },
      { t: 'Desligue o fogo, espere 1 minuto e misture o creme de ricota. Não volte a ferver, senão o iogurte talha.', min: 1 },
      { t: 'Finalize com cheiro-verde. Sirva com arroz e brócolis.' },
    ],
  },
  {
    id: 'almondegas', name: 'Almôndegas de Patinho ao Sugo', tag: 'AirFryer ou forno', yield: '4 porções (~20 un.)', time: '35 min',
    macros: { kcal: 360, prot: 48, carb: 14, fat: 11 },
    ingredients: ['800 g de patinho moído', '1 ovo', '30 g de aveia em flocos finos', '1 cebola pequena ralada', '2 dentes de alho amassados', '2 col. sopa de cheiro-verde', '1 col. chá de sal e pimenta-do-reino', '500 g de passata de tomate sem açúcar', 'Orégano e folhas de manjericão'],
    steps: [
      { t: 'Misture patinho, ovo, aveia, cebola, alho, cheiro-verde, sal e pimenta. Sove só até agregar.' },
      { t: 'Com as mãos úmidas, modele cerca de 20 bolinhas de 45 g. Para o filho, faça algumas menores.' },
      { t: 'Pré-aqueça a AirFryer a 200 °C.', min: 3 },
      { t: 'Asse a 200 °C sem amontoar, virando na metade. No forno: 220 °C por 20 min.', min: 12 },
      { t: 'Aqueça a passata com orégano e uma pitada de sal.', min: 5 },
      { t: 'Junte as almôndegas ao molho e cozinhe tampado em fogo baixo. Finalize com manjericão.', min: 5 },
    ],
  },
  {
    id: 'tilapia', name: 'Tilápia Crocante na AirFryer', tag: 'Farinha de aveia e cúrcuma', yield: '4 porções', time: '25 min',
    macros: { kcal: 320, prot: 46, carb: 13, fat: 9 },
    ingredients: ['800 g de filé de tilápia', 'Suco de 1 limão', '1 col. chá de sal e pimenta', '2 ovos batidos', '80 g de farinha de aveia (aveia batida no liquidificador)', '1 col. chá de cúrcuma', '1 col. chá de páprica defumada', '½ col. chá de alho em pó', 'Azeite em spray (ou 1 col. chá)'],
    steps: [
      { t: 'Seque bem os filés com papel-toalha e tempere com limão, sal e pimenta. Deixe descansar.', min: 10 },
      { t: 'Misture farinha de aveia, cúrcuma, páprica e alho em pó num prato.' },
      { t: 'Passe cada filé no ovo e depois na farinha, pressionando para grudar.' },
      { t: 'Borrife azeite dos dois lados e pré-aqueça a AirFryer a 200 °C.', min: 3 },
      { t: 'Asse a 200 °C sem empilhar, virando na metade. Mais 2 a 3 min se quiser mais dourado. Para o filho, confira se não ficou espinha.', min: 12 },
      { t: 'Sirva com limão, purê rústico e legumes.' },
    ],
  },
  {
    id: 'pure', name: 'Purê Rústico de Batata-Doce / Mandioquinha', tag: 'Acompanhamento', yield: '4 porções', time: '30 min',
    macros: { kcal: 210, prot: 4, carb: 41, fat: 4 },
    ingredients: ['800 g de batata-doce ou mandioquinha (ou metade de cada)', '100 ml de leite desnatado quente', '1 col. sopa de azeite', '1 dente de alho picado', 'Sal e noz-moscada', 'Cebolinha picada'],
    steps: [
      { t: 'Descasque, corte em cubos de 3 cm e cozinhe em água com sal até ficar macio. Mandioquinha: 12 min.', min: 15 },
      { t: 'Escorra bem e volte à panela em fogo baixo para secar o excesso de água.', min: 1 },
      { t: 'Doure o alho no azeite em outra panela.', min: 1 },
      { t: 'Amasse com garfo, deixando pedaços, juntando o leite aos poucos. A porção do filho pode ficar mais lisinha.' },
      { t: 'Acerte sal e noz-moscada e finalize com cebolinha.' },
    ],
  },
];
export const TIMER_PRESETS = [3, 5, 8, 10, 12, 15, 20, 30];

/* ---------- usuários padrão ---------- */
export const DEFAULT_USERS = {
  pai: {
    name: 'Pai', kid: false, kcal: 2200, kcalMin: 2100, kcalMax: 2300, prot: 180, protKg: 1.8, water: 4000, creatina: 10,
    startKg: 100, goalKg: 93, heightM: 1.93, pace: 0.7,
    checks: [
      { id: 'creatina', label: '10 g de creatina' }, { id: 'whey', label: 'Whey protein (1 a 2 doses)' },
      { id: 'forca', label: 'Treino de força' }, { id: 'cardio', label: 'Cardio 30 min' }, { id: 'fibras', label: '25 a 30 g de fibras' },
    ],
  },
  esposa: {
    name: 'Esposa', kid: false, kcal: 1500, kcalMin: 1400, kcalMax: 1600, prot: 120, protKg: 1.6, water: 2500, creatina: 0,
    startKg: null, goalKg: null, heightM: null, pace: 0.5,
    checks: [
      { id: 'treino', label: 'Treino de força' }, { id: 'caminhada', label: 'Caminhada ou cardio 30 min' },
      { id: 'whey', label: 'Whey (½ dose)' }, { id: 'fibras', label: '25 g de fibras' },
    ],
  },
  filho: {
    name: 'Filho', kid: true, water: 800,
    checks: [
      { id: 'fruta', label: 'Comeu fruta' }, { id: 'legume', label: 'Comeu legume no jantar' },
      { id: 'leite', label: '2 porções de leite ou iogurte' }, { id: 'dentes', label: 'Escovou os dentes antes de dormir' },
    ],
  },
};
export const USER_ORDER = ['pai', 'esposa', 'filho'];

export const PHASES = [
  {
    id: 1, from: 1, to: 8, name: 'Adaptação e perda', kcal: '2.100 – 2.300 kcal/dia', goal: 'Perder 0,6 a 0,8 kg por semana rumo a 93 kg', color: '#34d399',
    points: ['Proteína de 1,8 g/kg todos os dias, mesmo com pouco apetite', 'Força 4 a 5× por semana: é o que segura a massa magra', 'Cardio 3 a 4× por semana', 'Pesagem 1× por semana: mesmo dia, em jejum, após o banheiro', '2 semanas seguidas sem queda: levar ao médico antes de cortar mais calorias'],
  },
  {
    id: 2, from: 9, to: 12, name: 'Estabilização', kcal: 'Ajuste gradual a partir de 2.300 kcal', goal: 'Segurar 93 kg (± 1 kg)', color: '#22d3ee',
    points: ['Subir calorias aos poucos enquanto o peso segurar', 'Manter proteína e treino de força', 'Decidir pela média de 2 a 3 pesagens, não por um dia isolado'],
  },
  {
    id: 3, from: 13, to: 16, name: 'Transição / desmame', kcal: '2.500 – 2.700 kcal/dia', goal: 'Aumento calórico controlado, sem efeito rebote', color: '#38bdf8',
    points: ['Aumento controlado até 2.500 – 2.700 kcal', 'Alerta: passou de 94,5 kg, reavaliar com o médico', 'Qualquer mudança de medicação só com o médico'],
  },
];

export const T0 = { weeks: 16 };
