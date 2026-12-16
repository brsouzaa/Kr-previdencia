/* Sincronização da família com o Supabase (acesso só por funções, pelo código da família) */
const SB_URL = import.meta.env.VITE_SUPABASE_URL;
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const syncConfigured = !!(SB_URL && SB_KEY);

async function rpc(fn, args) {
  const headers = { apikey: SB_KEY, 'Content-Type': 'application/json' };
  if (String(SB_KEY).startsWith('eyJ')) headers.Authorization = `Bearer ${SB_KEY}`;
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) { const e = new Error((j && j.message) || `Erro ${r.status}`); e.status = r.status; e.body = j; throw e; }
  return j;
}
export const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const famCreate = (code) => rpc('fam_create', { p_code: normCode(code) });
export const famGet = (code) => rpc('fam_get', { p_code: normCode(code) });
export const famVersion = (code) => rpc('fam_version', { p_code: normCode(code) });
export const famSave = (code, data, version) => rpc('fam_save', { p_code: normCode(code), p_data: data, p_version: version });

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function genCode() {
  const a = new Uint32Array(10); crypto.getRandomValues(a);
  const s = Array.from(a, (x) => ALPHA[x % ALPHA.length]).join('');
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}
export const prettyCode = (c) => { const n = normCode(c); return n.length === 10 ? `${n.slice(0, 5)}-${n.slice(5)}` : n; };

// o que é do aparelho (não sincroniza)
export function toShared(s) {
  const { tab, active, openRecipe, ...rest } = s;
  const { view, mode, hide, ...shop } = rest.shop || {};
  return { ...rest, shop };
}
export function withLocal(shared, local) {
  return {
    ...shared,
    tab: local.tab, active: local.active, openRecipe: local.openRecipe,
    shop: { ...(shared.shop || {}), view: local.shop?.view, mode: local.shop?.mode, hide: local.shop?.hide },
  };
}
