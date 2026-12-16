import {
  FOODS, PORTION, DISHES, CAFES, LANCHES, KID_CAFES, KID_LANCHES, KID_CEIA, WEEKDAY_PAIRS, WEEKEND_PAIRS,
  CAFE_WEEK, CAFE_WEEKEND, LANCHE_WEEK, LANCHE_WEEKEND, KID_CAFE_SEQ, KID_LANCHE_SEQ, SHOP_ITEMS, STAPLES, CATS, CEIAS, CEIA_SEQ,
} from './data.js';

const pad = (n) => String(n).padStart(2, '0');
export const parseLocal = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => { const d = parseLocal(s); d.setDate(d.getDate() + n); return toStr(d); };
export const daysBetween = (a, b) => Math.round((parseLocal(b) - parseLocal(a)) / 86400000);
const nfx = (n, d = 0) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export const frac = (n) => {
  const w = Math.floor(n + 1e-9); const h = n - w > 0.25;
  if (!w) return h ? '½' : '0';
  return h ? `${w}½` : String(w);
};

const ORDER = ['p', 's', 'l', 'v', 'c', 'x', 'f', 'g'];
/* escala e arredonda os itens de uma refeição para uma pessoa */
export function portion(items, userId, own = false) {
  const fac = PORTION[userId] || PORTION.pai;
  const out = [];
  items.forEach(([fid, base]) => {
    const f = FOODS[fid]; if (!f) return;
    const raw = own ? base : base * (fac[f.gr] ?? 1);
    if (raw <= 0) return;
    let g;
    if (f.u) {
      const st = f.step || 1;
      const n = Math.max(st, Math.round(raw / f.u / st) * st);
      g = n * f.u;
    } else if (raw < 30) g = Math.max(5, Math.round(raw / 5) * 5);
    else g = Math.round(raw / 10) * 10;
    out.push({ f: fid, g });
  });
  return out.sort((a, b) => ORDER.indexOf(FOODS[a.f].gr) - ORDER.indexOf(FOODS[b.f].gr));
}
export const macros = (items) => items.reduce((a, { f, g }) => {
  const x = FOODS[f]; a.kcal += (x.k * g) / 100; a.prot += (x.p * g) / 100; return a;
}, { kcal: 0, prot: 0 });

export function label({ f, g }) {
  const x = FOODS[f];
  if (x.u) {
    const n = g / x.u; const word = x.un[n > 1 ? 1 : 0];
    if (x.self) return `${frac(n)} ${word}`;
    return `${frac(n)} ${word} de ${x.n.toLowerCase()}`;
  }
  return `${g} ${x.ml ? 'ml' : 'g'} de ${x.n.toLowerCase()}`;
}

/* ---------- cardápio de 30 dias ---------- */
export function buildMenu() {
  const days = []; let wk = 0; let we = 0; let wkCafe = 0; let weCafe = 0;
  for (let i = 0; i < 30; i += 1) {
    const especial = i % 7 >= 5;
    let pair; let cafe; let lanche;
    if (especial) {
      pair = WEEKEND_PAIRS[we % WEEKEND_PAIRS.length]; cafe = CAFE_WEEKEND[weCafe % 2]; lanche = LANCHE_WEEKEND[weCafe % 2]; we += 1; weCafe += 1;
    } else {
      pair = WEEKDAY_PAIRS[wk % WEEKDAY_PAIRS.length]; cafe = CAFE_WEEK[wkCafe % 5]; lanche = LANCHE_WEEK[wkCafe % 5]; wk += 1; wkCafe += 1;
    }
    days.push({ i, n: i + 1, especial, weekend: especial, almoco: pair[0], jantar: pair[1], cafe, lanche, ceia: CEIA_SEQ[i % 3], kCafe: KID_CAFE_SEQ[i % 5], kLanche: KID_LANCHE_SEQ[(i + 2) % 5] });
  }
  return days;
}
export const menuDayIndex = (start, date) => ((daysBetween(start, date) % 30) + 30) % 30;

