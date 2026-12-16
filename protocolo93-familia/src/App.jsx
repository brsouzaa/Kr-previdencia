import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Droplet, Beef, Flame, Dumbbell, HeartPulse, Pill, Wheat, Scale, RotateCcw, Coffee, UtensilsCrossed, Apple, Moon,
  ChefHat, Timer, Play, Pause, Plus, Minus, ShoppingCart, Check, Eye, EyeOff, Trash2, CalendarRange, ShieldAlert,
  ChevronDown, ChevronLeft, ChevronRight, LayoutDashboard, Utensils, Egg, Milk, Leaf, Carrot, X, Target, TrendingDown,
  Baby, User, Heart, BellRing, Undo2, Clock, Settings, School, Sandwich, Copy, Store, Snowflake, BookOpen, Package, Receipt, Camera, ListChecks,
  Cloud, CloudOff, RefreshCw, Users, LogOut,
} from 'lucide-react';
let FAMILY_CODE = null;
import { syncConfigured, famCreate, famGet, famVersion, famSave, genCode, prettyCode, normCode, toShared, withLocal } from './sync.js';
import { EQUIP, SLOTS, WORKOUTS, planFor, CARDIO, PROGRESSAO, pickOption, defaultEquip } from './gym.js';
import { buildNotaPrompt } from './notaPrompt.js';
import { T0, DEFAULT_USERS, USER_ORDER, RECIPES, TIMER_PRESETS, PHASES, DISHES, SHOP_ITEMS, CATS } from './data.js';
const SHOP_NAME = (id) => SHOP_ITEMS[id]?.n || id;
const DISH_NAME = (id) => DISHES[id]?.n || id;
import { buildMenu, mealsFor, menuDayIndex, shopping, label, WEEK_RANGES, parseLocal, addDays, daysBetween, meatBags, meatOccurrences, routineNeeds, feasibility, stockFmt, subStock, addStock, bagKey, inputUnit, buyLabel, avgDaily, SHOP_LIST } from './engine.js';
const FOOD_SHOP_NAME = { frango: 'Peito de frango', patinho: 'Patinho moído', alcatra: 'Alcatra', musculo: 'Músculo', tilapia: 'Filé de tilápia', lombo: 'Lombo suíno' };
const MEAL_NAME = { cafe: 'café', almoco: 'almoço', lanche: 'lanche', jantar: 'jantar' };
const kgf = (g) => `${Number(g / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;

const ICONS = { Coffee, UtensilsCrossed, Dumbbell, Moon, Apple, Pill, Milk, HeartPulse, Leaf, Beef, Egg, Wheat, Carrot, User, Heart, Baby, Sandwich };
const MEAL_ICON = { cafe: Coffee, almoco: UtensilsCrossed, lanche: Apple, jantar: Moon, ceia: Milk };
const UCOLOR = { pai: ['#34d399', '#22d3ee'], esposa: ['#fb7185', '#f9a8d4'], filho: ['#fbbf24', '#fde68a'] };
const UICON = { pai: User, esposa: Heart, filho: Baby };

/* ---------- utilidades ---------- */
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nf = (n, d = 0) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDate = (s) => parseLocal(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const wdShort = (s) => parseLocal(s).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
const mmss = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const litros = (ml) => { const l = ml / 1000; return nf(l, ml % 100 ? 2 : ml % 1000 ? 1 : 0); };
const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };

/* ---------- estado persistido ---------- */
const KEY = 'protocolo93:v1';
const TKEY = 'protocolo93:timer';
const T = T0;
const newDay = () => ({ water: 0, meals: {}, extras: [], checks: {} });
const blankDays = () => ({ pai: newDay(), esposa: newDay(), filho: newDay() });
const defaults = () => {
  const t = todayStr();
  return {
    v: 3, startDate: t, menuStart: t, menuPos: 0, dayRot: 0, cycle: 1, log: [], validated: null, thaw: null, dayOverride: {}, nextOverride: {}, pendingClose: null, stock: {}, stockOn: false, purchases: [], bags: {}, gym: defaultGym(), dayDate: t, active: 'pai', users: JSON.parse(JSON.stringify(DEFAULT_USERS)),
    days: blankDays(), history: [], weights: { pai: [{ date: t, kg: 100 }], esposa: [] },
    shop: { checked: {}, extras: [], hide: false, mode: 'mes' }, tab: 'hoje', openRecipe: null,
  };
};
const defaultGym = () => ({ eq: defaultEquip(), cfg: { pai: { legs: false }, esposa: { days: 4 } }, next: { pai: 0, esposa: 0 }, choice: {}, last: {}, cur: {}, log: {} });
const isSchoolDay = (date) => { const w = parseLocal(date).getDay(); return w >= 1 && w <= 5; };
const protTarget = (user, weights) => {
  const ws = [...(weights || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const kg = ws.length ? ws[ws.length - 1].kg : user.startKg;
  if (user.protKg && kg) return Math.round((user.protKg * kg) / 5) * 5;
  return user.prot || 100;
};
function dayTotals(menu, rot, u, date, day) {
  const meals = mealsFor(menu[rot], u, u === 'filho' ? isSchoolDay(date) : undefined);
  let kcal = 0; let prot = 0; let done = 0; let home = 0;
  meals.forEach((m) => { if (m.school) return; home += 1; if (day.meals[m.id]) { kcal += m.kcal; prot += m.prot; done += 1; } });
  day.extras.forEach((e) => { kcal += e.kcal; prot += e.prot; });
  return { kcal, prot, done, home, meals };
}
const MENU = buildMenu();
const effMenu = (menu, s) => {
  const o = s.dayOverride; if (!o || !Object.keys(o).length) return menu;
  const m = menu.slice(); const r = s.dayRot ?? 0; m[r] = { ...m[r], ...o, override: true }; return m;
};
const picksFrom = (meals) => Object.fromEntries(USER_ORDER.map((u) => [u, new Set(Object.keys(meals[u] || {}).filter((k) => meals[u][k]))]));
// fecha a rotina do dia: baixa da despensa o que foi feito, tira saquinhos, carrega prato principal não feito para o dia seguinte e escolhe a próxima pelo estoque
function closeRoutine(n, picks, date) {
  const menu = effMenu(MENU, n); const r = n.dayRot ?? 0;
  const used = routineNeeds(menu, r, picks, isSchoolDay(date));
  const consumed = {};
  if (n.stockOn) { Object.entries(used).forEach(([id, g]) => { const take = Math.min(n.stock[id] || 0, g); if (take > 0) consumed[id] = take; }); n.stock = subStock(n.stock, consumed); }
  const bagsUsed = [];
  meatOccurrences(menu, r).forEach((o) => {
    if (picks && !Object.values(picks).some((set) => set.has(o.meal))) return;
    const k = bagKey(o.meat, o.meal === 'cafe' || o.meal === 'lanche', o.g);
    if ((n.bags[k] || 0) > 0) { n.bags[k] -= 1; bagsUsed.push(k); }
  });
  const carry = {};
  if (picks) ['almoco', 'jantar'].forEach((meal) => { if (!['pai', 'esposa'].some((u) => picks[u] && picks[u].has(meal))) carry[meal] = menu[r][meal]; });
  const pk = pickNext(MENU, n, r, n.stock);
  n.log = [...(n.log || []), { cycle: n.cycle, n: r + 1, date, consumed, bagsUsed, prevPos: n.menuPos, skipped: pk.skipped, carry, prevNext: n.nextOverride || {} }];
  if (pk.newCycle) n.cycle += 1;
  n.menuPos = pk.next; n.nextOverride = carry;
}

function rollover(s) {
  const t = todayStr();
  if (s.dayDate === t) return s;
  const menu = effMenu(MENU, s);
  const hist = [...s.history];
  USER_ORDER.forEach((u) => {
    const d = s.days[u] || newDay();
    const active = d.water || Object.values(d.meals).some(Boolean) || d.extras.length || Object.values(d.checks).some(Boolean);
    if (!active) return;
    const tt = dayTotals(menu, s.dayRot ?? 0, u, s.dayDate, d);
    const nChecks = (s.users[u]?.checks || []).length;
    const idx = hist.findIndex((h) => h.date === s.dayDate && h.u === u);
    const row = { date: s.dayDate, u, rot: (s.dayRot ?? 0) + 1, water: d.water, kcal: tt.kcal, prot: tt.prot, meals: tt.done, home: tt.home, checks: (s.users[u]?.checks || []).filter((c) => d.checks[c.id]).length, nChecks };
    if (idx >= 0) hist[idx] = row; else hist.push(row);
  });
  const closed = s.validated === s.dayDate;
  if (closed) return { ...s, history: hist.slice(-600), dayDate: t, days: blankDays(), dayRot: s.menuPos ?? 0, dayOverride: s.nextOverride || {}, nextOverride: {}, validated: null, pendingClose: null };
  const touched = USER_ORDER.some((u) => { const d = s.days[u] || newDay(); return d.water || Object.values(d.meals).some(Boolean) || Object.values(d.checks).some(Boolean); });
  const gate = touched || s.stockOn || (s.log || []).length > 0;
  const pendingClose = gate ? { date: s.dayDate, rot: s.dayRot ?? 0, override: s.dayOverride || {}, meals: Object.fromEntries(USER_ORDER.map((u) => [u, { ...((s.days[u] || {}).meals || {}) }])) } : (s.pendingClose || null);
  return { ...s, history: hist.slice(-600), dayDate: t, days: blankDays(), validated: null, pendingClose };
}
function migrate(s) {
  const d = defaults();
  if (s.v === 2 || s.v === 3) {
    const pos = s.v === 3 ? s.menuPos : menuDayIndex(s.menuStart || d.menuStart, todayStr());
    return {
      ...d, ...s, v: 3, menuPos: pos ?? 0, dayRot: s.v === 3 ? (s.dayRot ?? pos) : pos, cycle: s.cycle || 1, log: Array.isArray(s.log) ? s.log : [],
      users: Object.fromEntries(USER_ORDER.map((u) => [u, { ...d.users[u], ...(s.users?.[u] || {}) }])),
      days: Object.fromEntries(USER_ORDER.map((u) => [u, { ...newDay(), ...(s.days?.[u] || {}) }])),
      weights: { pai: s.weights?.pai || [], esposa: s.weights?.esposa || [] },
      shop: { ...d.shop, ...(s.shop || {}) },
      history: Array.isArray(s.history) ? s.history : [],
      dayOverride: s.dayOverride || {}, nextOverride: s.nextOverride || {}, pendingClose: s.pendingClose || null,
      gym: { ...defaultGym(), ...(s.gym || {}), eq: { ...defaultEquip(), ...((s.gym || {}).eq || {}) } },
      stock: s.stock || {}, stockOn: !!s.stockOn, purchases: Array.isArray(s.purchases) ? s.purchases : [], bags: s.bags || {},
    };
  }
  // v1 (um usuário só) → v2
  const v1day = s.day || {};
  return {
    ...d,
    startDate: s.startDate || d.startDate, menuStart: s.startDate || d.menuStart, dayDate: v1day.date || d.dayDate,
    days: { ...blankDays(), pai: { water: v1day.water || 0, meals: v1day.meals || {}, extras: v1day.extras || [], checks: v1day.checks || {} } },
    weights: { pai: Array.isArray(s.weights) ? s.weights : d.weights.pai, esposa: [] },
    history: (s.history || []).map((h) => ({ ...h, u: 'pai', nChecks: 5 })),
    shop: { ...d.shop, extras: s.shop?.extras || [], hide: !!s.shop?.hide },
  };
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    return rollover(migrate(JSON.parse(raw)));
  } catch { return defaults(); }
}
/* ---------- timer de cozinha ---------- */
function useKitchenTimer() {
  const [t, setT] = useState(() => { try { return JSON.parse(localStorage.getItem(TKEY)) || null; } catch { return null; } });
  const [now, setNow] = useState(Date.now());
  const ctx = useRef(null);
  const ring = useRef(null);
  useEffect(() => { try { t ? localStorage.setItem(TKEY, JSON.stringify(t)) : localStorage.removeItem(TKEY); } catch { /* sem storage */ } }, [t]);
  useEffect(() => { if (!t?.running) return undefined; const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [t?.running]);
  const left = t ? (t.running ? Math.max(0, Math.ceil((t.endAt - now) / 1000)) : t.left) : 0;

  const audio = () => {
    try {
      if (!ctx.current) ctx.current = new (window.AudioContext || window.webkitAudioContext)();
      ctx.current.resume?.();
    } catch { /* sem áudio */ }
  };
  const beep = () => {
    try {
      const c = ctx.current; if (!c) return;
      [0, 0.28, 0.56].forEach((off) => {
        const o = c.createOscillator(); const g = c.createGain(); const st = c.currentTime + off;
        o.type = 'square'; o.frequency.value = 988;
        g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.25, st + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.2);
        o.connect(g); g.connect(c.destination); o.start(st); o.stop(st + 0.22);
      });
    } catch { /* ignora */ }
    try { navigator.vibrate?.([300, 120, 300, 120, 300]); } catch { /* ignora */ }
  };
  const stopRing = () => { if (ring.current) { clearInterval(ring.current); ring.current = null; } try { navigator.vibrate?.(0); } catch { /* ignora */ } };
  useEffect(() => {
    if (t?.running && left === 0) {
      setT((p) => ({ ...p, running: false, left: 0, done: true }));
      stopRing(); beep();
      let n = 0;
      ring.current = setInterval(() => { n += 1; if (n > 40) stopRing(); else beep(); }, 1500);
    }
  }, [left, t?.running]);
  useEffect(() => () => stopRing(), []);

  return {
    t, left,
    start: (min, label) => { audio(); stopRing(); const sec = Math.round(min * 60); setT({ label, total: sec, endAt: Date.now() + sec * 1000, left: sec, running: true, done: false }); setNow(Date.now()); },
    pause: () => setT((p) => ({ ...p, running: false, left: Math.max(0, Math.ceil((p.endAt - Date.now()) / 1000)) })),
    resume: () => { audio(); setT((p) => ({ ...p, running: true, endAt: Date.now() + p.left * 1000 })); setNow(Date.now()); },
    add: (sec) => { audio(); stopRing(); setT((p) => (p.running ? { ...p, endAt: p.endAt + sec * 1000, total: p.total + sec } : { ...p, left: Math.max(0, p.left + sec), total: Math.max(p.total, p.left + sec), done: false })); },
    clear: () => { stopRing(); setT(null); },
  };
}

/* ---------- peças visuais ---------- */
const Card = ({ className = '', children }) => (
  <section className={`rounded-3xl bg-gradient-to-b from-slate-800/80 to-slate-900/80 ring-1 ring-white/[0.07] shadow-[0_10px_30px_-12px_rgba(0,0,0,.6)] p-4 sm:p-5 ${className}`}>{children}</section>
);
const IconBadge = ({ icon: I, tone = 'emerald', size = 'md' }) => {
  const tones = { emerald: 'from-emerald-400/25 to-emerald-500/5 text-emerald-300', cyan: 'from-cyan-400/25 to-cyan-500/5 text-cyan-300', orange: 'from-orange-400/25 to-orange-500/5 text-orange-300', sky: 'from-sky-400/25 to-sky-500/5 text-sky-300', rose: 'from-rose-400/25 to-rose-500/5 text-rose-300', slate: 'from-slate-400/20 to-slate-500/5 text-slate-300' };
  const s = size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl';
  return <span className={`grid ${s} shrink-0 place-items-center bg-gradient-to-br ${tones[tone]} ring-1 ring-white/10`}><I size={size === 'lg' ? 22 : 19} strokeWidth={2.2} /></span>;
};
const Title = ({ icon, tone, title, sub, right }) => (
  <div className="mb-4 flex items-center gap-3">
    <IconBadge icon={icon} tone={tone} />
    <div className="min-w-0 flex-1">
      <h2 className="text-[17px] font-extrabold leading-tight text-white">{title}</h2>
      {sub && <p className="truncate text-[13px] text-slate-400">{sub}</p>}
    </div>
    {right}
  </div>
);
const Bar = ({ pct, from, to, children, h = 'h-3' }) => (
  <div className={`relative ${h} w-full overflow-hidden rounded-full bg-slate-700/50`}>
    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${clamp(pct, 0, 1) * 100}%`, background: `linear-gradient(90deg, ${from}, ${to})` }} />
    {children}
  </div>
);
function Ring({ pct, color, color2, children }) {
  const r = 42, c = 2 * Math.PI * r, p = clamp(pct, 0, 1);
  const gid = `g${color.replace('#', '')}`;
  return (
    <div className="relative aspect-square w-full max-w-[150px]">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={color2} /></linearGradient></defs>
        <circle cx="50" cy="50" r={r} stroke="rgba(148,163,184,.14)" strokeWidth="9" fill="none" />
        <circle cx="50" cy="50" r={r} stroke={`url(#${gid})`} strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
function TwoTap({ onConfirm, label, confirmLabel, icon: I, className = '' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return undefined; const id = setTimeout(() => setArmed(false), 3500); return () => clearTimeout(id); }, [armed]);
  return (
    <button type="button" onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}
      className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-bold transition ${armed ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300 ring-1 ring-white/10 hover:bg-slate-700'} ${className}`}>
      <I size={18} /> {armed ? confirmLabel : label}
    </button>
  );
}
const Chip = ({ active, onClick, children, className = '' }) => (
  <button type="button" onClick={onClick} className={`min-h-[44px] rounded-2xl px-3 text-[14px] font-bold transition active:scale-[.97] ${active ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950' : 'bg-slate-800/80 text-slate-200 ring-1 ring-white/10 hover:bg-slate-700'} ${className}`}>{children}</button>
);

/* ---------- gráfico de peso ---------- */
function WeightChart({ weights, origin, startKg, goalKg, pace }) {
  const ref = useRef(null);
  const [w, setW] = useState(340);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver((es) => setW(Math.max(260, es[0].contentRect.width)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = 200, pl = 36, pr = 14, pt = 16, pb = 26;
  const pts = [...weights].sort((a, b) => (a.date < b.date ? -1 : 1)).map((x) => ({ d: daysBetween(origin, x.date), kg: x.kg }));
  const kgs = pts.map((p) => p.kg).concat(startKg ? [startKg] : []).concat(goalKg ? [goalKg] : []);
  const minD = Math.min(0, ...pts.map((p) => p.d));
  const maxD = Math.max(63, ...pts.map((p) => p.d + 7));
  const hiKg = Math.ceil(Math.max(...kgs) + 0.5);
  const loKg = Math.floor(Math.min(...kgs) - 0.5);
  const X = (d) => pl + ((d - minD) / (maxD - minD)) * (w - pl - pr);
  const Y = (kg) => pt + ((hiKg - kg) / (hiKg - loKg)) * (H - pt - pb);
  const step = hiKg - loKg > 10 ? 2 : 1;
  const yt = []; for (let k = loKg; k <= hiKg; k += step) yt.push(k);
  const wStep = w < 520 ? 28 : 14;
  const xt = []; for (let d = 0; d <= maxD; d += wStep) xt.push(d);
  const planEnd = startKg && goalKg && pace ? ((startKg - goalKg) / pace) * 7 : null;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)},${Y(p.kg).toFixed(1)}`).join(' ');
  const area = pts.length > 1 ? `${path} L${X(pts[pts.length - 1].d).toFixed(1)},${H - pb} L${X(pts[0].d).toFixed(1)},${H - pb} Z` : '';
  const last = pts[pts.length - 1];
  return (
    <div ref={ref} className="w-full">
      <svg width={w} height={H} className="block" role="img" aria-label="Evolução do peso">
        <defs>
          <linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22d3ee" stopOpacity=".28" /><stop offset="1" stopColor="#22d3ee" stopOpacity="0" /></linearGradient>
          <linearGradient id="wline" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#22d3ee" /><stop offset="1" stopColor="#34d399" /></linearGradient>
        </defs>
        {yt.map((k) => (
          <g key={k}><line x1={pl} x2={w - pr} y1={Y(k)} y2={Y(k)} stroke="rgba(148,163,184,.10)" /><text x={pl - 8} y={Y(k) + 4} textAnchor="end" fontSize="12" fill="#94a3b8">{k}</text></g>
        ))}
        {xt.map((d) => <text key={d} x={X(d)} y={H - 6} textAnchor="middle" fontSize="12" fill="#64748b">{d === 0 ? 'Início' : `S${d / 7}`}</text>)}
        {planEnd && <line x1={X(0)} y1={Y(startKg)} x2={X(planEnd)} y2={Y(goalKg)} stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 5" />}
        {goalKg && <line x1={pl} x2={w - pr} y1={Y(goalKg)} y2={Y(goalKg)} stroke="#34d399" strokeWidth="1.5" strokeDasharray="6 5" />}
        {goalKg && <text x={w - pr} y={Y(goalKg) - 7} textAnchor="end" fontSize="12" fontWeight="700" fill="#34d399">Meta {nf(goalKg, goalKg % 1 ? 1 : 0)} kg</text>}
        {area && <path d={area} fill="url(#wfill)" />}
        {pts.length > 1 && <path d={path} fill="none" stroke="url(#wline)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {pts.map((p, i) => <circle key={i} cx={X(p.d)} cy={Y(p.kg)} r={i === pts.length - 1 ? 5.5 : 3.5} fill={i === pts.length - 1 ? '#34d399' : '#0f172a'} stroke={i === pts.length - 1 ? '#0f172a' : '#22d3ee'} strokeWidth="2" />)}
        {last && <text x={clamp(X(last.d), pl + 20, w - pr - 20)} y={Y(last.kg) - 11} textAnchor="middle" fontSize="13" fontWeight="800" fill="#e2e8f0" style={{ paintOrder: 'stroke', stroke: '#0f172a', strokeWidth: 4 }}>{nf(last.kg, 1)}</text>}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-400">
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 rounded bg-gradient-to-r from-cyan-400 to-emerald-400" />Peso registrado</span>
        {planEnd && <span className="flex items-center gap-1.5"><i className="inline-block w-4 border-t-2 border-dashed border-slate-500" />Ritmo planejado {nf(pace, 1)} kg/sem</span>}
      </div>
    </div>
  );
}
function paceFrom(weights) {
  const s = [...weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (s.length < 2) return null;
  const lastDate = s[s.length - 1].date;
  const win = s.filter((x) => daysBetween(x.date, lastDate) <= 28);
  const use = win.length >= 2 ? win : s.slice(-2);
  if (daysBetween(use[0].date, use[use.length - 1].date) < 6) return null;
  const xs = use.map((x) => daysBetween(use[0].date, x.date)); const ys = use.map((x) => x.kg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length; const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let n = 0, d = 0; xs.forEach((x, i) => { n += (x - mx) * (ys[i] - my); d += (x - mx) ** 2; });
  return d ? -(n / d) * 7 : null;
}

/* ---------- itens de uma refeição ---------- */
const ItemList = ({ items, dot = 'bg-emerald-400' }) => (
  <ul className="space-y-1">
    {items.map((it) => <li key={it.f} className="flex gap-2 text-[14.5px] leading-snug text-slate-200"><span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />{label(it)}</li>)}
  </ul>
);

/* ---------- próxima rotina inteligente (pelo estoque) ---------- */
function pickNext(menu, s, from, stock) {
  const done = new Set((s.log || []).filter((l) => l.cycle === s.cycle).map((l) => l.n - 1));
  done.add(from);
  let pool = [];
  for (let k = 1; k <= 30; k += 1) { const c = (from + k) % 30; if (!done.has(c)) pool.push(c); }
  const newCycle = pool.length === 0;
  if (newCycle) pool = Array.from({ length: 30 }, (_, k) => (from + 1 + k) % 30);
  if (!s.stockOn) return { next: pool[0], skipped: [], newCycle };
  const skipped = [];
  for (const c of pool) {
    const f = feasibility(routineNeeds(menu, c), stock);
    if (f.ok) return { next: c, skipped, newCycle };
    skipped.push({ n: c + 1, miss: f.hard });
  }
  return { next: pool[0], skipped: [], newCycle, none: true };
}
const missText = (list) => list.slice(0, 3).map((m) => `${m.n} (faltam ${stockFmt(m.id, m.miss)})`).join(', ');

function Descongelar({ s, up, menu }) {
  const rot = s.dayRot ?? 0;
  const done = s.validated === s.dayDate;
  const idx = done ? (s.menuPos ?? 0) : pickNext(menu, s, rot, subStock(s.stock || {}, routineNeeds(menu, rot))).next;
  const occ = meatOccurrences(menu, idx).sort((a, b) => ['cafe', 'almoco', 'lanche', 'jantar'].indexOf(a.meal) - ['cafe', 'almoco', 'lanche', 'jantar'].indexOf(b.meal));
  if (!occ.length) return null;
  const thawed = s.thaw === s.dayDate;
  return (
    <Card className={`lg:col-span-2 ${thawed ? '!ring-emerald-400/40' : '!ring-sky-300/30'}`}>
      <div className="flex items-start gap-3">
        <IconBadge icon={Snowflake} tone="sky" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-extrabold leading-tight text-white">Tirar do freezer hoje</h2>
          <p className="text-[13px] text-slate-400">Para a próxima, a rotina {idx + 1}{s.stockOn ? ', escolhida pelo que tem em casa' : ''}. Descongele na geladeira; se a de hoje não for concluída, espera 1 dia a mais ali.</p>
          <ul className="mt-2 space-y-1.5">
            {occ.map((o) => {
              const k = bagKey(o.meat, o.meal === 'cafe' || o.meal === 'lanche', o.g); const inF = (s.bags || {})[k];
              return (
                <li key={`${o.meal}${o.meat}`} className="flex items-baseline justify-between gap-3 text-[14.5px]">
                  <span className="min-w-0 text-slate-200"><b className="text-white">{FOOD_SHOP_NAME[o.meat]}</b> · {MEAL_NAME[o.meal]}<span className="block truncate text-[12.5px] text-slate-500">{o.dish}{inF !== undefined ? ` · ${inF} no freezer` : ''}</span></span>
                  <span className="shrink-0 rounded-lg bg-sky-400/10 px-2 py-0.5 text-[14px] font-extrabold tabular-nums text-sky-200">{o.g} g</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <button type="button" aria-pressed={thawed} onClick={() => up((n) => { n.thaw = thawed ? null : n.dayDate; })}
        className={`mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold transition ${thawed ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200 ring-1 ring-white/10 hover:bg-slate-700'}`}>
        {thawed ? <><Check size={18} strokeWidth={3} />Já está na geladeira</> : 'Marcar como feito'}
      </button>
    </Card>
  );
}

function RotinaCard({ s, up, menu }) {
  const rot = s.dayRot ?? 0; const day = menu[rot];
  const done = s.validated === s.dayDate;
  const marked = USER_ORDER.some((u) => Object.values(s.days[u].meals).some(Boolean));
  const [full, setFull] = useState(!marked);
  useEffect(() => { if (!marked) setFull(true); }, [marked]);
  const prog = USER_ORDER.map((u) => {
    const tt = dayTotals(menu, rot, u, s.dayDate, s.days[u]);
    return { u, name: s.users[u].name, done: tt.done, home: tt.home };
  });
  const finished = (s.log || []).filter((l) => l.cycle === s.cycle).length;
  const useFull = full || !marked;
  const usage = routineNeeds(menu, rot, useFull ? null : picksFrom(Object.fromEntries(USER_ORDER.map((u) => [u, s.days[u].meals]))), isSchoolDay(s.dayDate));
  const feasToday = s.stockOn ? feasibility(routineNeeds(menu, rot), s.stock || {}) : null;
  const alt = feasToday && !feasToday.ok ? pickNext(menu, s, (rot + 29) % 30, s.stock || {}) : null;
  const lastLog = (s.log || [])[(s.log || []).length - 1];

  const validate = () => up((n) => {
    if (n.validated === n.dayDate) return;
    const anyMarked = USER_ORDER.some((u) => Object.values(n.days[u].meals).some(Boolean));
    closeRoutine(n, full || !anyMarked ? null : picksFrom(Object.fromEntries(USER_ORDER.map((u) => [u, n.days[u].meals]))), n.dayDate);
    n.validated = n.dayDate;
  });
  const undo = () => up((n) => {
    const last = n.log[n.log.length - 1];
    if (!last || last.date !== n.dayDate || n.validated !== n.dayDate) return;
    n.log = n.log.slice(0, -1);
    n.stock = addStock(n.stock, last.consumed || {});
    (last.bagsUsed || []).forEach((k) => { n.bags[k] = (n.bags[k] || 0) + 1; });
    n.cycle = last.cycle; n.menuPos = last.prevPos ?? last.n - 1; n.nextOverride = last.prevNext || {}; n.validated = null;
  });
  const startNext = () => up((n) => { if (n.validated !== n.dayDate) return; n.dayRot = n.menuPos; n.dayOverride = n.nextOverride || {}; n.nextOverride = {}; n.validated = null; USER_ORDER.forEach((u) => { n.days[u].meals = {}; }); });
  const switchTo = (c) => up((n) => { n.dayRot = c; n.menuPos = c; n.dayOverride = {}; n.validated = null; USER_ORDER.forEach((u) => { n.days[u].meals = {}; }); });
  const usageList = Object.entries(usage).filter(([id, g]) => g > 0 && (s.stock || {})[id] > 0).map(([id, g]) => [id, Math.min(g, s.stock[id])]).sort((a, b) => b[1] - a[1]);

  return (
    <Card className="lg:col-span-2">
      <div className="flex items-start gap-3">
        <IconBadge icon={CalendarRange} tone={done ? 'emerald' : 'cyan'} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-extrabold leading-tight text-white">Rotina {rot + 1} de 30{day.override ? <span className="ml-2 rounded-md bg-sky-400/15 px-1.5 py-0.5 align-middle text-[12px] font-bold text-sky-200">com prato de ontem</span> : null}{day.especial ? <span className="ml-2 rounded-md bg-amber-300/15 px-1.5 py-0.5 align-middle text-[12px] font-bold text-amber-200">especial</span> : null}</h2>
          <p className="text-[13px] text-slate-400">Ciclo {s.cycle} · {finished} concluídas · refeições feitas por pessoa abaixo</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {prog.map((p) => (
          <div key={p.u} className="rounded-xl bg-slate-950/40 px-3 py-2 ring-1 ring-white/5">
            <div className="truncate text-[12.5px] font-semibold text-slate-400">{p.name}</div>
            <div className="text-[18px] font-extrabold tabular-nums text-white">{p.done}<span className="text-[13px] text-slate-500">/{p.home}</span></div>
          </div>
        ))}
      </div>

      {feasToday && !done && !feasToday.ok && (
        <div className="mt-3 rounded-2xl bg-orange-400/10 p-3 ring-1 ring-orange-300/30">
          <p className="text-[14px] font-bold text-orange-100">Falta em casa para esta rotina: {missText(feasToday.hard)}.</p>
          {alt && !alt.none && <button type="button" onClick={() => switchTo(alt.next)} className="mt-2 min-h-[44px] rounded-xl bg-orange-300 px-4 text-[14px] font-extrabold text-slate-950">Trocar para a rotina {alt.next + 1}, que tem tudo</button>}
          {alt?.none && <p className="mt-1 text-[13px] text-orange-200/80">Nenhuma rotina fecha com o estoque atual. Vale passar no mercado.</p>}
        </div>
      )}
      {feasToday && !done && feasToday.ok && feasToday.soft.length > 0 && (
        <p className="mt-3 text-[13px] text-slate-400">Dá para fazer. Faltam só itens que dá para trocar: {feasToday.soft.slice(0, 4).map((m) => m.n.toLowerCase()).join(', ')}.</p>
      )}

      {done ? (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-emerald-400/15 px-3 text-[14.5px] font-bold text-emerald-100 ring-1 ring-emerald-400/40"><Check size={18} strokeWidth={3} />Rotina {rot + 1} concluída. A {(s.menuPos ?? 0) + 1} entra amanhã.</div>
            <button type="button" onClick={startNext} className="min-h-[48px] rounded-2xl bg-slate-800 px-4 text-[14px] font-bold text-slate-200 ring-1 ring-white/10">Começar a {(s.menuPos ?? 0) + 1} agora</button>
            <button type="button" onClick={undo} className="min-h-[48px] rounded-2xl px-4 text-[14px] font-bold text-slate-400 hover:bg-slate-800">Desfazer</button>
          </div>
          {lastLog?.date === s.dayDate && Object.keys(lastLog.carry || {}).length > 0 && (
            <p className="mt-2 text-[13px] text-sky-200/90">{Object.entries(lastLog.carry).map(([meal, d]) => `${meal === 'almoco' ? 'O almoço' : 'O jantar'} (${DISH_NAME(d)})`).join(' e ')} não foi feito e entra amanhã no mesmo horário. A carne já descongelada não se perde.</p>
          )}
          {lastLog?.date === s.dayDate && lastLog.skipped?.length > 0 && (
            <p className="mt-2 text-[13px] text-orange-200/90">Pulei {lastLog.skipped.map((k) => `a rotina ${k.n}`).join(', ')} por falta de {missText(lastLog.skipped[0].miss)}. Ela volta quando tiver o ingrediente.</p>
          )}
        </>
      ) : (
        <>
          {s.stockOn && (
            <div className="mt-3 rounded-2xl bg-slate-950/40 p-3 ring-1 ring-white/5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold text-slate-200">Vai sair da despensa ao concluir</span>
                {marked && (
                  <button type="button" aria-pressed={full} onClick={() => setFull(!full)} className={`min-h-[36px] rounded-lg px-2.5 text-[12.5px] font-bold ${full ? 'bg-slate-700 text-white' : 'text-slate-400 ring-1 ring-white/10'}`}>{full ? 'Rotina inteira' : 'Só o marcado'}</button>
                )}
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-slate-400">{usageList.length ? usageList.slice(0, 8).map(([id, g]) => `${SHOP_NAME(id)} ${stockFmt(id, g)}`).join(' · ') : 'Nada desta rotina está na despensa ainda.'}{usageList.length > 8 ? ` · +${usageList.length - 8}` : ''}</p>
            </div>
          )}
          <TwoTap icon={Check} label={`Concluir rotina ${rot + 1} e liberar a próxima`} confirmLabel="Toque de novo para confirmar" className="mt-3 w-full !bg-gradient-to-r !from-emerald-400 !to-cyan-400 !text-slate-950 !ring-0" onConfirm={validate} />
          <p className="mt-2 text-[12.5px] text-slate-500">Não deu para seguir hoje? Não valide. Amanhã a mesma rotina continua.{s.stockOn ? ' Ao validar, a próxima é escolhida pelo que tem em casa.' : ''}</p>
        </>
      )}
    </Card>
  );
}

/* ---------- ABA 1: HOJE ---------- */
function Hoje({ s, up, menu, u }) {
  const user = s.users[u]; const day = s.days[u]; const kid = user.kid;
  const tt = dayTotals(menu, s.dayRot ?? 0, u, s.dayDate, day);
  const protMeta = kid ? 0 : protTarget(user, s.weights[u]);
  const [cust, setCust] = useState({ kcal: '', prot: '' });
  const [wf, setWf] = useState({ date: todayStr(), kg: '' });
  const [openMeal, setOpenMeal] = useState(null);
  const weights = s.weights[u] || [];
  const sorted = [...weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const cur = sorted.length ? sorted[sorted.length - 1].kg : null;
  const startKg = user.startKg || (sorted[0]?.kg ?? null);
  const pace = paceFrom(weights);
  const checks = user.checks || [];
  const doneChecks = checks.filter((c) => day.checks[c.id]).length;
  const kMin = user.kcalMin ?? user.kcal - 100; const kMax = user.kcalMax ?? user.kcal + 100;
  const kcalTone = tt.kcal > kMax ? 'text-orange-300' : tt.kcal >= kMin ? 'text-emerald-300' : 'text-white';
  const waterBtns = kid ? [100, 150, 200] : [250, 500, 1000];
  const ud = (fn) => up((n) => fn(n.days[u], n));

  const last7 = Array.from({ length: 7 }, (_, i) => addDays(s.dayDate, i - 6)).map((d) => {
    if (d === s.dayDate) return { date: d, today: true, water: day.water, prot: tt.prot, meals: tt.done, home: tt.home, checks: doneChecks, nChecks: checks.length };
    return s.history.find((h) => h.date === d && h.u === u) || { date: d, empty: true };
  });
  const addWeight = (e) => {
    e.preventDefault();
    const kg = num(wf.kg);
    if (!(kg > 30 && kg < 250) || !wf.date) return;
    up((n) => { n.weights[u] = [...(n.weights[u] || []).filter((x) => x.date !== wf.date), { date: wf.date, kg: Math.round(kg * 10) / 10 }]; });
    setWf({ date: todayStr(), kg: '' });
  };
  const addCustom = (e) => {
    e.preventDefault();
    const k = parseInt(cust.kcal, 10) || 0; const p = parseInt(cust.prot, 10) || 0;
    if (!k && !p) return;
    ud((d) => { d.extras.push({ id: uid(), label: 'Extra', kcal: k, prot: p }); });
    setCust({ kcal: '', prot: '' });
  };
  const rings = kid ? [
    { label: 'Água', pct: day.water / user.water, c: '#22d3ee', c2: '#38bdf8', big: nf(day.water), unit: 'ml', meta: `de ${nf(user.water)}`, I: Droplet, tone: 'text-cyan-300' },
    { label: 'Refeições', pct: tt.home ? tt.done / tt.home : 0, c: '#fbbf24', c2: '#fde68a', big: `${tt.done}`, unit: `/${tt.home}`, meta: 'em casa', I: Utensils, tone: 'text-amber-300' },
    { label: 'Checklist', pct: checks.length ? doneChecks / checks.length : 0, c: '#34d399', c2: '#22d3ee', big: `${doneChecks}`, unit: `/${checks.length}`, meta: 'hábitos', I: Target, tone: 'text-emerald-300' },
  ] : [
    { label: 'Água', pct: day.water / user.water, c: '#22d3ee', c2: '#38bdf8', big: litros(day.water), unit: 'L', meta: `de ${litros(user.water)} L`, I: Droplet, tone: 'text-cyan-300' },
    { label: 'Proteína', pct: tt.prot / protMeta, c: '#34d399', c2: '#22d3ee', big: nf(tt.prot), unit: 'g', meta: `de ${protMeta} g`, I: Beef, tone: 'text-emerald-300' },
    { label: 'Calorias', pct: tt.kcal / user.kcal, c: '#fb923c', c2: '#fbbf24', big: nf(tt.kcal), unit: '', meta: `de ${nf(user.kcal)}`, I: Flame, tone: 'text-orange-300' },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <div className="grid grid-cols-3 gap-2 sm:gap-6">
          {rings.map((r) => (
            <div key={r.label} className="flex flex-col items-center gap-1">
              <Ring pct={r.pct} color={r.c} color2={r.c2}>
                <div>
                  <r.I size={16} className={`mx-auto mb-0.5 ${r.tone}`} />
                  <div className="text-[clamp(20px,6vw,30px)] font-extrabold leading-none tabular-nums text-white">{r.big}<span className="text-[13px] font-bold text-slate-400">{r.unit}</span></div>
                  <div className="mt-1 text-[11px] font-semibold text-slate-400 sm:text-[12px]">{r.meta}</div>
                </div>
              </Ring>
              <span className="text-[13px] font-bold text-slate-300">{r.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <RotinaCard s={s} up={up} menu={menu} />
      {!kid && (
        <div className="flex gap-3 rounded-2xl bg-emerald-400/[.07] px-4 py-3 ring-1 ring-emerald-300/20 lg:col-span-2">
          <Dumbbell size={18} className="mt-0.5 shrink-0 text-emerald-300" />
          <p className="text-[13.5px] leading-snug text-slate-200"><b className="text-white">{u === 'pai' ? 'Foco: preservar massa magra.' : 'Foco: definição.'}</b> Meta de {protMeta} g de proteína{user.protKg ? ` (${nf(user.protKg, 1)} g/kg)` : ''}, cerca de {Math.round(protMeta / 5)} g em cada uma das 5 refeições. Comece o prato pela proteína. {u === 'pai' ? 'Com pouco apetite, proteína e água vêm antes do resto.' : 'Treino de força pesado ganha massa magra; o déficit do cardápio e o cardio tiram a gordura.'}</p>
        </div>
      )}
      <Descongelar s={s} up={up} menu={menu} />

      <Card>
        <Title icon={Droplet} tone="cyan" title="Água" sub={`Meta diária de ${nf(user.water)} ml`}
          right={<button type="button" aria-label="Desfazer" onClick={() => ud((d) => { d.water = Math.max(0, d.water - waterBtns[0]); })} className="grid h-11 w-11 place-items-center rounded-xl bg-slate-800 text-slate-300 ring-1 ring-white/10 hover:bg-slate-700"><Minus size={18} /></button>} />
        <div className="mb-3 flex items-end justify-between">
          <div className="text-[44px] font-extrabold leading-none tabular-nums text-white">{nf(day.water)}<span className="ml-1 text-[18px] text-slate-400">ml</span></div>
          <div className="pb-1 text-right text-[14px] font-semibold text-slate-400">{day.water >= user.water ? <span className="text-cyan-300">Meta batida</span> : <>faltam <b className="text-slate-200">{nf(user.water - day.water)} ml</b></>}</div>
        </div>
        <Bar pct={day.water / user.water} from="#22d3ee" to="#38bdf8" h="h-4" />
        <div className="mt-4 grid grid-cols-3 gap-2">
          {waterBtns.map((v) => (
            <button key={v} type="button" onClick={() => ud((d) => { d.water += v; })}
              className="min-h-[56px] rounded-2xl bg-gradient-to-b from-cyan-400/20 to-cyan-500/10 text-[17px] font-extrabold text-cyan-200 ring-1 ring-cyan-300/25 transition active:scale-[.96] hover:from-cyan-400/30">
              +{v === 1000 ? '1 L' : `${v} ml`}
            </button>
          ))}
        </div>
        {kid && <p className="mt-3 text-[13px] text-slate-400">Conte só a água em casa. Na escola, peça para mandar a garrafinha de volta e veja quanto sobrou.</p>}
      </Card>

      <Card>
        <Title icon={kid ? Utensils : Beef} tone={kid ? 'orange' : 'emerald'} title={kid ? 'Refeições de hoje' : 'Refeições e macros'} sub={`Rotina ${(s.dayRot ?? 0) + 1} do cardápio · toque para marcar`} />
        {!kid && (
          <div className="mb-3 space-y-3">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between"><span className="text-[14px] font-bold text-slate-300">Proteína</span><span className="tabular-nums text-[15px] font-extrabold text-white">{nf(tt.prot)} <span className="text-slate-400">/ {protMeta} g</span></span></div>
              <Bar pct={tt.prot / protMeta} from="#34d399" to="#22d3ee" />
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between"><span className="text-[14px] font-bold text-slate-300">Calorias <span className="font-semibold text-slate-500">faixa {nf(kMin)}–{nf(kMax)}</span></span><span className={`tabular-nums text-[15px] font-extrabold ${kcalTone}`}>{nf(tt.kcal)} <span className="text-slate-400">kcal</span></span></div>
              <Bar pct={tt.kcal / (kMax * 1.15)} from="#fb923c" to="#fbbf24">
                <span className="pointer-events-none absolute inset-y-0 border-x-2 border-white/70" style={{ left: `${(kMin / (kMax * 1.15)) * 100}%`, width: `${((kMax - kMin) / (kMax * 1.15)) * 100}%` }} />
              </Bar>
            </div>
          </div>
        )}
        <div className="space-y-2">
          {tt.meals.map((m) => {
            const on = !!day.meals[m.id]; const I = MEAL_ICON[m.id] || Utensils; const open = openMeal === m.id;
            if (m.school) {
              return (
                <div key={m.id} className="flex min-h-[56px] items-center gap-3 rounded-2xl bg-slate-950/30 px-3 ring-1 ring-white/5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-800 text-slate-400"><School size={17} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-extrabold text-slate-300">Café da manhã e almoço na escola</span><span className="block text-[12.5px] text-slate-500">Até as 17h · em casa a partir do lanche</span></span>
                </div>
              );
            }
            return (
              <div key={m.id} className={`rounded-2xl transition ${on ? 'bg-emerald-400/10 ring-1 ring-emerald-400/60' : 'bg-slate-800/70 ring-1 ring-white/[.08]'}`}>
                <div className="flex items-center gap-2 p-2">
                  <button type="button" aria-pressed={on} onClick={() => ud((d) => { d.meals[m.id] = !d.meals[m.id]; })} className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-xl px-1 text-left active:scale-[.99]">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${on ? 'bg-emerald-400 text-slate-950' : 'bg-slate-700 text-slate-300'}`}>{on ? <Check size={18} strokeWidth={3} /> : <I size={17} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-extrabold text-white">{m.name} <span className="font-semibold text-slate-500">{m.time}</span></span>
                      <span className="block truncate text-[13px] text-slate-400">{m.dish}</span>
                    </span>
                    {!kid && <span className="shrink-0 text-right text-[12.5px] font-bold tabular-nums text-slate-300">{m.kcal} kcal<br /><span className="text-emerald-300">{m.prot} g</span></span>}
                  </button>
                  <button type="button" aria-label="Ver itens" aria-expanded={open} onClick={() => setOpenMeal(open ? null : m.id)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-700"><ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} /></button>
                </div>
                {open && <div className="border-t border-white/5 px-4 pb-3 pt-2">{m.hint && <p className="mb-1.5 text-[12.5px] font-semibold text-amber-200/80">{m.hint}</p>}<ItemList items={m.items} /></div>}
              </div>
            );
          })}
        </div>
        {!kid && (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => ud((d) => { d.extras.push({ id: uid(), label: 'Whey extra', kcal: 120, prot: 24 }); })}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-[14px] font-bold text-emerald-200 ring-1 ring-white/10 hover:bg-slate-700"><Plus size={16} />Dose extra de whey <span className="font-semibold text-slate-400">120 kcal · 24 g</span></button>
            </div>
            <form onSubmit={addCustom} className="mt-2 flex flex-wrap items-center gap-2">
              <input id="ex-kcal" inputMode="numeric" placeholder="kcal" value={cust.kcal} onChange={(e) => setCust({ ...cust, kcal: e.target.value.replace(/\D/g, '') })} className="h-11 w-24 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
              <input id="ex-prot" inputMode="numeric" placeholder="prot g" value={cust.prot} onChange={(e) => setCust({ ...cust, prot: e.target.value.replace(/\D/g, '') })} className="h-11 w-24 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
              <button type="submit" className="flex h-11 items-center gap-1 rounded-xl bg-emerald-400 px-3 text-[14px] font-extrabold text-slate-950 hover:bg-emerald-300"><Plus size={16} />Lançar extra</button>
            </form>
            {day.extras.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {day.extras.map((e) => (
                  <li key={e.id} className="flex items-center justify-between rounded-xl bg-slate-950/40 px-3 py-2 text-[14px]">
                    <span className="font-semibold text-slate-300">{e.label}</span>
                    <span className="flex items-center gap-3"><span className="tabular-nums text-slate-400">{e.kcal} kcal · {e.prot} g</span>
                      <button type="button" aria-label="Remover" onClick={() => ud((d) => { d.extras = d.extras.filter((x) => x.id !== e.id); })} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-rose-300"><X size={16} /></button></span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Card>

      <Card>
        <Title icon={Target} tone="sky" title="Checklist do dia" sub={`${doneChecks} de ${checks.length} concluídos · edite em Perfil`}
          right={<span className="text-[26px] font-extrabold tabular-nums text-white">{checks.length ? Math.round((doneChecks / checks.length) * 100) : 0}<span className="text-[14px] text-slate-400">%</span></span>} />
        <div className="space-y-2">
          {checks.map((c) => {
            const on = !!day.checks[c.id];
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => ud((d) => { d.checks[c.id] = !d.checks[c.id]; })}
                className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-3 text-left transition active:scale-[.99] ${on ? 'bg-emerald-400/10 ring-1 ring-emerald-400/50' : 'bg-slate-800/70 ring-1 ring-white/[.08] hover:bg-slate-700/70'}`}>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 transition ${on ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-500'}`}>{on && <Check size={18} strokeWidth={3.2} />}</span>
                <span className={`min-w-0 flex-1 text-[15.5px] font-bold ${on ? 'text-emerald-100' : 'text-white'}`}>{c.label}</span>
              </button>
            );
          })}
          {!checks.length && <p className="text-[14px] text-slate-500">Nenhum item. Adicione em Perfil.</p>}
        </div>
      </Card>

      {!kid && (
        <Card>
          <Title icon={Scale} tone="emerald" title="Peso semanal" sub="Em jejum, sempre no mesmo dia" />
          {cur !== null ? (
            <>
              <div className="mb-3 grid grid-cols-3 gap-2">
                {[
                  { l: 'Atual', v: nf(cur, 1), c: 'text-white' },
                  { l: startKg && cur <= startKg ? 'Perdido' : 'Variação', v: startKg ? nf(Math.abs(startKg - cur), 1) : '—', c: 'text-emerald-300' },
                  { l: 'Faltam', v: user.goalKg ? nf(Math.max(0, cur - user.goalKg), 1) : '—', c: 'text-cyan-300' },
                ].map((x) => (
                  <div key={x.l} className="rounded-2xl bg-slate-950/40 px-3 py-2.5 ring-1 ring-white/5">
                    <div className="text-[12.5px] font-semibold text-slate-400">{x.l}</div>
                    <div className={`text-[24px] font-extrabold leading-tight tabular-nums ${x.c}`}>{x.v}<span className="ml-0.5 text-[13px] text-slate-400">{x.v !== '—' ? 'kg' : ''}</span></div>
                  </div>
                ))}
              </div>
              {startKg && user.goalKg && <Bar pct={(startKg - cur) / (startKg - user.goalKg)} from="#22d3ee" to="#34d399" h="h-2.5" />}
              <p className="mt-2 text-[13px] text-slate-400">
                {user.heightM ? <>IMC {nf(cur / user.heightM ** 2, 1)} · </> : null}
                {pace === null ? 'o ritmo aparece com 2 pesagens a 7+ dias de distância' : pace > 0 ? <>ritmo real <b className="text-slate-200">{nf(pace, 2)} kg/sem</b>{user.goalKg && cur > user.goalKg && <> · meta em ~{Math.ceil((cur - user.goalKg) / pace)} sem</>}</> : 'sem queda nas últimas pesagens'}
              </p>
              <div className="mt-3"><WeightChart weights={weights} origin={u === 'pai' ? s.startDate : sorted[0].date} startKg={startKg} goalKg={user.goalKg} pace={user.pace} /></div>
            </>
          ) : <p className="mb-2 text-[14px] text-slate-400">Registre o primeiro peso. Peso inicial, meta e altura ficam em Perfil.</p>}
          <form onSubmit={addWeight} className="mt-3 flex flex-wrap items-center gap-2">
            <input id="w-date" type="date" value={wf.date} max={todayStr()} onChange={(e) => setWf({ ...wf, date: e.target.value })} className="h-12 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            <input id="w-kg" inputMode="decimal" placeholder="kg ex.: 98,6" value={wf.kg} onChange={(e) => setWf({ ...wf, kg: e.target.value.replace(/[^\d.,]/g, '') })} className="h-12 w-32 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            <button type="submit" className="flex h-12 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 text-[15px] font-extrabold text-slate-950"><Plus size={17} />Registrar</button>
          </form>
          <ul className="mt-3 divide-y divide-white/5">
            {[...sorted].reverse().slice(0, 6).map((x, i, arr) => {
              const prev = arr[i + 1]; const diff = prev ? x.kg - prev.kg : null;
              return (
                <li key={x.date} className="flex items-center justify-between py-2 text-[14.5px]">
                  <span className="text-slate-400">{fmtDate(x.date)}</span>
                  <span className="flex items-center gap-3">
                    {diff !== null && <span className={`tabular-nums font-bold ${diff <= 0 ? 'text-emerald-300' : 'text-orange-300'}`}>{diff > 0 ? '+' : ''}{nf(diff, 1)}</span>}
                    <span className="w-16 text-right font-extrabold tabular-nums text-white">{nf(x.kg, 1)} kg</span>
                    <button type="button" aria-label="Apagar pesagem" onClick={() => up((n) => { n.weights[u] = n.weights[u].filter((y) => y.date !== x.date); })} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-800 hover:text-rose-300"><Trash2 size={15} /></button>
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className={kid ? '' : 'lg:col-span-2'}>
        <Title icon={CalendarRange} tone="slate" title="Últimos 7 dias" sub={kid ? 'Água · refeições em casa · checklist' : 'Água · proteína · checklist completo'} />
        <div className="grid grid-cols-7 gap-1.5">
          {last7.map((d) => {
            const dots = d.empty ? [null, null, null] : kid
              ? [d.water >= user.water, d.home ? d.meals >= d.home : false, d.nChecks ? d.checks >= d.nChecks : false]
              : [d.water >= user.water, d.prot >= protMeta, d.nChecks ? d.checks >= d.nChecks : false];
            return (
              <div key={d.date} className={`flex flex-col items-center gap-1.5 rounded-2xl py-2.5 ${d.today ? 'bg-emerald-400/10 ring-1 ring-emerald-400/40' : 'bg-slate-950/30'}`}>
                <span className="text-[12px] font-bold capitalize text-slate-400">{wdShort(d.date)}</span>
                <span className="text-[14px] font-extrabold tabular-nums text-white">{parseLocal(d.date).getDate()}</span>
                <span className="flex gap-1">{dots.map((v, i) => <i key={i} className={`h-2 w-2 rounded-full ${v === null ? 'bg-slate-700' : v ? ['bg-cyan-400', kid ? 'bg-amber-300' : 'bg-emerald-400', 'bg-sky-300'][i] : 'bg-slate-600'}`} />)}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-400">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-cyan-400" />Água</span>
          <span className="flex items-center gap-1.5"><i className={`h-2 w-2 rounded-full ${kid ? 'bg-amber-300' : 'bg-emerald-400'}`} />{kid ? 'Refeições' : 'Proteína'}</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-300" />Checklist</span>
        </div>
      </Card>

      <div className="lg:col-span-2">
        <TwoTap icon={RotateCcw} label={`Resetar o dia de ${user.name}`} confirmLabel="Toque de novo para zerar" className="w-full" onConfirm={() => up((n) => { n.days[u] = newDay(); })} />
        <p className="mt-2 text-center text-[13px] text-slate-500">Zera água, refeições, extras e checklist de hoje deste perfil. Peso e histórico ficam. A virada do dia é automática.</p>
      </div>
    </div>
  );
}

/* ---------- ABA 2: CARDÁPIO 30 ROTINAS ---------- */
function Cardapio({ s, up, menu, u, openRecipe }) {
  const cur = s.dayRot ?? 0;
  const [sel, setSel] = useState(cur);
  const [school, setSchool] = useState(null);
  const stripRef = useRef(null);
  const day = menu[sel]; const user = s.users[u];
  const kidSchool = school === null ? (sel === cur ? isSchoolDay(todayStr()) : !day.especial) : school;
  const meals = mealsFor(day, u, u === 'filho' ? kidSchool : undefined);
  const tot = meals.reduce((a, m) => ({ k: a.k + m.kcal, p: a.p + m.prot }), { k: 0, p: 0 });
  const doneSet = new Set((s.log || []).filter((l) => l.cycle === s.cycle).map((l) => l.n - 1));
  useEffect(() => {
    const el = stripRef.current?.querySelector(`[data-i="${sel}"]`);
    try { el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch { /* ignora */ }
  }, [sel]);
  const useToday = () => up((n) => { n.dayRot = sel; n.menuPos = sel; n.dayOverride = {}; n.validated = null; USER_ORDER.forEach((x) => { n.days[x].meals = {}; }); });
  return (
    <div className="space-y-4">
      <Card className="!p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[17px] font-extrabold text-white">Cardápio de 30 rotinas</h2>
          <span className="text-[13px] font-semibold text-slate-400">Ciclo {s.cycle} · hoje: rotina {cur + 1}</span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Rotina anterior" onClick={() => { setSel((sel + 29) % 30); setSchool(null); }} className="grid h-12 w-9 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-slate-800"><ChevronLeft size={20} /></button>
          <div ref={stripRef} className="flex min-w-0 flex-1 snap-x snap-mandatory gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            {menu.map((d) => {
              const on = d.i === sel; const isCur = d.i === cur; const ok = doneSet.has(d.i);
              return (
                <button key={d.i} data-i={d.i} type="button" onClick={() => { setSel(d.i); setSchool(null); }}
                  className={`relative flex w-[54px] shrink-0 snap-center flex-col items-center rounded-2xl py-2 transition ${on ? 'bg-gradient-to-b from-emerald-400 to-cyan-400 text-slate-950' : d.especial ? 'bg-amber-300/10 text-slate-200 ring-1 ring-amber-200/15' : 'bg-slate-800/70 text-slate-200 ring-1 ring-white/[.06]'}`}>
                  <span className={`text-[11px] font-bold ${on ? 'text-slate-900' : 'text-slate-400'}`}>Rotina</span>
                  <span className="text-[18px] font-extrabold leading-tight tabular-nums">{d.n}</span>
                  <span className={`text-[10.5px] font-semibold ${on ? 'text-slate-900' : isCur ? 'text-emerald-300' : ok ? 'text-emerald-400/80' : 'text-slate-500'}`}>{isCur ? 'hoje' : ok ? 'feita' : d.especial ? 'especial' : ''}&nbsp;</span>
                </button>
              );
            })}
          </div>
          <button type="button" aria-label="Próxima rotina" onClick={() => { setSel((sel + 1) % 30); setSchool(null); }} className="grid h-12 w-9 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-slate-800"><ChevronRight size={20} /></button>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-extrabold text-white">Rotina {day.n}{day.especial ? ' · especial' : ''}</h2>
            <p className="text-[14px] text-slate-400">Porções de {user.name}{sel === cur ? ' · é a de hoje' : doneSet.has(sel) ? ' · já concluída neste ciclo' : ''}</p>
          </div>
          {!user.kid ? (
            <div className="flex gap-2">
              <span className="rounded-xl bg-orange-400/10 px-3 py-2 text-[14px] font-bold tabular-nums text-orange-200 ring-1 ring-orange-300/20">{nf(tot.k)} kcal</span>
              <span className="rounded-xl bg-emerald-400/10 px-3 py-2 text-[14px] font-bold tabular-nums text-emerald-200 ring-1 ring-emerald-300/20">{tot.p} g prot</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/50 p-1">
              {[[true, 'Dia de escola'], [false, 'Em casa']].map(([v, l]) => (
                <button key={l} type="button" aria-pressed={kidSchool === v} onClick={() => setSchool(v)} className={`min-h-[40px] rounded-lg px-3 text-[13.5px] font-bold ${kidSchool === v ? 'bg-amber-300 text-slate-950' : 'text-slate-300'}`}>{l}</button>
              ))}
            </div>
          )}
        </div>
        {sel !== cur && (
          <div className="mt-3"><TwoTap icon={Play} label="Usar esta rotina hoje" confirmLabel="Confirmar: troca a rotina de hoje" className="w-full" onConfirm={useToday} /></div>
        )}
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {meals.map((m) => {
          const I = MEAL_ICON[m.id] || Utensils;
          if (m.school) {
            return (
              <Card key={m.id} className="!bg-none !bg-slate-900/40">
                <div className="flex items-center gap-3"><IconBadge icon={School} tone="slate" /><div><h3 className="text-[17px] font-extrabold text-slate-300">Café da manhã e almoço na escola</h3><p className="text-[13px] text-slate-500">Em dia de escola ele come em casa a partir do lanche das 17h30</p></div></div>
              </Card>
            );
          }
          return (
            <Card key={m.id}>
              <div className="mb-3 flex items-center gap-3">
                <IconBadge icon={I} tone={user.kid ? 'orange' : 'emerald'} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] font-extrabold text-white">{m.name}</h3>
                  <p className="flex items-center gap-1 text-[13px] text-slate-400"><Clock size={13} />{m.time}{!user.kid && <> · <b className="text-slate-200">{m.kcal} kcal</b> · <b className="text-slate-200">{m.prot} g prot</b></>}</p>
                </div>
              </div>
              <p className="mb-2 text-[15.5px] font-bold leading-snug text-emerald-100">{m.dish}</p>
              {m.hint && <p className="mb-2 text-[13px] font-semibold text-amber-200/80">{m.hint}</p>}
              <ItemList items={m.items} dot={user.kid ? 'bg-amber-300' : 'bg-emerald-400'} />
              {m.recipe && <button type="button" onClick={() => openRecipe(m.recipe)} className="mt-3 flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-[14px] font-bold text-cyan-200 ring-1 ring-white/10 hover:bg-slate-700"><BookOpen size={15} />Ver receita</button>}
              {(m.id === 'almoco' || m.id === 'jantar') && !user.kid && <p className="mt-2 text-[12.5px] text-slate-500">Mesmo prato para a família toda, mudando só a porção. Proteína primeiro no prato.</p>}
            </Card>
          );
        })}
      </div>

      <Card>
        <Title icon={CalendarRange} tone="sky" title="As 30 rotinas" sub="Almoço e jantar da família · toque para abrir" />
        <div className="space-y-1.5">
          {menu.map((d) => (
            <button key={d.i} type="button" onClick={() => { setSel(d.i); setSchool(null); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* ignora */ } }}
              className={`grid w-full grid-cols-[64px_minmax(0,1fr)] items-center gap-3 rounded-2xl px-3 py-2.5 text-left sm:grid-cols-[72px_minmax(0,1fr)_minmax(0,1fr)] ${d.i === sel ? 'bg-emerald-400/10 ring-1 ring-emerald-400/40' : d.i === cur ? 'bg-slate-800 ring-1 ring-white/10' : 'bg-slate-950/30 hover:bg-slate-800/60'}`}>
              <span className="text-[14px] font-extrabold text-slate-200">Rotina {d.n}<span className={`block text-[11.5px] font-bold ${doneSet.has(d.i) ? 'text-emerald-400/80' : d.especial ? 'text-amber-200/80' : 'text-slate-500'}`}>{d.i === cur ? 'hoje' : doneSet.has(d.i) ? 'feita' : d.especial ? 'especial' : ''}</span></span>
              <span className="min-w-0 sm:contents">
                <span className="block text-[14px] leading-snug text-slate-200"><span className="text-[12px] font-semibold text-slate-500 sm:hidden">Almoço · </span>{DISH_NAME(d.almoco)}</span>
                <span className="block text-[14px] leading-snug text-slate-200"><span className="text-[12px] font-semibold text-slate-500 sm:hidden">Jantar · </span>{DISH_NAME(d.jantar)}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12.5px] text-slate-500">As rotinas especiais têm pratos de fim de semana, mas você usa quando quiser. Depois da 30, o ciclo recomeça.</p>
      </Card>
    </div>
  );
}

/* ---------- PERFIL (editor por usuário) ---------- */
function Perfil({ s, up, u, onClose }) {
  const user = s.users[u];
  const [d, setD] = useState(() => JSON.parse(JSON.stringify(user)));
  const [nc, setNc] = useState('');
  const set = (k, v) => setD({ ...d, [k]: v });
  const save = () => {
    up((n) => {
      const x = { ...d };
      ['kcal', 'prot', 'protKg', 'water', 'creatina', 'startKg', 'goalKg', 'heightM', 'pace'].forEach((k) => { if (k in x) x[k] = num(x[k]); });
      if (!x.kid) { x.kcal = x.kcal || 2000; x.kcalMin = x.kcal - 100; x.kcalMax = x.kcal + 100; x.prot = x.prot || 100; }
      x.water = x.water || 2000; x.name = (x.name || '').trim().slice(0, 20) || user.name;
      n.users[u] = x;
    });
    onClose();
  };
  const fields = d.kid ? [['water', 'Água (ml/dia)']] : [['kcal', 'Calorias (kcal/dia)'], ['protKg', 'Proteína (g por kg)'], ['prot', 'Proteína fixa (g/dia)'], ['water', 'Água (ml/dia)'], ['creatina', 'Creatina (g/dia)'], ['startKg', 'Peso inicial (kg)'], ['goalKg', 'Meta de peso (kg)'], ['heightM', 'Altura (m)'], ['pace', 'Ritmo planejado (kg/sem)']];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Perfil">
      <div className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-gradient-to-b from-slate-800 to-slate-900 p-5 ring-1 ring-white/10 sm:rounded-3xl" style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
        <div className="mb-4 flex items-center gap-3">
          <IconBadge icon={UICON[u]} tone={u === 'pai' ? 'emerald' : u === 'esposa' ? 'rose' : 'orange'} />
          <h2 className="flex-1 text-[19px] font-extrabold text-white">Perfil</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-xl bg-slate-800 text-slate-300 ring-1 ring-white/10"><X size={18} /></button>
        </div>
        <label htmlFor="p-name" className="block text-[13px] font-semibold text-slate-400">Nome
          <input id="p-name" value={d.name} onChange={(e) => set('name', e.target.value)} className="mt-1 block h-12 w-full rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {fields.map(([k, l]) => (
            <label key={k} htmlFor={`p-${k}`} className="block text-[13px] font-semibold text-slate-400">{l}
              <input id={`p-${k}`} inputMode="decimal" value={d[k] ?? ''} onChange={(e) => set(k, e.target.value.replace(/[^\d.,]/g, ''))} className="mt-1 block h-12 w-full rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            </label>
          ))}
        </div>
        {!d.kid && <p className="mt-2 text-[12.5px] text-slate-500">Com proteína por kg preenchida, a meta acompanha o último peso registrado (a fixa vale só sem peso). Para ganhar ou preservar massa magra perdendo gordura, 1,6 a 2,2 g/kg com treino de força é a faixa mais usada; confirme com nutricionista ou médico. A faixa de calorias fica em ±100 kcal da meta.</p>}
        <h3 className="mb-2 mt-5 text-[15px] font-extrabold text-white">Checklist diário</h3>
        <ul className="space-y-1.5">
          {d.checks.map((c) => (
            <li key={c.id} className="flex items-center gap-2 rounded-xl bg-slate-950/40 py-1 pl-3 pr-1">
              <span className="min-w-0 flex-1 text-[15px] text-slate-200">{c.label}</span>
              <button type="button" aria-label={`Remover ${c.label}`} onClick={() => set('checks', d.checks.filter((x) => x.id !== c.id))} className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 hover:text-rose-300"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); const t = nc.trim(); if (!t) return; set('checks', [...d.checks, { id: `c-${uid()}`, label: t.slice(0, 50) }]); setNc(''); }} className="mt-2 flex gap-2">
          <input id="p-newcheck" placeholder="Novo item do checklist" value={nc} onChange={(e) => setNc(e.target.value)} className="h-12 min-w-0 flex-1 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
          <button type="submit" className="grid h-12 w-12 place-items-center rounded-xl bg-slate-700 text-white"><Plus size={18} /></button>
        </form>
        <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-2">
          <button type="button" onClick={() => setD(JSON.parse(JSON.stringify(DEFAULT_USERS[u])))} className="min-h-[50px] rounded-2xl bg-slate-800 px-4 text-[14px] font-bold text-slate-300 ring-1 ring-white/10">Padrão</button>
          <button type="button" onClick={save} className="min-h-[50px] rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[16px] font-extrabold text-slate-950">Salvar</button>
        </div>
      </div>
    </div>
  );
}
/* ---------- timer UI ---------- */
function TimerPanel({ tm }) {
  const { t, left } = tm;
  const [custom, setCustom] = useState('');
  const pct = t ? (t.total ? 1 - left / t.total : 0) : 0;
  return (
    <Card>
      <Title icon={Timer} tone="orange" title="Timer de cozinha" sub={t ? t.label : 'Escolha um tempo ou use o botão de cada passo'} />
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div className="w-40 shrink-0">
          <Ring pct={pct} color={t?.done ? '#fb7185' : '#fb923c'} color2={t?.done ? '#f43f5e' : '#fbbf24'}>
            <div>
              <div className={`text-[36px] font-extrabold leading-none tabular-nums ${t?.done ? 'animate-pulse text-rose-300' : 'text-white'}`}>{mmss(left)}</div>
              <div className="mt-1 text-[12px] font-semibold text-slate-400">{t?.done ? 'Pronto!' : t?.running ? 'rodando' : t ? 'pausado' : 'parado'}</div>
            </div>
          </Ring>
        </div>
        <div className="w-full space-y-2">
          {t && (
            <div className="grid grid-cols-3 gap-2">
              {t.done ? (
                <button type="button" onClick={tm.clear} className="col-span-3 flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-rose-500 text-[16px] font-extrabold text-white"><BellRing size={18} />Parar alarme</button>
              ) : (
                <>
                  <button type="button" onClick={t.running ? tm.pause : tm.resume} className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-orange-400 to-amber-300 text-[15px] font-extrabold text-slate-950">{t.running ? <><Pause size={17} />Pausar</> : <><Play size={17} />Seguir</>}</button>
                  <button type="button" onClick={() => tm.add(60)} className="min-h-[50px] rounded-2xl bg-slate-800 text-[15px] font-extrabold text-slate-200 ring-1 ring-white/10">+1 min</button>
                  <button type="button" onClick={tm.clear} className="flex min-h-[50px] items-center justify-center gap-1 rounded-2xl bg-slate-800 text-[15px] font-bold text-slate-300 ring-1 ring-white/10"><X size={16} />Zerar</button>
                </>
              )}
            </div>
          )}
          <div className="grid grid-cols-4 gap-2">
            {TIMER_PRESETS.map((m) => <Chip key={m} onClick={() => tm.start(m, `Timer de ${m} min`)}>{m} min</Chip>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); const v = parseFloat(custom.replace(',', '.')); if (v > 0 && v <= 240) { tm.start(v, `Timer de ${nf(v, v % 1 ? 1 : 0)} min`); setCustom(''); } }} className="flex gap-2">
            <input id="t-custom" inputMode="decimal" placeholder="Outro tempo (min)" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^\d.,]/g, ''))} className="h-11 min-w-0 flex-1 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-400" />
            <button type="submit" className="flex h-11 items-center gap-1 rounded-xl bg-slate-800 px-4 text-[14px] font-extrabold text-orange-200 ring-1 ring-white/10"><Play size={15} />Iniciar</button>
          </form>
        </div>
      </div>
    </Card>
  );
}
function MiniTimer({ tm, goTo }) {
  const { t, left } = tm;
  if (!t) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 md:bottom-6">
      <div className={`pointer-events-auto flex items-center gap-2 rounded-2xl py-2 pl-3 pr-2 shadow-2xl ring-1 ${t.done ? 'bg-rose-500 ring-rose-300/50' : 'bg-slate-800/95 ring-white/10 backdrop-blur'}`}>
        <button type="button" onClick={goTo} className="flex items-center gap-2 text-left">
          <Timer size={18} className={t.done ? 'text-white' : 'text-orange-300'} />
          <span className="text-[20px] font-extrabold tabular-nums text-white">{mmss(left)}</span>
          <span className="max-w-[120px] truncate text-[13px] font-semibold text-slate-200/80">{t.done ? 'Pronto!' : t.label}</span>
        </button>
        {t.done ? <button type="button" onClick={tm.clear} className="h-10 rounded-xl bg-white/20 px-3 text-[14px] font-extrabold text-white">Parar</button>
          : <button type="button" aria-label={t.running ? 'Pausar' : 'Seguir'} onClick={t.running ? tm.pause : tm.resume} className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white">{t.running ? <Pause size={17} /> : <Play size={17} />}</button>}
      </div>
    </div>
  );
}

/* ---------- ABA 3: RECEITAS ---------- */
function Receitas({ tm, s, up }) {
  const open = s.openRecipe === undefined ? RECIPES[0].id : s.openRecipe;
  const setOpen = (id) => up((n) => { n.openRecipe = id; });
  const [done, setDone] = useState({});
  return (
    <div className="space-y-4">
      <TimerPanel tm={tm} />
      {RECIPES.map((r) => {
        const isOpen = open === r.id;
        return (
          <Card key={r.id} className="!p-0 overflow-hidden">
            <button type="button" onClick={() => setOpen(isOpen ? null : r.id)} className="flex w-full items-center gap-3 p-4 text-left sm:p-5" aria-expanded={isOpen}>
              <IconBadge icon={ChefHat} tone={isOpen ? 'emerald' : 'slate'} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] font-extrabold leading-snug text-white">{r.name}</h3>
                <p className="text-[13px] text-slate-400">{r.tag} · {r.yield} · {r.time}</p>
              </div>
              <ChevronDown size={20} className={`shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            <div className="grid grid-cols-4 gap-px border-y border-white/5 bg-white/5">
              {[['kcal', r.macros.kcal, 'text-orange-300'], ['prot', `${r.macros.prot} g`, 'text-emerald-300'], ['carb', `${r.macros.carb} g`, 'text-cyan-300'], ['gord', `${r.macros.fat} g`, 'text-sky-300']].map(([l, v, c]) => (
                <div key={l} className="bg-slate-900/80 py-2.5 text-center"><div className={`text-[18px] font-extrabold tabular-nums ${c}`}>{v}</div><div className="text-[12px] font-semibold text-slate-500">{l} / porção</div></div>
              ))}
            </div>
            {isOpen && (
              <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <div>
                  <h4 className="mb-2 text-[14px] font-extrabold text-slate-300">Ingredientes</h4>
                  <ul className="space-y-1.5">{r.ingredients.map((i) => <li key={i} className="flex gap-2 text-[15px] leading-snug text-slate-200"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />{i}</li>)}</ul>
                </div>
                <div>
                  <h4 className="mb-2 text-[14px] font-extrabold text-slate-300">Modo de preparo</h4>
                  <ol className="space-y-2">
                    {r.steps.map((st, i) => {
                      const k = `${r.id}-${i}`; const ok = !!done[k];
                      return (
                        <li key={k} className={`flex gap-3 rounded-2xl p-3 ring-1 ${ok ? 'bg-emerald-400/10 ring-emerald-400/30' : 'bg-slate-950/40 ring-white/5'}`}>
                          <button type="button" aria-label={`Passo ${i + 1} feito`} aria-pressed={ok} onClick={() => setDone({ ...done, [k]: !ok })}
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[14px] font-extrabold ${ok ? 'bg-emerald-400 text-slate-950' : 'bg-slate-700 text-slate-200'}`}>{ok ? <Check size={16} strokeWidth={3} /> : i + 1}</button>
                          <div className="min-w-0 flex-1">
                            <p className={`text-[15px] leading-snug ${ok ? 'text-slate-400 line-through' : 'text-slate-100'}`}>{st.t}</p>
                            {st.min && <button type="button" onClick={() => tm.start(st.min, `${r.name.split(' ')[0]} · passo ${i + 1}`)} className="mt-2 flex min-h-[40px] items-center gap-1.5 rounded-xl bg-orange-400/15 px-3 text-[14px] font-extrabold text-orange-200 ring-1 ring-orange-300/25 hover:bg-orange-400/25"><Timer size={15} />Timer {st.min} min</button>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            )}
          </Card>
        );
      })}
      <p className="px-1 text-[13px] text-slate-500">Macros estimados pela tabela TACO, por porção (receita ÷ 4). Variação real de ±10%.</p>
    </div>
  );
}

/* ---------- porcionar: saquinhos planejados × feitos no freezer ---------- */
function Porcionar({ s, up, menu }) {
  const bags = useMemo(() => meatBags(menu), [menu]);
  const [open, setOpen] = useState(null);
  const total = bags.reduce((a, m) => a + m.groups.reduce((x, g) => x + g.count, 0), 0);
  const inFreezer = bags.reduce((a, m) => a + m.groups.reduce((x, g) => x + ((s.bags || {})[bagKey(m.meat, g.small, g.g)] || 0), 0), 0);
  const setBag = (k, v) => up((n) => { n.bags = { ...(n.bags || {}) }; n.bags[k] = Math.max(0, v); });
  return (
    <Card>
      <Title icon={Snowflake} tone="sky" title="Porcionar e congelar" sub={`${inFreezer} de ${total} saquinhos no freezer · 1 saquinho = 1 refeição da família`} />
      <p className="mb-3 text-[13.5px] leading-snug text-slate-400">O peso de cada saquinho é cru e já soma as porções de vocês três. Confirme quantos fez; ao validar uma rotina, o saquinho usado sai do freezer.</p>
      <div className="space-y-2">
        {bags.map((m) => {
          const isOpen = open === m.meat; const n = m.groups.reduce((x, g) => x + g.count, 0);
          const made = m.groups.reduce((x, g) => x + ((s.bags || {})[bagKey(m.meat, g.small, g.g)] || 0), 0);
          const have = (s.stock || {})[m.meat] || 0;
          return (
            <div key={m.meat} className="rounded-2xl bg-slate-950/40 ring-1 ring-white/5">
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : m.meat)} className="flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-extrabold tabular-nums ${made >= n ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200'}`}>{made}</span>
                <span className="min-w-0 flex-1"><span className="block text-[15.5px] font-extrabold text-white">{m.n}</span><span className="block text-[13px] text-slate-400">{made} de {n} feitos · {kgf(m.total)} no ciclo{s.stockOn ? ` · em casa ${stockFmt(m.meat, have)}` : ''}</span></span>
                <ChevronDown size={18} className={`shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="space-y-2 border-t border-white/5 px-3 pb-3 pt-2">
                  {m.groups.map((g) => {
                    const k = bagKey(m.meat, g.small, g.g); const v = (s.bags || {})[k] || 0;
                    return (
                      <div key={k} className="rounded-xl bg-slate-900/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0"><span className="block text-[15px] font-extrabold text-white">{g.count} × {g.g} g</span><span className={`text-[12.5px] font-bold ${g.small ? 'text-amber-200' : 'text-sky-200'}`}>{g.small ? 'café e lanche' : 'almoço e jantar'}</span></span>
                          <span className="flex shrink-0 items-center gap-1">
                            <button type="button" aria-label="Menos um saquinho" onClick={() => setBag(k, v - 1)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-800 text-slate-200"><Minus size={16} /></button>
                            <span className="w-12 text-center text-[16px] font-extrabold tabular-nums text-white">{v}<span className="text-[12px] text-slate-500">/{g.count}</span></span>
                            <button type="button" aria-label="Mais um saquinho" onClick={() => setBag(k, v + 1)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-800 text-slate-200"><Plus size={16} /></button>
                          </span>
                        </div>
                        {v < g.count && <button type="button" onClick={() => setBag(k, g.count)} className="mt-2 min-h-[38px] rounded-lg bg-sky-400/10 px-3 text-[13px] font-bold text-sky-200 ring-1 ring-sky-300/20">Fiz todos</button>}
                        <p className="mt-2 text-[12.5px] leading-snug text-slate-400">{g.dishes.join(' · ')}</p>
                        <div className="mt-2 flex flex-wrap gap-1">{g.days.map((d) => <span key={`${d.n}${d.meal}`} className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[12px] font-bold text-slate-300">Rotina {d.n} · {MEAL_NAME[d.meal]}</span>)}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------- confirmação de compra (quanto comprou) ---------- */
function BuyEditor({ id, suggestG, onConfirm, onCancel }) {
  const iu = inputUnit(id);
  const sug = Math.max(iu.step, Math.ceil((suggestG || iu.mult) / iu.mult / iu.step - 1e-9) * iu.step);
  const [v, setV] = useState(String(sug).replace('.', ','));
  const val = num(v) ?? 0;
  return (
    <div className="mx-2 mb-2 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-emerald-400/30">
      <p className="mb-2 text-[13px] font-semibold text-slate-300">Quanto vocês compraram?</p>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Diminuir" onClick={() => setV(String(Math.max(0, +(val - iu.step).toFixed(2))).replace('.', ','))} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-800 text-white"><Minus size={18} /></button>
        <input id={`buy-${id}`} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.,]/g, ''))} className="h-12 w-20 min-w-0 rounded-xl bg-slate-900 px-2 text-center text-[18px] font-extrabold text-white ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
        <button type="button" aria-label="Aumentar" onClick={() => setV(String(+(val + iu.step).toFixed(2)).replace('.', ','))} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-800 text-white"><Plus size={18} /></button>
        <span className="min-w-0 text-[14px] font-semibold text-slate-400">{iu.label}</span>
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <button type="button" onClick={() => onConfirm(val * iu.mult)} className="min-h-[46px] rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[15px] font-extrabold text-slate-950">Confirmar e guardar na despensa</button>
        <button type="button" onClick={onCancel} className="min-h-[46px] rounded-xl px-4 text-[14px] font-bold text-slate-400">Cancelar</button>
      </div>
    </div>
  );
}

/* ---------- ABA 4: COMPRAS ---------- */
function Compras({ s, up, menu }) {
  const view = ['lista', 'despensa', 'nota'].includes(s.shop.view) ? s.shop.view : 'lista';
  const VIEWS = [['lista', 'Lista', ShoppingCart], ['despensa', 'Despensa', Package], ['nota', 'Nota fiscal', Receipt]];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/70 p-1 ring-1 ring-white/[.07]">
        {VIEWS.map(([id, l, I]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => up((n) => { n.shop.view = id; })}
            className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl text-[14px] font-extrabold transition ${view === id ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}><I size={16} />{l}</button>
        ))}
      </div>
      {view === 'lista' && <Lista s={s} up={up} menu={menu} />}
      {view === 'despensa' && <Despensa s={s} up={up} menu={menu} />}
      {view === 'nota' && <NotaFiscal s={s} up={up} menu={menu} />}
    </div>
  );
}
const blockOf = (pos) => WEEK_RANGES.findIndex(([a, b]) => pos >= a && pos <= b);

function Lista({ s, up, menu }) {
  const sh = s.shop;
  const mode = ['mes', 's0', 's1', 's2', 's3', 'total'].includes(sh.mode) ? sh.mode : 'mes';
  const [form, setForm] = useState({ name: '', qty: '' });
  const [closed, setClosed] = useState({});
  const [copied, setCopied] = useState('');
  const [buying, setBuying] = useState(null);
  const cats = useMemo(() => shopping(menu, s.users, mode), [menu, s.users, mode]);
  const stock = s.stock || {};
  const key = (id) => `${mode}:${id}`;
  const extras = sh.extras.map((e) => ({ ...e, n: e.name, q: e.qty, extra: true }));
  const rowInfo = (i) => {
    if (!s.stockOn || !i.g) return { buyG: i.g || 0, q: i.q, have: 0, covered: false };
    const have = stock[i.id] || 0; const buyG = Math.max(0, i.g - have);
    return { buyG, have, covered: buyG <= i.g * 0.05, q: buyG <= i.g * 0.05 ? 'Já tem' : buyLabel(i.id, buyG) };
  };
  const allRows = cats.flatMap((c) => c.items);
  const isDone = (i) => !!sh.checked[key(i.id)] || rowInfo(i).covered;
  const got = allRows.filter(isDone).length + extras.filter((e) => sh.checked[`x:${e.id}`]).length;
  const totalN = allRows.length + extras.length;
  const cur = blockOf(s.menuPos ?? 0);
  const range = (m) => {
    if (m === 'mes' || m === 'total') return 'Rotinas 1 a 30';
    const [a, b] = WEEK_RANGES[Number(m.slice(1))]; return `Rotinas ${a + 1} a ${b + 1}${Number(m.slice(1)) === cur ? ' · atual' : ''}`;
  };
  const MODES = [
    { id: 'mes', l: 'Compra do mês', I: Snowflake },
    { id: 's0', l: 'Feira 1', I: Store }, { id: 's1', l: 'Feira 2', I: Store },
    { id: 's2', l: 'Feira 3', I: Store }, { id: 's3', l: 'Feira 4', I: Store },
    { id: 'total', l: 'Tudo', I: ShoppingCart },
  ];
  const confirmBuy = (i, g) => up((n) => {
    const k = key(i.id);
    n.stock = addStock(n.stock || {}, { [i.id]: g }); n.stockOn = true;
    n.shop.checked[k] = g || true;
    n.purchases = [...(n.purchases || []), { date: todayStr(), id: i.id, g, src: 'lista' }].slice(-500);
    setBuying(null);
  });
  const toggle = (i) => {
    const k = key(i.id); const was = sh.checked[k];
    if (was) {
      up((n) => { if (typeof was === 'number') n.stock = subStock(n.stock || {}, { [i.id]: was }); delete n.shop.checked[k]; });
      return;
    }
    if (!i.g) { up((n) => { n.shop.checked[k] = true; }); return; }
    setBuying(buying === i.id ? null : i.id);
  };
  const copy = async () => {
    const lines = [`${MODES.find((m) => m.id === mode).l} (${range(mode)})`];
    cats.forEach((c) => {
      const left = c.items.filter((i) => !isDone(i));
      if (!left.length) return;
      lines.push('', c.name.toUpperCase());
      left.forEach((i) => lines.push(`- ${i.n}: ${rowInfo(i).q}`));
    });
    const ex = extras.filter((e) => !sh.checked[`x:${e.id}`]);
    if (ex.length) { lines.push('', 'EXTRAS'); ex.forEach((e) => lines.push(`- ${e.n}${e.q ? `: ${e.q}` : ''}`)); }
    try { await navigator.clipboard.writeText(lines.join('\n')); setCopied('Lista copiada. Cole no WhatsApp.'); } catch { setCopied('Não deu para copiar aqui.'); }
    setTimeout(() => setCopied(''), 3500);
  };
  const add = (e) => {
    e.preventDefault(); if (!form.name.trim()) return;
    up((n) => { n.shop.extras.push({ id: uid(), name: form.name.trim().slice(0, 60), qty: form.qty.trim().slice(0, 20) }); });
    setForm({ name: '', qty: '' });
  };
  const CAT_ICON = { Carrot, Sandwich, Beef, Egg, Wheat, Pill };
  return (
    <>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <div className="flex w-max gap-2">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { setBuying(null); up((n) => { n.shop.mode = m.id; }); }}
              className={`flex min-h-[48px] flex-col items-start justify-center rounded-2xl px-3.5 text-left transition ${mode === m.id ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950' : 'bg-slate-800/80 text-slate-200 ring-1 ring-white/10'}`}>
              <span className="flex items-center gap-1.5 text-[14px] font-extrabold"><m.I size={15} />{m.l}</span>
              <span className={`text-[11.5px] font-semibold ${mode === m.id ? 'text-slate-900/80' : 'text-slate-500'}`}>{range(m.id)}</span>
            </button>
          ))}
        </div>
      </div>

      <Card>
        <div className="flex items-center gap-3">
          <IconBadge icon={mode === 'mes' ? Snowflake : mode === 'total' ? ShoppingCart : Store} tone="emerald" size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-extrabold leading-tight text-white">{MODES.find((m) => m.id === mode).l}</h2>
            <p className="text-[13px] text-slate-400">
              {mode === 'mes' && 'Carnes, grãos, leite e suplementos para 30 rotinas.'}
              {mode[0] === 's' && 'Perecíveis desse bloco de rotinas.'}
              {mode === 'total' && 'Tudo somado, para orçar.'}
              {s.stockOn ? ' Já desconta o que tem na despensa.' : ''}
            </p>
          </div>
          <div className="text-right"><div className="text-[28px] font-extrabold leading-none tabular-nums text-white">{got}<span className="text-[15px] text-slate-400">/{totalN}</span></div><div className="text-[12px] font-semibold text-slate-400">resolvidos</div></div>
        </div>
        <div className="mt-4"><Bar pct={totalN ? got / totalN : 0} from="#34d399" to="#22d3ee" h="h-3.5" /></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Chip active={sh.hide} onClick={() => up((n) => { n.shop.hide = !n.shop.hide; })} className="flex items-center gap-1.5">{sh.hide ? <EyeOff size={16} /> : <Eye size={16} />}{sh.hide ? 'Mostrar todos' : 'Ocultar resolvidos'}</Chip>
          <Chip onClick={copy} className="flex items-center gap-1.5"><Copy size={16} />Copiar o que falta</Chip>
        </div>
        {copied && <p className="mt-2 text-[13px] font-semibold text-emerald-300" role="status">{copied}</p>}
        <p className="mt-3 text-[12.5px] text-slate-500">Ao marcar um item, confirme quanto comprou: vai direto para a despensa. Desmarcar tira de volta.</p>
      </Card>

      {(mode === 'mes' || mode === 'total') && <Porcionar s={s} up={up} menu={menu} />}

      {cats.map((c) => {
        const I = CAT_ICON[c.icon] || ShoppingCart;
        const items = sh.hide ? c.items.filter((i) => !isDone(i)) : c.items;
        const cGot = c.items.filter(isDone).length;
        const isClosed = !!closed[c.id];
        return (
          <Card key={c.id} className="!p-0 overflow-hidden">
            <button type="button" aria-expanded={!isClosed} onClick={() => setClosed({ ...closed, [c.id]: !isClosed })} className="flex w-full items-center gap-3 p-4 text-left">
              <IconBadge icon={I} tone={cGot === c.items.length ? 'emerald' : 'slate'} />
              <div className="min-w-0 flex-1"><h3 className="text-[16px] font-extrabold text-white">{c.name}</h3><p className="text-[13px] text-slate-400">{cGot} de {c.items.length}</p></div>
              <ChevronDown size={20} className={`text-slate-400 transition ${isClosed ? '-rotate-90' : ''}`} />
            </button>
            {!isClosed && (
              <div className="border-t border-white/5 px-2 pb-2 pt-1">
                {items.length === 0 && <p className="px-3 py-4 text-[14px] text-slate-500">Tudo resolvido nessa seção.</p>}
                {items.map((i) => {
                  const ck = sh.checked[key(i.id)]; const info = rowInfo(i); const done = !!ck || info.covered;
                  return (
                    <div key={i.id}>
                      <button type="button" aria-pressed={!!ck} onClick={() => toggle(i)} className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/[.03]">
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 ${done ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-500'}`}>{done && <Check size={16} strokeWidth={3.2} />}</span>
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[15.5px] font-bold leading-snug ${done ? 'text-slate-500 line-through' : 'text-white'}`}>{i.n}</span>
                          <span className="block text-[12.5px] leading-snug text-slate-500">
                            {typeof ck === 'number' ? `Comprado: ${stockFmt(i.id, ck)}` : info.covered ? `Em casa: ${stockFmt(i.id, info.have)}, cobre o período` : s.stockOn && info.have > 0 ? `Em casa: ${stockFmt(i.id, info.have)} · precisa ${stockFmt(i.id, i.g)}` : i.note}
                          </span>
                        </span>
                        <span className={`max-w-[46%] shrink-0 rounded-lg px-2 py-1 text-right text-[14px] font-extrabold leading-tight tabular-nums ${done ? 'text-slate-500' : 'bg-slate-950/50 text-emerald-200'}`}>{info.q}</span>
                      </button>
                      {buying === i.id && <BuyEditor id={i.id} suggestG={info.buyG * (SHOP_ITEMS[i.id]?.m || 1)} onConfirm={(g) => confirmBuy(i, g)} onCancel={() => setBuying(null)} />}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        );
      })}

      <Card>
        <Title icon={Plus} tone="cyan" title="Itens extras" sub="Aparecem em todas as listas até você remover" />
        {extras.length > 0 && (
          <div className="mb-3">
            {extras.map((e) => {
              const on = !!sh.checked[`x:${e.id}`];
              return (
                <div key={e.id} className="flex items-center gap-1">
                  <button type="button" aria-pressed={on} onClick={() => up((n) => { if (n.shop.checked[`x:${e.id}`]) delete n.shop.checked[`x:${e.id}`]; else n.shop.checked[`x:${e.id}`] = true; })} className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 text-left hover:bg-white/[.03]">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 ${on ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-500'}`}>{on && <Check size={16} strokeWidth={3.2} />}</span>
                    <span className={`min-w-0 flex-1 text-[15.5px] font-bold ${on ? 'text-slate-500 line-through' : 'text-white'}`}>{e.n}</span>
                    {e.q && <span className="shrink-0 text-[14px] font-extrabold text-emerald-200">{e.q}</span>}
                  </button>
                  <button type="button" aria-label="Remover item" onClick={() => up((n) => { n.shop.extras = n.shop.extras.filter((x) => x.id !== e.id); delete n.shop.checked[`x:${e.id}`]; })} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-800 hover:text-rose-300"><Trash2 size={16} /></button>
                </div>
              );
            })}
          </div>
        )}
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
          <input id="s-name" placeholder="Item (ex.: papel-toalha)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-12 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
          <input id="s-qty" placeholder="Qtd." value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className="h-12 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
          <button type="submit" className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 text-[15px] font-extrabold text-slate-950"><Plus size={17} />Adicionar</button>
        </form>
      </Card>
    </>
  );
}

/* ---------- DESPENSA ---------- */
function Despensa({ s, up, menu }) {
  const stock = s.stock || {};
  const avg = useMemo(() => avgDaily(menu), [menu]);
  const bought = useMemo(() => new Set((s.purchases || []).map((p) => p.id)), [s.purchases]);
  const [edit, setEdit] = useState(null);
  const [ev, setEv] = useState('');
  const [man, setMan] = useState({ id: '', v: '' });
  const done = new Set((s.log || []).filter((l) => l.cycle === s.cycle).map((l) => l.n - 1));
  const feas = useMemo(() => (s.stockOn ? Array.from({ length: 30 }, (_, i) => ({ i, f: feasibility(routineNeeds(menu, i), stock) })) : []), [menu, stock, s.stockOn]);
  const okList = feas.filter((x) => x.f.ok && !done.has(x.i));
  const blockers = {};
  feas.filter((x) => !x.f.ok).forEach((x) => x.f.hard.forEach((h) => { blockers[h.id] = (blockers[h.id] || 0) + 1; }));
  const ids = Object.keys(SHOP_ITEMS).filter((id) => avg[id] || stock[id]);
  const status = (id) => {
    const g = stock[id] || 0; const a = avg[id] || 0; const days = a ? g / a : Infinity;
    if (!bought.has(id) && g <= 0) return { k: 'nao', l: 'Não comprado', c: 'bg-slate-700 text-slate-300', days };
    if (g <= a * 0.25) return { k: 'acabou', l: 'Acabou', c: 'bg-rose-400/20 text-rose-200', days };
    if (days < 3) return { k: 'acabando', l: `Acabando · ${Math.max(1, Math.floor(days))} dia${Math.floor(days) > 1 ? 's' : ''}`, c: 'bg-orange-400/20 text-orange-200', days };
    return { k: 'ok', l: Number.isFinite(days) ? `${Math.floor(days)} dias` : 'Em casa', c: 'bg-emerald-400/15 text-emerald-200', days };
  };
  const counts = ids.reduce((a, id) => { a[status(id).k] = (a[status(id).k] || 0) + 1; return a; }, {});
  const saveEdit = (id) => { const iu = inputUnit(id); const v = num(ev); if (v === null || v < 0) return; up((n) => { n.stock = { ...(n.stock || {}), [id]: v * iu.mult }; n.stockOn = true; n.purchases = [...(n.purchases || []), { date: todayStr(), id, g: 0, src: 'ajuste' }].slice(-500); }); setEdit(null); };
  const addManual = (e) => {
    e.preventDefault(); const iu = inputUnit(man.id); const v = num(man.v); if (!man.id || !v) return;
    up((n) => { n.stock = addStock(n.stock || {}, { [man.id]: v * iu.mult }); n.stockOn = true; n.purchases = [...(n.purchases || []), { date: todayStr(), id: man.id, g: v * iu.mult, src: 'manual' }].slice(-500); });
    setMan({ id: '', v: '' });
  };
  const byCat = CATS.map((c) => ({ ...c, ids: ids.filter((id) => SHOP_ITEMS[id].c === c.id).sort((a, b) => status(a).days - status(b).days) })).filter((c) => c.ids.length);
  return (
    <>
      <Card>
        <div className="flex items-center gap-3">
          <IconBadge icon={Package} tone="emerald" size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-extrabold leading-tight text-white">Despensa</h2>
            <p className="text-[13px] text-slate-400">{s.stockOn ? 'Entra com as compras e a nota; sai quando vocês validam a rotina.' : 'Começa a contar na primeira compra confirmada, nota lida ou lançamento manual.'}</p>
          </div>
        </div>
        {s.stockOn && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['Rotinas possíveis', okList.length, 'text-emerald-300'], ['Acabou', counts.acabou || 0, 'text-rose-300'], ['Acabando', counts.acabando || 0, 'text-orange-300'], ['Não comprado', counts.nao || 0, 'text-slate-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-slate-950/40 px-3 py-2.5 ring-1 ring-white/5"><div className="text-[12.5px] font-semibold text-slate-400">{l}</div><div className={`text-[26px] font-extrabold leading-tight tabular-nums ${c}`}>{v}</div></div>
            ))}
          </div>
        )}
        {s.stockOn && (
          <p className="mt-3 text-[13.5px] leading-snug text-slate-300">
            {okList.length ? <>Dá para fazer agora: rotinas {okList.slice(0, 8).map((x) => x.i + 1).join(', ')}{okList.length > 8 ? '…' : ''}.</> : 'Nenhuma rotina fecha com o que tem em casa.'}
            {Object.keys(blockers).length > 0 && <> O que mais trava: {Object.entries(blockers).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => `${SHOP_NAME(id).toLowerCase()} (${n} rotinas)`).join(', ')}.</>}
          </p>
        )}
      </Card>

      {s.stockOn && byCat.map((c) => (
        <Card key={c.id} className="!p-0 overflow-hidden">
          <div className="px-4 pb-1 pt-4"><h3 className="text-[16px] font-extrabold text-white">{c.name}</h3></div>
          <div className="px-2 pb-2">
            {c.ids.map((id) => {
              const st = status(id); const iu = inputUnit(id);
              return (
                <div key={id}>
                  <button type="button" onClick={() => { setEdit(edit === id ? null : id); setEv(String(+(((stock[id] || 0) / iu.mult).toFixed(2))).replace('.', ',')); }} className="flex min-h-[54px] w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-white/[.03]">
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-white">{SHOP_ITEMS[id].n}</span><span className="block text-[12.5px] text-slate-500">usa ~{stockFmt(id, (avg[id] || 0) * 7)} por semana</span></span>
                    <span className="shrink-0 text-right"><span className="block text-[15px] font-extrabold tabular-nums text-white">{(stock[id] || 0) > 0 ? stockFmt(id, stock[id]) : '—'}</span><span className={`mt-0.5 inline-block rounded-md px-1.5 py-0.5 text-[11.5px] font-bold ${st.c}`}>{st.l}</span></span>
                  </button>
                  {edit === id && (
                    <div className="mx-2 mb-2 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-white/10">
                      <span className="text-[13px] font-semibold text-slate-300">Tem em casa:</span>
                      <input id={`st-${id}`} inputMode="decimal" value={ev} onChange={(e) => setEv(e.target.value.replace(/[^\d.,]/g, ''))} className="h-11 w-24 rounded-xl bg-slate-900 px-2 text-center text-[16px] font-extrabold text-white ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                      <span className="text-[13px] text-slate-400">{iu.label}</span>
                      <button type="button" onClick={() => saveEdit(id)} className="ml-auto min-h-[44px] rounded-xl bg-emerald-400 px-4 text-[14px] font-extrabold text-slate-950">Salvar</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ))}

      <Card>
        <Title icon={Plus} tone="cyan" title="Lançar na mão" sub="Algo que chegou fora da lista ou que já tinha em casa" />
        <form onSubmit={addManual} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
          <select id="man-id" value={man.id} onChange={(e) => setMan({ ...man, id: e.target.value })} className="h-12 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-cyan-400">
            <option value="">Escolha o item</option>
            {SHOP_LIST.map((x) => <option key={x.id} value={x.id}>{x.n}</option>)}
          </select>
          <input id="man-v" inputMode="decimal" placeholder={man.id ? inputUnit(man.id).label : 'qtd.'} value={man.v} onChange={(e) => setMan({ ...man, v: e.target.value.replace(/[^\d.,]/g, '') })} className="h-12 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
          <button type="submit" className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 text-[15px] font-extrabold text-slate-950"><Plus size={17} />Somar</button>
        </form>
        {man.id && <p className="mt-2 text-[12.5px] text-slate-500">Quantidade em {inputUnit(man.id).label}.</p>}
      </Card>
    </>
  );
}

/* ---------- NOTA FISCAL (Claude lê a foto ou o texto) ---------- */
async function shrinkImage(file) {
  try {
    const bmp = await createImageBitmap(file);
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.8));
  } catch { return file; }
}
function parseJson(text) {
  const t = String(text || '');
  const a = t.indexOf('{'); const b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('sem JSON');
  return JSON.parse(t.slice(a, b + 1));
}
function toGrams(id, q, unit) {
  const it = SHOP_ITEMS[id]; const x = Number(q) || 0;
  if (!it || x <= 0) return 0;
  if (unit === 'g' || unit === 'ml') return x;
  if (unit === 'kg' || unit === 'l') return x * 1000;
  if (it.t === 'eggs') return x * 50;
  if (it.t === 'un') return x * it.unitG;
  if (it.t === 'pack') return x * it.pack;
  if (it.t === 'L') return x * 1000;
  return x * 1000;
}
function NotaFiscal({ s, up }) {
  const [files, setFiles] = useState([]);
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [rows, setRows] = useState(null);
  const [okMsg, setOkMsg] = useState('');
  const sample = true;
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
  const read = async () => {
    if (busy) return;
    setErr(''); setRows(null); setOkMsg(''); setBusy(true);
    try {
      let outText;
      if (syncConfigured) {
        const imgs = await Promise.all(files.slice(0, 4).map(async (f) => toB64(await shrinkImage(f))));
        const r = await fetch('/api/nota', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: FAMILY_CODE, text: txt, images: imgs }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `Erro ${r.status}`);
        outText = j.text;
      } else {
        for (let k = 0; k < 20 && !window.claude?.use; k += 1) await new Promise((res) => setTimeout(res, 250));
        const smp = window.claude?.use ? await window.claude.use('sample') : null;
        if (!smp) throw new Error('Leitura de nota indisponível aqui.');
        const images = await Promise.all(files.slice(0, 4).map(shrinkImage));
        const res = await smp(buildNotaPrompt(images.length > 0, txt), { images: images.length ? images : undefined, modelTier: 'default' });
        outText = res.text;
      }
      const data = parseJson(outText);
      const list = (data.itens || []).map((it, k) => {
        const id = it.id && SHOP_ITEMS[it.id] ? it.id : '';
        const g = id ? toGrams(id, it.quantidade, String(it.unidade || '').toLowerCase()) : 0;
        const iu = id ? inputUnit(id) : null;
        return { k, desc: String(it.descricao || '').slice(0, 80), id, v: iu ? String(+(g / iu.mult).toFixed(2)).replace('.', ',') : '' };
      });
      if (!list.length) throw new Error('Não achei itens. Tente uma foto mais nítida ou cole o texto.');
      setRows(list);
    } catch (e) {
      setErr(navigator.onLine === false ? 'Sem internet agora. Tente de novo quando conectar.' : (e?.message || 'Não consegui ler a nota.'));
    } finally { setBusy(false); }
  };
  const confirm = () => {
    const adds = {};
    rows.forEach((r) => { if (!r.id) return; const v = num(r.v); if (!v) return; adds[r.id] = (adds[r.id] || 0) + v * inputUnit(r.id).mult; });
    const n0 = Object.keys(adds).length;
    up((n) => {
      n.stock = addStock(n.stock || {}, adds); n.stockOn = true;
      const blk = `s${Math.max(0, blockOf(n.menuPos ?? 0))}`;
      Object.entries(adds).forEach(([id, g]) => {
        const k = `${SHOP_ITEMS[id].freq === 'mes' ? 'mes' : blk}:${id}`;
        n.shop.checked[k] = (typeof n.shop.checked[k] === 'number' ? n.shop.checked[k] : 0) + g;
        n.purchases = [...(n.purchases || []), { date: todayStr(), id, g, src: 'nota' }].slice(-500);
      });
    });
    setRows(null); setFiles([]); setTxt(''); setOkMsg(`${n0} itens guardados na despensa e marcados na lista.`);
  };
  return (
    <>
      <Card>
        <Title icon={Receipt} tone="cyan" title="Ler nota fiscal" sub="Foto do cupom ou texto da NFC-e: o Claude identifica os itens" />
        
        {sample !== null && (
          <>
            <label htmlFor="nf-files" className="flex min-h-[60px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cyan-300/30 bg-cyan-400/5 px-4 text-[15px] font-bold text-cyan-100 hover:bg-cyan-400/10">
              <Camera size={20} />{files.length ? `${files.length} foto${files.length > 1 ? 's' : ''} escolhida${files.length > 1 ? 's' : ''}` : 'Escolher ou tirar foto da nota'}
            </label>
            <input id="nf-files" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setFiles([...(e.target.files || [])])} />
            <p className="mt-2 text-[12.5px] text-slate-500">Nota comprida: tire 2 ou 3 fotos, até 4. Boa luz, cupom esticado.</p>
            <label htmlFor="nf-text" className="mt-3 block text-[13px] font-semibold text-slate-400">Ou cole o texto da nota (página da NFC-e aberta pelo QR code)
              <textarea id="nf-text" rows={4} value={txt} onChange={(e) => setTxt(e.target.value)} className="mt-1 block w-full rounded-xl bg-slate-950/60 p-3 text-[15px] text-white ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
            </label>
            <button type="button" disabled={busy || (!files.length && !txt.trim())} onClick={read}
              className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[16px] font-extrabold text-slate-950 disabled:opacity-40">
              {busy ? 'Lendo a nota…' : 'Ler nota'}
            </button>
            {err && <p className="mt-2 text-[13.5px] font-semibold text-rose-300" role="alert">{err}</p>}
            {okMsg && <p className="mt-2 text-[13.5px] font-semibold text-emerald-300" role="status">{okMsg}</p>}
          </>
        )}
      </Card>
      {rows && (
        <Card>
          <Title icon={ListChecks} tone="emerald" title="Confira antes de guardar" sub="Ajuste o item ou a quantidade; itens sem correspondência ficam de fora" />
          <div className="space-y-2">
            {rows.map((r, idx) => (
              <div key={r.k} className={`rounded-2xl p-3 ring-1 ${r.id ? 'bg-slate-950/40 ring-white/5' : 'bg-slate-950/20 ring-white/5 opacity-70'}`}>
                <p className="text-[13px] font-semibold text-slate-400">{r.desc || 'Item da nota'}</p>
                <div className="mt-2 grid grid-cols-[minmax(0,1fr)_92px] gap-2">
                  <select aria-label="Item do catálogo" value={r.id} onChange={(e) => { const id = e.target.value; setRows(rows.map((x, j) => (j === idx ? { ...x, id } : x))); }} className="h-11 rounded-xl bg-slate-900 px-2 text-[15px] text-white ring-1 ring-white/10 [color-scheme:dark]">
                    <option value="">Ignorar</option>
                    {SHOP_LIST.map((x) => <option key={x.id} value={x.id}>{x.n}</option>)}
                  </select>
                  <input aria-label="Quantidade" inputMode="decimal" disabled={!r.id} value={r.v} onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, ''); setRows(rows.map((x, j) => (j === idx ? { ...x, v } : x))); }} className="h-11 rounded-xl bg-slate-900 px-2 text-center text-[16px] font-extrabold text-white ring-1 ring-white/10 disabled:opacity-40" />
                </div>
                {r.id && <p className="mt-1 text-right text-[12px] text-slate-500">{inputUnit(r.id).label}</p>}
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <button type="button" onClick={confirm} className="min-h-[52px] rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[16px] font-extrabold text-slate-950">Guardar na despensa</button>
            <button type="button" onClick={() => setRows(null)} className="min-h-[52px] rounded-2xl px-4 text-[14px] font-bold text-slate-400">Descartar</button>
          </div>
        </Card>
      )}
    </>
  );
}

/* ---------- ABA TREINO ---------- */
const PLAN_LETTER = (i) => String.fromCharCode(65 + i);
function Treino({ s, up, u, tm }) {
  const user = s.users[u];
  const g = s.gym;
  const [showEq, setShowEq] = useState(false);
  if (user.kid) {
    return (
      <Card>
        <Title icon={Dumbbell} tone="orange" title="Treino é para os adultos" sub={`Para ${user.name}: brincar, correr e pular ao ar livre todo dia já é o treino certo.`} />
      </Card>
    );
  }
  const cfg = g.cfg[u] || {};
  const plan = planFor(u, cfg);
  const cur = g.cur[u];
  const nextIdx = (g.next[u] || 0) % plan.length;
  const wid = cur?.w && plan.includes(cur.w) ? cur.w : plan[nextIdx];
  const W = WORKOUTS[wid];
  const wIdx = plan.indexOf(wid);
  const choice = g.choice[u] || {};
  const last = g.last[u] || {};
  const log = g.log[u] || [];
  const weekAgo = addDays(todayStr(), -6);
  const weekCount = log.filter((l) => l.date >= weekAgo).length;
  const target = u === 'pai' ? (cfg.legs ? '4 a 5' : '4') : String(plan.length);
  const setCur = (fn) => up((n) => { const c = n.gym.cur[u] && n.gym.cur[u].w === wid ? n.gym.cur[u] : { w: wid, date: todayStr(), sets: {}, kg: {} }; fn(c); n.gym.cur[u] = c; });
  const doneSets = W.ex.reduce((a, e, i) => a + ((cur?.w === wid && cur.sets[i]) ? cur.sets[i].filter(Boolean).length : 0), 0);
  const totalSets = W.ex.reduce((a, e) => a + e.sets, 0);
  const finish = () => up((n) => {
    const c = n.gym.cur[u];
    const entry = { date: todayStr(), w: wid, n: W.n, done: 0, total: totalSets, ex: [] };
    W.ex.forEach((e, i) => {
      const { op } = pickOption(e.slot, n.gym.eq, (n.gym.choice[u] || {})[e.slot]);
      const sets = c?.w === wid ? (c.sets[i] || []).filter(Boolean).length : 0;
      const kg = c?.w === wid ? num(c.kg[i]) : null;
      entry.done += sets;
      entry.ex.push({ n: op.n, sets, kg });
      if (kg !== null && sets > 0) { n.gym.last[u] = { ...(n.gym.last[u] || {}), [op.n]: kg }; }
    });
    n.gym.log[u] = [...(n.gym.log[u] || []), entry].slice(-200);
    n.gym.next[u] = (wIdx + 1) % plan.length;
    n.gym.cur[u] = null;
    const chk = (n.users[u].checks || []).find((x) => x.id === 'forca' || x.id === 'treino');
    if (chk) n.days[u].checks[chk.id] = true;
  });
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card>
          <div className="flex items-start gap-3">
            <IconBadge icon={Dumbbell} tone="emerald" size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-slate-400">Treino {PLAN_LETTER(wIdx)} de {plan.map((_, i) => PLAN_LETTER(i)).join(' · ')}{cur?.w === wid ? ' · em andamento' : ''}</p>
              <h2 className="text-[22px] font-extrabold leading-tight text-white">{W.n}</h2>
              <p className="mt-1 text-[13px] text-slate-400">{weekCount} treino{weekCount === 1 ? '' : 's'} nos últimos 7 dias · meta {target} por semana</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {plan.map((p, i) => (
              <Chip key={p} active={p === wid} onClick={() => up((n) => { n.gym.next[u] = i; if (n.gym.cur[u] && n.gym.cur[u].w !== p) n.gym.cur[u] = null; })}>{PLAN_LETTER(i)} · {WORKOUTS[p].n.split(' · ')[0]}</Chip>
            ))}
          </div>
          <div className="mt-4"><Bar pct={totalSets ? doneSets / totalSets : 0} from="#34d399" to="#22d3ee" h="h-3" /></div>
          <p className="mt-2 text-[13px] text-slate-400">{doneSets} de {totalSets} séries · toque na série feita e o descanso começa sozinho</p>
        </Card>

        {W.ex.map((e, i) => {
          const { op, avail } = pickOption(e.slot, g.eq, choice[e.slot]);
          const sl = SLOTS[e.slot];
          const sets = (cur?.w === wid && cur.sets[i]) || [];
          const kgv = cur?.w === wid && cur.kg[i] !== undefined ? cur.kg[i] : (last[op.n] !== undefined ? String(last[op.n]).replace('.', ',') : '');
          const allDone = sets.filter(Boolean).length >= e.sets;
          const swap = () => { const pos = avail.findIndex((x) => x.i === op.i); const nx = avail[(pos + 1) % avail.length]; if (nx) up((n) => { n.gym.choice[u] = { ...(n.gym.choice[u] || {}), [e.slot]: nx.i }; }); };
          return (
            <Card key={`${wid}-${i}`} className={allDone ? '!ring-emerald-400/50' : ''}>
              <div className="flex items-start gap-3">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[15px] font-extrabold ${allDone ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200'}`}>{allDone ? <Check size={18} strokeWidth={3} /> : i + 1}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16.5px] font-extrabold leading-snug text-white">{op.n}</h3>
                  <p className="text-[13px] text-slate-400">{sl.g} · <b className="text-slate-200">{e.sets} × {e.reps}</b> · descanso {e.rest >= 60 ? `${nf(e.rest / 60, e.rest % 60 ? 1 : 0)} min` : `${e.rest} s`}</p>
                </div>
              </div>
              <p className="mt-2 text-[13.5px] leading-snug text-slate-300">{op.cue}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor={`kg-${i}`} className="flex h-12 items-center gap-2 rounded-xl bg-slate-950/60 pl-3 pr-2 ring-1 ring-white/10 focus-within:ring-2 focus-within:ring-emerald-400">
                  <span className="text-[13px] font-semibold text-slate-400">Carga</span>
                  <input id={`kg-${i}`} inputMode="decimal" placeholder="—" value={kgv} onChange={(ev) => { const v = ev.target.value.replace(/[^\d.,]/g, ''); setCur((c) => { c.kg[i] = v; }); }} className="w-14 bg-transparent text-center text-[17px] font-extrabold text-white outline-none" />
                  <span className="text-[13px] text-slate-400">kg</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: e.sets }, (_, k) => {
                    const on = !!sets[k];
                    return (
                      <button key={k} type="button" aria-pressed={on} aria-label={`Série ${k + 1}`} onClick={() => { setCur((c) => { const arr = [...(c.sets[i] || [])]; arr[k] = !arr[k]; c.sets[i] = arr; }); if (!on) tm.start(e.rest / 60, `Descanso · ${op.n}`); }}
                        className={`grid h-12 w-12 place-items-center rounded-xl text-[15px] font-extrabold transition active:scale-95 ${on ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200 ring-1 ring-white/10'}`}>{on ? <Check size={18} strokeWidth={3} /> : k + 1}</button>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] text-slate-500">{last[op.n] !== undefined ? `Última vez: ${nf(last[op.n], last[op.n] % 1 ? 1 : 0)} kg` : 'Primeira vez: comece leve e anote a carga'}</span>
                {avail.length > 1 && <button type="button" onClick={swap} className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-[13.5px] font-bold text-cyan-200 ring-1 ring-white/10"><RefreshCw size={14} />Trocar ({avail.length} opções)</button>}
              </div>
            </Card>
          );
        })}

        <TwoTap icon={Check} label={`Concluir treino ${PLAN_LETTER(wIdx)}`} confirmLabel="Toque de novo para concluir" className="w-full !min-h-[56px] !bg-gradient-to-r !from-emerald-400 !to-cyan-400 !text-slate-950 !ring-0" onConfirm={finish} />
        <p className="text-center text-[12.5px] text-slate-500">Ao concluir, a carga fica salva para a próxima vez, o checklist de treino de hoje é marcado e o próximo treino da sequência é liberado.</p>
      </div>

      <div className="space-y-4">
        <Card>
          <Title icon={TrendingDown} tone="emerald" title="Como evoluir" />
          <p className="text-[14px] leading-snug text-slate-300">{PROGRESSAO}</p>
          <p className="mt-2 text-[14px] leading-snug text-slate-300"><b className="text-white">Cardio:</b> {CARDIO[u]}</p>
          {u === 'esposa' && <p className="mt-2 text-[14px] leading-snug text-slate-300"><b className="text-white">Definição:</b> treino de força pesado segura e ganha massa magra; a perda de gordura vem do déficit do cardápio e do cardio.</p>}
          {u === 'pai' && <p className="mt-2 text-[14px] leading-snug text-slate-300"><b className="text-white">Com Mounjaro:</b> a força é o que protege a massa magra. Não pule treino de força em semana de pouco apetite.</p>}
        </Card>

        <Card>
          <Title icon={Settings} tone="slate" title={`Plano de ${user.name}`} />
          {u === 'esposa' && (
            <div className="grid grid-cols-2 gap-2">
              {[[4, '4 dias'], [3, '3 dias']].map(([d, l]) => <Chip key={d} active={(cfg.days || 4) === d} onClick={() => up((n) => { n.gym.cfg.esposa = { ...(n.gym.cfg.esposa || {}), days: d }; n.gym.next.esposa = 0; n.gym.cur.esposa = null; })}>{l} por semana</Chip>)}
            </div>
          )}
          {u === 'pai' && (
            <>
              <button type="button" aria-pressed={!!cfg.legs} onClick={() => up((n) => { n.gym.cfg.pai = { ...(n.gym.cfg.pai || {}), legs: !cfg.legs }; n.gym.next.pai = 0; n.gym.cur.pai = null; })}
                className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3 text-left ${cfg.legs ? 'bg-emerald-400/10 ring-1 ring-emerald-400/50' : 'bg-slate-800/70 ring-1 ring-white/[.08]'}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 ${cfg.legs ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-500'}`}>{cfg.legs && <Check size={16} strokeWidth={3} />}</span>
                <span className="text-[15px] font-bold text-white">Incluir treino de pernas</span>
              </button>
              <p className="mt-2 text-[12.5px] leading-snug text-slate-500">Desligado, o plano fica só superiores, como você pediu. Perna é o maior grupo muscular, e treinar 1× por semana ajuda a segurar massa magra durante o Mounjaro.</p>
            </>
          )}
        </Card>

        <Card>
          <button type="button" aria-expanded={showEq} onClick={() => setShowEq(!showEq)} className="flex w-full items-center gap-3 text-left">
            <IconBadge icon={Dumbbell} tone="cyan" />
            <div className="min-w-0 flex-1"><h2 className="text-[17px] font-extrabold text-white">O que tem na academia</h2><p className="text-[13px] text-slate-400">{EQUIP.filter((e) => g.eq[e.id]).length} de {EQUIP.length} marcados · o treino se ajusta</p></div>
            <ChevronDown size={18} className={`text-slate-400 transition ${showEq ? 'rotate-180' : ''}`} />
          </button>
          {showEq && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {EQUIP.map((e) => {
                const on = !!g.eq[e.id];
                return <button key={e.id} type="button" aria-pressed={on} onClick={() => up((n) => { n.gym.eq = { ...n.gym.eq, [e.id]: !on }; })} className={`min-h-[40px] rounded-xl px-3 text-[13.5px] font-bold ${on ? 'bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/40' : 'bg-slate-800/60 text-slate-500 line-through ring-1 ring-white/5'}`}>{e.n}</button>;
              })}
            </div>
          )}
          {showEq && <p className="mt-2 text-[12.5px] text-slate-500">Vale para os dois. Exercício sem o aparelho troca sozinho pela melhor alternativa.</p>}
        </Card>

        <Card>
          <Title icon={CalendarRange} tone="slate" title="Últimos treinos" />
          {log.length === 0 && <p className="text-[14px] text-slate-500">Nenhum treino concluído ainda.</p>}
          <ul className="divide-y divide-white/5">
            {[...log].reverse().slice(0, 6).map((l, i) => (
              <li key={`${l.date}${i}`} className="flex items-center justify-between gap-2 py-2 text-[14px]">
                <span className="min-w-0"><span className="block truncate font-bold text-slate-200">{l.n}</span><span className="text-[12.5px] text-slate-500">{fmtDate(l.date)}</span></span>
                <span className="shrink-0 font-extrabold tabular-nums text-emerald-300">{l.done}/{l.total}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* ---------- ABA 5: FASES (protocolo do Pai) ---------- */
function Fases({ s, up }) {
  const user = s.users.pai;
  const week = clamp(Math.floor(daysBetween(s.startDate, todayStr()) / 7) + 1, 1, 99);
  const ws = s.weights.pai || [];
  const sorted = [...ws].sort((a, b) => (a.date < b.date ? -1 : 1));
  const cur = sorted.length ? sorted[sorted.length - 1].kg : user.startKg;
  const pace = paceFrom(ws);
  const phaseOf = (w) => PHASES.find((p) => w >= p.from && w <= p.to);
  const curPhase = phaseOf(week);
  const goal = user.goalKg || 93; const start = user.startKg || 100;
  const need = (start - goal) / 8;
  return (
    <div className="space-y-4">
      <div className="flex gap-3 rounded-2xl bg-slate-900/60 px-4 py-3 ring-1 ring-amber-300/15">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber-300/80" />
        <p className="text-[13.5px] leading-snug text-slate-300">Mounjaro (tirzepatida) tem registro na Anvisa para obesidade e sobrepeso com comorbidade desde jun/2025, com retenção de receita. Dose, escalonamento e desmame são decisão do médico. Este app organiza alimentação e treino; não indica dose.</p>
      </div>
      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-extrabold text-white">Protocolo de 16 semanas · {user.name}</h2>
            <p className="text-[14px] text-slate-400">{week <= T.weeks ? <>Semana <b className="text-white">{week}</b> · {curPhase?.name}</> : 'Protocolo concluído'}</p>
          </div>
          <label htmlFor="start" className="text-[13px] font-semibold text-slate-400">Início do protocolo
            <input id="start" type="date" value={s.startDate} onChange={(e) => e.target.value && up((n) => { n.startDate = e.target.value; })} className="mt-1 block h-11 rounded-xl bg-slate-950/60 px-3 text-[16px] text-white ring-1 ring-white/10 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-emerald-400" />
          </label>
        </div>
        <div className="grid grid-cols-8 gap-1.5 md:grid-cols-[repeat(16,minmax(0,1fr))]">
          {Array.from({ length: T.weeks }, (_, i) => i + 1).map((w) => {
            const p = phaseOf(w); const isNow = w === week; const past = w < week;
            return (
              <div key={w} className={`flex h-14 flex-col items-center justify-center rounded-xl text-[13px] font-extrabold ${isNow ? 'ring-2 ring-white' : ''}`} style={{ background: past || isNow ? p.color : `${p.color}22`, color: past || isNow ? '#0f172a' : p.color }}>
                <span className="text-[11px] font-bold opacity-70">S</span>{w}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-400">
          {PHASES.map((p) => <span key={p.id} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />S{p.from}–{p.to} · {p.name}</span>)}
        </div>
      </Card>
      <div className="grid gap-3 lg:grid-cols-3">
        {PHASES.map((p) => {
          const active = curPhase?.id === p.id;
          return (
            <Card key={p.id} className={active ? '!ring-2 !ring-white/30' : ''}>
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-lg px-2.5 py-1 text-[13px] font-extrabold" style={{ background: `${p.color}22`, color: p.color }}>Semanas {p.from}–{p.to}</span>
                {active && <span className="rounded-lg bg-white px-2 py-1 text-[12px] font-extrabold text-slate-900">Agora</span>}
              </div>
              <h3 className="text-[19px] font-extrabold text-white">{p.name}</h3>
              <p className="mt-1 text-[15px] font-bold" style={{ color: p.color }}>{p.kcal}</p>
              <p className="mt-1 text-[14px] text-slate-300">{p.goal}</p>
              <ul className="mt-3 space-y-1.5 border-t border-white/5 pt-3">
                {p.points.map((x) => <li key={x} className="flex gap-2 text-[14px] leading-snug text-slate-300"><Check size={15} className="mt-0.5 shrink-0" style={{ color: p.color }} />{x}</li>)}
              </ul>
            </Card>
          );
        })}
      </div>
      <Card>
        <Title icon={TrendingDown} tone="emerald" title="Conta da fase 1" sub="Fechando a matemática do objetivo" />
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-950/40 p-3 ring-1 ring-white/5"><div className="text-[13px] text-slate-400">Para {nf(start - goal, 1)} kg em 8 semanas</div><div className="text-[24px] font-extrabold tabular-nums text-white">{nf(need, 3)} <span className="text-[14px] text-slate-400">kg/sem</span></div><div className={`text-[13px] ${need > 0.8 ? 'text-orange-300' : 'text-emerald-300'}`}>{need > 0.8 ? 'acima da faixa de 0,6–0,8' : 'dentro da faixa de 0,6–0,8'}</div></div>
          <div className="rounded-2xl bg-slate-950/40 p-3 ring-1 ring-white/5"><div className="text-[13px] text-slate-400">Na faixa 0,6–0,8 kg/sem</div><div className="text-[24px] font-extrabold tabular-nums text-white">S{Math.ceil((start - goal) / 0.8)} a S{Math.ceil((start - goal) / 0.6)}</div><div className="text-[13px] text-slate-400">semana 8: entre {nf(start - 0.8 * 8, 1)} e {nf(start - 0.6 * 8, 1)} kg</div></div>
          <div className="rounded-2xl bg-slate-950/40 p-3 ring-1 ring-white/5"><div className="text-[13px] text-slate-400">Ritmo real</div>
            {pace && pace > 0 ? <><div className="text-[24px] font-extrabold tabular-nums text-emerald-300">{nf(pace, 2)} <span className="text-[14px] text-slate-400">kg/sem</span></div><div className="text-[13px] text-slate-400">{cur > goal ? `meta por volta da semana ${week + Math.ceil((cur - goal) / pace)}` : 'meta atingida'}</div></>
              : <><div className="text-[24px] font-extrabold text-slate-500">—</div><div className="text-[13px] text-slate-400">precisa de 2 pesagens com 7+ dias</div></>}
          </div>
        </div>
        <p className="mt-3 text-[13.5px] leading-snug text-slate-400">Na faixa planejada, a meta cai no início da estabilização. Forçar mais rápido exige déficit maior, com mais risco de perder massa magra.</p>
      </Card>
    </div>
  );
}

/* ---------- app ---------- */
const TABS = [
  { id: 'hoje', label: 'Hoje', icon: LayoutDashboard },
  { id: 'cardapio', label: 'Cardápio', icon: Utensils },
  { id: 'treino', label: 'Treino', icon: Dumbbell },
  { id: 'receitas', label: 'Receitas', icon: ChefHat },
  { id: 'compras', label: 'Compras', icon: ShoppingCart },
  { id: 'fases', label: 'Fases', icon: CalendarRange },
];

function UserBar({ s, up, onEdit }) {
  return (
    <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 pb-3">
      <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/70 p-1 ring-1 ring-white/[.07]">
        {USER_ORDER.map((id) => {
          const on = s.active === id; const I = UICON[id]; const [c1, c2] = UCOLOR[id];
          return (
            <button key={id} type="button" aria-pressed={on} onClick={() => up((n) => { n.active = id; })}
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-[14px] font-extrabold transition ${on ? 'text-slate-950 shadow-lg' : 'text-slate-300 hover:bg-slate-800'}`}
              style={on ? { background: `linear-gradient(90deg, ${c1}, ${c2})` } : undefined}>
              <I size={16} className="shrink-0" /><span className="truncate">{s.users[id].name}</span>
            </button>
          );
        })}
      </div>
      <button type="button" aria-label="Editar perfil" onClick={onEdit} className="grid h-[52px] w-12 shrink-0 place-items-center rounded-2xl bg-slate-900/70 text-slate-300 ring-1 ring-white/[.07] hover:bg-slate-800"><Settings size={19} /></button>
    </div>
  );
}

/* ---------- trava: fechar o dia anterior antes de começar o novo ---------- */
function FecharDia({ s, up }) {
  const pc = s.pendingClose;
  const m = effMenu(MENU, { dayRot: pc.rot, dayOverride: pc.override });
  const school = isSchoolDay(pc.date);
  const byUser = USER_ORDER.map((u) => ({ u, name: s.users[u].name, meals: mealsFor(m[pc.rot], u, u === 'filho' ? school : undefined).filter((x) => !x.school) }));
  const [sel, setSel] = useState(() => Object.fromEntries(USER_ORDER.map((u) => [u, { ...(pc.meals[u] || {}) }])));
  const setAll = (v) => setSel(Object.fromEntries(byUser.map((b) => [b.u, Object.fromEntries(b.meals.map((x) => [x.id, v]))])));
  const toggle = (u, id) => setSel({ ...sel, [u]: { ...sel[u], [id]: !sel[u][id] } });
  const anyDone = Object.values(sel).some((x) => Object.values(x).some(Boolean));
  const mains = ['almoco', 'jantar'].filter((meal) => !['pai', 'esposa'].some((u) => sel[u]?.[meal]));
  const confirm = () => up((n) => {
    const p = n.pendingClose; if (!p) return;
    if (!anyDone) { n.pendingClose = null; n.dayRot = p.rot; n.dayOverride = p.override || {}; return; }
    n.dayRot = p.rot; n.dayOverride = p.override || {};
    closeRoutine(n, picksFrom(sel), p.date);
    n.dayRot = n.menuPos; n.dayOverride = n.nextOverride || {}; n.nextOverride = {};
    n.pendingClose = null;
  });
  const wd = parseLocal(pc.date).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/90 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Fechar o dia anterior">
      <div className="mx-auto max-w-lg px-4 pb-10" style={{ paddingTop: 'max(20px, env(safe-area-inset-top))' }}>
        <div className="mb-4 flex items-center gap-3">
          <IconBadge icon={ListChecks} tone="emerald" size="lg" />
          <div className="min-w-0"><h2 className="text-[22px] font-extrabold leading-tight text-white">Antes de começar: como foi ontem?</h2><p className="text-[13.5px] text-slate-400">{wd.charAt(0).toUpperCase() + wd.slice(1)} · rotina {pc.rot + 1}</p></div>
        </div>
        <p className="mb-3 text-[14px] leading-snug text-slate-300">Marque o que cada um comeu. O que foi feito sai da despensa; almoço ou jantar que ninguém fez passa para hoje, no mesmo horário, e a carne descongelada não se perde.</p>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <Chip onClick={() => setAll(true)}>Fizemos tudo</Chip>
          <Chip onClick={() => setAll(false)}>Não fizemos nada</Chip>
        </div>
        <div className="space-y-3">
          {byUser.map((b) => (
            <Card key={b.u}>
              <h3 className="mb-2 text-[16px] font-extrabold text-white">{b.name}</h3>
              <div className="space-y-1.5">
                {b.meals.map((x) => {
                  const on = !!sel[b.u]?.[x.id];
                  return (
                    <button key={x.id} type="button" aria-pressed={on} onClick={() => toggle(b.u, x.id)} className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3 text-left ${on ? 'bg-emerald-400/10 ring-1 ring-emerald-400/50' : 'bg-slate-800/70 ring-1 ring-white/[.08]'}`}>
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 ${on ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-500'}`}>{on && <Check size={16} strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-bold text-white">{x.name}</span><span className="block truncate text-[12.5px] text-slate-400">{x.dish}</span></span>
                      <span className={`shrink-0 text-[12.5px] font-bold ${on ? 'text-emerald-300' : 'text-slate-500'}`}>{on ? 'Fez' : 'Não fez'}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
        <div className="mt-4 rounded-2xl bg-slate-900/80 p-3 text-[13.5px] leading-snug text-slate-300 ring-1 ring-white/10">
          {!anyDone ? `Nada feito: a rotina ${pc.rot + 1} se repete hoje inteira.`
            : mains.length ? `${mains.map((x) => (x === 'almoco' ? 'O almoço' : 'O jantar')).join(' e ')} de ontem passa para hoje. O resto sai da despensa e a próxima rotina é escolhida pelo estoque.`
              : 'Rotina concluída. O que foi feito sai da despensa e a próxima rotina é escolhida pelo estoque.'}
        </div>
        <button type="button" onClick={confirm} className="mt-3 min-h-[56px] w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[17px] font-extrabold text-slate-950">Fechar o dia e começar hoje</button>
      </div>
    </div>
  );
}

/* ---------- entrada: código da família ---------- */
function Entrada({ onEnter }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [created, setCreated] = useState('');
  const create = async () => {
    setBusy(true); setErr('');
    try { const c = genCode(); await famCreate(c); setCreated(c); } catch (e) { setErr(e.message || 'Não deu para criar agora.'); } finally { setBusy(false); }
  };
  const join = async (e) => {
    e?.preventDefault(); setBusy(true); setErr('');
    try { const r = await famGet(code); onEnter(normCode(code), r); } catch (x) { setErr(/invalido/i.test(x.message) ? 'Código não encontrado. Confira as letras.' : (x.message || 'Sem conexão.')); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-4 px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950"><Scale size={28} strokeWidth={2.4} /></span>
        <div><h1 className="text-[26px] font-extrabold leading-tight text-white">Protocolo 93kg</h1><p className="text-[14px] text-slate-400">Gestão & Família</p></div>
      </div>
      {created ? (
        <Card>
          <Title icon={Users} tone="emerald" title="Família criada" sub="Guarde este código. É ele que liga os celulares." />
          <div className="rounded-2xl bg-slate-950/60 py-4 text-center text-[30px] font-extrabold tracking-[.08em] text-emerald-200 ring-1 ring-emerald-400/30">{created}</div>
          <p className="mt-3 text-[13.5px] text-slate-400">No celular da sua esposa: abra o mesmo link e toque em “Já tenho código”.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Chip onClick={() => { try { navigator.clipboard.writeText(created); } catch { /* ignora */ } }} className="flex items-center justify-center gap-1.5"><Copy size={16} />Copiar</Chip>
            <button type="button" onClick={async () => { setBusy(true); try { onEnter(normCode(created), await famGet(created)); } catch (x) { setErr(x.message); } finally { setBusy(false); } }} className="min-h-[44px] rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[15px] font-extrabold text-slate-950">Entrar</button>
          </div>
        </Card>
      ) : (
        <>
          <Card>
            <Title icon={Users} tone="emerald" title="Primeira vez" sub="Cria a família e gera o código para o outro celular" />
            <button type="button" disabled={busy} onClick={create} className="min-h-[52px] w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-[16px] font-extrabold text-slate-950 disabled:opacity-50">Criar família</button>
          </Card>
          <Card>
            <Title icon={Users} tone="cyan" title="Já tenho código" sub="O código que apareceu no outro celular" />
            <form onSubmit={join} className="flex gap-2">
              <input id="fam-code" autoCapitalize="characters" autoComplete="off" placeholder="ABCDE-FGH23" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="h-12 min-w-0 flex-1 rounded-xl bg-slate-950/60 px-3 text-[18px] font-extrabold tracking-wider text-white ring-1 ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
              <button type="submit" disabled={busy || normCode(code).length < 10} className="h-12 rounded-xl bg-slate-700 px-4 text-[15px] font-extrabold text-white disabled:opacity-40">Entrar</button>
            </form>
          </Card>
        </>
      )}
      {err && <p className="text-center text-[14px] font-semibold text-rose-300" role="alert">{err}</p>}
    </div>
  );
}

function FamiliaSheet({ code, status, onClose, onLeave, onSync }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Família">
      <div className="w-full max-w-md rounded-t-3xl bg-gradient-to-b from-slate-800 to-slate-900 p-5 ring-1 ring-white/10 sm:rounded-3xl" style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
        <div className="mb-4 flex items-center gap-3"><IconBadge icon={Users} tone="emerald" /><h2 className="flex-1 text-[19px] font-extrabold text-white">Família</h2><button type="button" aria-label="Fechar" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-xl bg-slate-800 text-slate-300"><X size={18} /></button></div>
        <p className="text-[13px] font-semibold text-slate-400">Código da família</p>
        <div className="mt-1 rounded-2xl bg-slate-950/60 py-3 text-center text-[26px] font-extrabold tracking-[.08em] text-emerald-200">{prettyCode(code)}</div>
        <p className="mt-3 text-[13.5px] text-slate-300">{status.text}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Chip onClick={onSync} className="flex items-center justify-center gap-1.5"><RefreshCw size={16} />Sincronizar</Chip>
          <Chip onClick={() => { try { navigator.clipboard.writeText(prettyCode(code)); } catch { /* ignora */ } }} className="flex items-center justify-center gap-1.5"><Copy size={16} />Copiar código</Chip>
        </div>
        <TwoTap icon={LogOut} label="Sair deste aparelho" confirmLabel="Confirmar: sai e limpa este aparelho" className="mt-3 w-full" onConfirm={onLeave} />
      </div>
    </div>
  );
}

const FKEY = 'protocolo93:familia';
const readFam = () => { try { return JSON.parse(localStorage.getItem(FKEY)) || null; } catch { return null; } };

export default function App() {
  const [fam, setFam] = useState(() => (syncConfigured ? readFam() : { code: null }));
  if (syncConfigured && !fam?.code) {
    return <Entrada onEnter={(code, remote) => {
      const f = { code, version: remote.version };
      try { localStorage.setItem(FKEY, JSON.stringify(f)); } catch { /* ignora */ }
      const hasRemote = remote.data && Object.keys(remote.data).length > 0;
      if (hasRemote) { try { localStorage.setItem(KEY, JSON.stringify(withLocal(remote.data, defaults()))); } catch { /* ignora */ } }
      else { try { localStorage.setItem(`${KEY}:pendingInit`, '1'); } catch { /* ignora */ } }
      setFam(f);
    }} />;
  }
  return <Main fam={fam} setFam={setFam} />;
}

function Main({ fam, setFam }) {
  const [s, setS] = useState(load);
  const [edit, setEdit] = useState(false);
  const [famOpen, setFamOpen] = useState(false);
  const [sync, setSync] = useState({ state: syncConfigured ? 'ok' : 'local', text: '' });
  const tm = useKitchenTimer();
  FAMILY_CODE = fam?.code || null;
  const stateRef = useRef(s); stateRef.current = s;
  const pending = useRef([]);
  const version = useRef(fam?.version ?? 0);
  const saving = useRef(false);
  const timer = useRef(null);
  const lastJson = useRef(null);
  const apply = (p, fn) => { const n = JSON.parse(JSON.stringify(rollover(p))); fn(n); return n; };
  const saveNow = useCallback(async () => {
    if (!syncConfigured || !fam?.code || saving.current || !pending.current.length) return;
    saving.current = true; setSync({ state: 'saving', text: 'Salvando…' });
    const sent = pending.current.length;
    const shared = toShared(stateRef.current); const json = JSON.stringify(shared);
    if (json === lastJson.current) { pending.current = pending.current.slice(sent); saving.current = false; setSync({ state: 'ok', text: 'Tudo sincronizado com a família.' }); return; }
    try {
      const r = await famSave(fam.code, shared, version.current);
      if (r.ok) {
        version.current = r.version; pending.current = pending.current.slice(sent); lastJson.current = json;
        try { localStorage.setItem(FKEY, JSON.stringify({ code: fam.code, version: r.version })); } catch { /* ignora */ }
        setSync({ state: 'ok', text: 'Tudo sincronizado com a família.' });
      } else {
        version.current = r.version;
        const fns = pending.current;
        setS((cur) => { let n = migrate(withLocal(r.data, cur)); n = rollover(n); fns.forEach((fn) => { n = apply(n, fn); }); return n; });
        setSync({ state: 'saving', text: 'Juntando com o que o outro celular salvou…' });
      }
    } catch (e) {
      if (/invalido/i.test(e.message)) { setSync({ state: 'err', text: 'Código da família não existe mais.' }); }
      else setSync({ state: 'off', text: 'Sem conexão. Está tudo salvo neste celular e sobe quando voltar a internet.' });
    } finally {
      saving.current = false;
      if (pending.current.length) { clearTimeout(timer.current); timer.current = setTimeout(() => saveNow(), 1500); }
    }
  }, [fam?.code]);
  const schedule = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(() => saveNow(), 700); }, [saveNow]);
  const up = useCallback((fn) => { setS((p) => apply(p, fn)); if (syncConfigured) { pending.current.push(fn); schedule(); } }, [schedule]);
  const pull = useCallback(async () => {
    if (!syncConfigured || !fam?.code) return;
    try {
      const v = await famVersion(fam.code);
      if (v === version.current) { if (!pending.current.length) setSync({ state: 'ok', text: 'Tudo sincronizado com a família.' }); return; }
      if (pending.current.length) { saveNow(); return; }
      const r = await famGet(fam.code);
      version.current = r.version;
      if (r.data && Object.keys(r.data).length) { lastJson.current = JSON.stringify(r.data); setS((cur) => rollover(migrate(withLocal(r.data, cur)))); }
      try { localStorage.setItem(FKEY, JSON.stringify({ code: fam.code, version: r.version })); } catch { /* ignora */ }
      setSync({ state: 'ok', text: 'Tudo sincronizado com a família.' });
    } catch (e) {
      setSync({ state: 'off', text: 'Sem conexão. Está tudo salvo neste celular e sobe quando voltar a internet.' });
    }
  }, [fam?.code, saveNow]);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sem storage */ } }, [s]);
  useEffect(() => {
    if (!syncConfigured) return undefined;
    let init = false; try { init = localStorage.getItem(`${KEY}:pendingInit`) === '1'; localStorage.removeItem(`${KEY}:pendingInit`); } catch { /* ignora */ }
    if (init) { pending.current.push(() => {}); saveNow(); } else pull();
    const id = setInterval(pull, 10000);
    const vis = () => { if (document.visibilityState === 'visible') pull(); };
    const onl = () => { if (pending.current.length) saveNow(); else pull(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('online', onl);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', onl); };
  }, [pull, saveNow]);
  useEffect(() => {
    const tick = () => { if (stateRef.current.dayDate !== todayStr()) up(() => {}); };
    const id = setInterval(tick, 30000);
    const vis = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [up]);
  const leave = () => { try { localStorage.removeItem(FKEY); localStorage.removeItem(KEY); } catch { /* ignora */ } setFamOpen(false); setFam(null); };
  const menu = useMemo(() => effMenu(MENU, s), [s.dayRot, s.dayOverride]);
  const tab = TABS.some((t) => t.id === s.tab) ? s.tab : 'hoje';
  const u = USER_ORDER.includes(s.active) ? s.active : 'pai';
  const go = (id) => { up((n) => { n.tab = id; }); try { window.scrollTo({ top: 0 }); } catch { /* ignora */ } };
  const openRecipe = (rid) => { up((n) => { n.tab = 'receitas'; n.openRecipe = rid; }); try { window.scrollTo({ top: 0 }); } catch { /* ignora */ } };
  const ws = [...(s.weights[u] || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const cur = ws.length ? ws[ws.length - 1].kg : null;
  const week = clamp(Math.floor(daysBetween(s.startDate, todayStr()) / 7) + 1, 1, 99);
  const dl = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateLabel = dl.charAt(0).toUpperCase() + dl.slice(1);
  const showUsers = tab === 'hoje' || tab === 'cardapio' || tab === 'treino';
  const SyncIcon = sync.state === 'off' || sync.state === 'err' ? CloudOff : sync.state === 'saving' ? RefreshCw : Cloud;

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-white/5 bg-slate-950/75 backdrop-blur-xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20"><Scale size={22} strokeWidth={2.4} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[19px] font-extrabold leading-tight tracking-tight text-white">Protocolo 93kg</h1>
            <p className="truncate text-[13px] text-slate-400">{dateLabel}</p>
          </div>
          {syncConfigured && (
            <button type="button" aria-label="Família e sincronização" onClick={() => setFamOpen(true)} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1 ring-white/10 ${sync.state === 'off' || sync.state === 'err' ? 'bg-orange-400/15 text-orange-200' : 'bg-slate-800 text-emerald-300'}`}>
              <SyncIcon size={18} className={sync.state === 'saving' ? 'animate-spin' : ''} />
            </button>
          )}
          {showUsers && !s.users[u].kid && cur !== null && (
            <div className="text-right">
              <div className="text-[20px] font-extrabold leading-none tabular-nums text-white">{nf(cur, 1)}<span className="text-[12px] text-slate-400"> kg</span></div>
              <div className="mt-1 text-[12px] font-bold text-emerald-300">{u === 'pai' ? (week <= T.weeks ? `Semana ${week}/16` : 'Pós-protocolo') : s.users[u].name}</div>
            </div>
          )}
          {(!showUsers || s.users[u].kid || cur === null) && <div className="text-right text-[12px] font-bold text-emerald-300">{week <= T.weeks ? `Semana ${week}/16` : ''}</div>}
        </div>
        <nav className="mx-auto hidden max-w-5xl gap-1 px-4 pb-3 md:flex" aria-label="Seções">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl text-[14.5px] font-extrabold transition ${tab === t.id ? 'bg-gradient-to-r from-emerald-400/20 to-cyan-400/20 text-white ring-1 ring-emerald-300/40' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}>
              <t.icon size={18} />{t.label}
            </button>
          ))}
        </nav>
        {showUsers && <UserBar s={s} up={up} onEdit={() => setEdit(true)} />}
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-32 pt-4 md:pb-16">
        {tab === 'hoje' && <Hoje key={u} s={s} up={up} menu={menu} u={u} />}
        {tab === 'cardapio' && <Cardapio key={u} s={s} up={up} menu={menu} u={u} openRecipe={openRecipe} />}
        {tab === 'treino' && <Treino key={u} s={s} up={up} u={u} tm={tm} />}
        {tab === 'receitas' && <Receitas tm={tm} s={s} up={up} />}
        {tab === 'compras' && <Compras s={s} up={up} menu={MENU} />}
        {tab === 'fases' && <Fases s={s} up={up} />}
      </main>

      {tab !== 'receitas' && <MiniTimer tm={tm} goTo={() => go('receitas')} />}
      {edit && <Perfil key={u} s={s} up={up} u={u} onClose={() => setEdit(false)} />}
      {s.pendingClose && <FecharDia key={s.pendingClose.date} s={s} up={up} />}
      {famOpen && <FamiliaSheet code={fam.code} status={sync} onClose={() => setFamOpen(false)} onLeave={leave} onSync={() => { if (pending.current.length) saveNow(); else pull(); }} />}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-slate-950/90 backdrop-blur-xl md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Seções">
        <div className="mx-auto grid max-w-lg grid-cols-6">
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <button key={t.id} type="button" onClick={() => go(t.id)} aria-current={on ? 'page' : undefined} className="flex h-[68px] min-w-0 flex-col items-center justify-center gap-1">
                <span className={`grid h-8 w-11 place-items-center rounded-full transition ${on ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950' : 'text-slate-400'}`}><t.icon size={20} strokeWidth={2.3} /></span>
                <span className={`text-[11px] font-bold ${on ? 'text-white' : 'text-slate-500'}`}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