export function mealsFor(day, userId, school = !day.especial) {
  const mk = (id, name, time, src, own, extra = {}) => {
    const it = portion(src.it, userId, own); const m = macros(it);
    return { id, name, time, dish: src.n, items: it, kcal: Math.round(m.kcal), prot: Math.round(m.prot), recipe: src.r, ...extra };
  };
  if (userId === 'filho') {
    const home = !school;
    const out = [];
    if (home) {
      out.push(mk('cafe', 'Café da manhã', '08:00', KID_CAFES[day.kCafe], true));
      out.push(mk('almoco', 'Almoço', '12:30', DISHES[day.almoco], false, { hint: 'Comida da família, picadinha e sem pimenta' }));
    } else out.push({ id: 'escola', name: 'Escola', time: '07:00', dish: 'Café da manhã e almoço na escola', items: [], kcal: 0, prot: 0, school: true });
    out.push(mk('lanche', home ? 'Lanche da tarde' : 'Lanche ao chegar', home ? '16:00' : '17:30', KID_LANCHES[day.kLanche], true));
    out.push(mk('jantar', 'Jantar', '19:30', DISHES[day.jantar], false, { hint: 'Comida da família, picadinha e sem pimenta' }));
    out.push(mk('ceia', 'Ceia', '20:30', KID_CEIA, true));
    return out;
  }
  return [
    mk('cafe', 'Café da manhã', '07:00', CAFES[day.cafe], false),
    mk('almoco', 'Almoço', '12:30', DISHES[day.almoco], false),
    mk('lanche', userId === 'pai' ? 'Lanche / Pós-treino' : 'Lanche da tarde', '16:30', LANCHES[day.lanche], false),
    mk('jantar', 'Jantar', '19:30', DISHES[day.jantar], false),
    mk('ceia', 'Ceia proteica', '21:30', CEIAS[day.ceia], false),
  ];
}

/* ---------- lista de compras calculada ---------- */
export const WEEK_RANGES = [[0, 6], [7, 13], [14, 20], [21, 29]];
export function shopping(menu, users, mode) {
  // mode: 'mes' | 'total' | 's0'..'s3'
  const isWeek = mode[0] === 's';
  const [a, b] = isWeek ? WEEK_RANGES[Number(mode.slice(1))] : [0, 29];
  const want = (freq) => (mode === 'total' ? true : isWeek ? freq === 'sem' : freq === 'mes');
  const acc = {}; const uses = {};
  for (let i = a; i <= b; i += 1) {
    ['pai', 'esposa', 'filho'].forEach((u) => {
      mealsFor(menu[i], u).forEach((m) => m.items.forEach(({ f, g }) => {
        const x = FOODS[f]; const id = x.shop;
        acc[id] = (acc[id] || 0) + g * x.bf; uses[id] = (uses[id] || 0) + 1;
      }));
    });
  }
  const nDays = b - a + 1;
  acc.cebola = (acc.cebola || 0) + (SHOP_ITEMS.cebola.base * nDays) / 7;
  const cre = ['pai', 'esposa'].reduce((s, u) => s + (Number(users[u]?.creatina) || 0), 0) * nDays;
  if (cre) { acc.creatina = cre; uses.creatina = nDays; }
  const rows = [];
  Object.entries(acc).forEach(([id, g]) => {
    const it = SHOP_ITEMS[id]; if (!it || !want(it.freq)) return;
    rows.push({ id, n: it.n, c: it.c, g, q: qty(it, g), note: note(id, it, g, uses[id], nDays) });
  });
  STAPLES.forEach((s) => { if (want(s.freq)) rows.push({ id: s.id, n: s.n, c: s.c, q: s.q, note: s.freq === 'sem' && !isWeek ? 'por semana' : '' }); });
  return CATS.map((c) => ({ ...c, items: rows.filter((r) => r.c === c.id).sort((x, y) => x.n.localeCompare(y.n, 'pt-BR')) })).filter((c) => c.items.length);
}
function qty(it, g0) {
  const g = g0 * (it.m || 1);
  if (it.t === 'kg') { const v = Math.max(it.step, Math.ceil(g / 1000 / it.step - 1e-9) * it.step); return `${nfx(v, it.step < 1 ? (it.step === 0.25 ? 2 : 1) : 0).replace(/,50$/, ',5').replace(/,0+$/, '')} kg`; }
  if (it.t === 'pack') { const n = Math.max(1, Math.ceil(g / it.pack - 1e-9)); return `${n} ${it.label[n > 1 ? 1 : 0]}`; }
  if (it.t === 'un') { const n = Math.max(1, Math.ceil(g / it.unitG - 1e-9)); return `${n} ${it.unitName ? it.unitName[n > 1 ? 1 : 0] : 'un.'}`; }
  if (it.t === 'L') { const n = Math.max(1, Math.ceil(g / 1000 - 1e-9)); return `${n} L`; }
  if (it.t === 'eggs') { const n = Math.ceil(g / 50 - 1e-9); if (n > 60) { const b = Math.ceil(n / 30); return `${b} bandejas de 30`; } const dz = Math.ceil(n / 12); return `${dz} ${dz > 1 ? 'dúzias' : 'dúzia'}`; }
  return '';
}
function note(id, it, g, uses, nDays) {
  if (id === 'ovos') return `${Math.ceil(g / 50)} ovos no período · ${uses} usos`;
  if (id === 'creatina') return `${Math.round(g / nDays)} g/dia somando a família × ${nDays} dias = ${Math.round(g)} g`;
  if (id === 'cebola') return 'Pratos + temperos do dia a dia';
  if (it.t === 'kg' || it.t === 'L') return `${nfx(g / 1000, 1)} ${it.t === 'L' ? 'L' : 'kg'} calculados · ${uses} usos`;
  return `${nfx(g, 0)} ${id === 'azeite' || id === 'coco' ? 'ml' : 'g'} calculados · ${uses} usos`;
}

/* ---------- porcionamento das carnes (1 saquinho = 1 refeição da família) ---------- */
const MEAT = ['frango', 'patinho', 'alcatra', 'musculo', 'tilapia', 'lombo'];
export function meatOccurrences(menu, i) {
  const day = menu[i]; const out = {};
  ['pai', 'esposa', 'filho'].forEach((u) => {
    mealsFor(day, u).forEach((m) => m.items.forEach(({ f, g }) => {
      const x = FOODS[f]; if (!MEAT.includes(x.shop)) return;
      const k = `${m.id}|${x.shop}`;
      if (!out[k]) out[k] = { meal: m.id, meat: x.shop, dish: m.dish, g: 0, i, date: day.date };
      out[k].g += g * x.bf;
    }));
  });
  return Object.values(out).map((o) => ({ ...o, g: Math.ceil(o.g / 50) * 50 }));
}
export function meatBags(menu, a = 0, b = 29) {
  const by = {};
  for (let i = a; i <= b; i += 1) {
    meatOccurrences(menu, i).forEach((o) => {
      const small = o.meal === 'cafe' || o.meal === 'lanche';
      const key = `${o.meat}`; if (!by[key]) by[key] = { meat: o.meat, n: SHOP_ITEMS[o.meat].n, total: 0, groups: {} };
      by[key].total += o.g;
      const gk = `${small ? 's' : 'r'}${o.g}`;
      if (!by[key].groups[gk]) by[key].groups[gk] = { g: o.g, small, count: 0, dishes: new Set(), days: [] };
      by[key].groups[gk].count += 1; by[key].groups[gk].dishes.add(o.dish); by[key].groups[gk].days.push({ n: o.i + 1, meal: o.meal });
    });
  }
  return MEAT.filter((m) => by[m]).map((m) => ({
    ...by[m], groups: Object.values(by[m].groups).sort((x, y) => (x.small - y.small) || (y.g - x.g)).map((gr) => ({ ...gr, dishes: [...gr.dishes] })),
  }));
}


/* ---------- estoque / despensa ---------- */
export const HARD = new Set(['frango', 'patinho', 'alcatra', 'musculo', 'tilapia', 'lombo', 'ovos']);
export const buyLabel = (id, g) => qty(SHOP_ITEMS[id], g);
// unidade de digitação amigável por item
export function inputUnit(id) {
  const it = SHOP_ITEMS[id];
  if (!it) return { mult: 1, label: 'g', step: 50 };
  if (it.t === 'kg') return { mult: 1000, label: 'kg', step: it.step >= 1 ? 1 : it.step, dec: true };
  if (it.t === 'pack') return { mult: it.pack, label: it.label[1], step: 1 };
  if (it.t === 'un') return { mult: it.unitG, label: it.unitName ? it.unitName[1] : 'unidades', step: 1 };
  if (it.t === 'L') return { mult: 1000, label: 'litros', step: 1 };
  if (it.t === 'eggs') return { mult: 50, label: 'ovos', step: 6 };
  return { mult: 1, label: 'g', step: 50 };
}
export function stockFmt(id, g) {
  const it = SHOP_ITEMS[id]; if (!it) return `${Math.round(g)} g`;
  if (g <= 0) return '0';
  if (it.t === 'eggs') return `${Math.round(g / 50)} ovos`;
  if (it.t === 'un') { const n = Math.round((g / it.unitG) * 2) / 2; return `${nfx(n, n % 1 ? 1 : 0)} ${it.unitName ? it.unitName[n > 1 ? 1 : 0] : 'un.'}`; }
  if (it.t === 'L' || id === 'azeite' || id === 'coco') return g >= 1000 ? `${nfx(g / 1000, 1).replace(/,0$/, '')} L` : `${Math.round(g / 10) * 10} ml`;
  return g >= 1000 ? `${nfx(g / 1000, 2).replace(/0$/, '').replace(/,0$/, '')} kg` : `${Math.round(g / 10) * 10} g`;
}
// necessidade (g do item de compra) de uma rotina; picks = {u: Set(mealIds)} ou null = rotina inteira
export function routineNeeds(menu, i, picks = null, kidSchool) {
  const acc = {};
  ['pai', 'esposa', 'filho'].forEach((u) => {
    mealsFor(menu[i], u, u === 'filho' ? (kidSchool ?? !menu[i].especial) : undefined).forEach((m) => {
      if (picks && !(picks[u] && picks[u].has(m.id))) return;
      m.items.forEach(({ f, g }) => { const x = FOODS[f]; acc[x.shop] = (acc[x.shop] || 0) + g * x.bf; });
    });
  });
  return acc;
}
export function feasibility(needs, stock) {
  const hard = []; const soft = [];
  Object.entries(needs).forEach(([id, need]) => {
    const have = stock[id] || 0;
    if (have >= need * 0.9) return;
    (HARD.has(id) ? hard : soft).push({ id, n: SHOP_ITEMS[id]?.n || id, need, have, miss: need - have });
  });
  return { ok: hard.length === 0, hard, soft };
}
export function avgDaily(menu) {
  const acc = {};
  for (let i = 0; i < 30; i += 1) Object.entries(routineNeeds(menu, i)).forEach(([id, g]) => { acc[id] = (acc[id] || 0) + g / 30; });
  return acc;
}
export const subStock = (stock, needs) => { const out = { ...stock }; Object.entries(needs).forEach(([id, g]) => { out[id] = Math.max(0, (out[id] || 0) - g); }); return out; };
export const addStock = (stock, add) => { const out = { ...stock }; Object.entries(add).forEach(([id, g]) => { out[id] = Math.max(0, (out[id] || 0) + g); }); return out; };
export const bagKey = (meat, small, g) => `${meat}-${small ? 's' : 'r'}-${g}`;
export const SHOP_LIST = Object.entries(SHOP_ITEMS).map(([id, it]) => ({ id, n: it.n, c: it.c, t: it.t }));
