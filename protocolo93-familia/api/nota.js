/* Leitura de nota fiscal: valida o código da família e chama a API do Claude com as fotos/texto */
import { buildNotaPrompt } from '../src/notaPrompt.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

async function codeOk(code) {
  const url = process.env.VITE_SUPABASE_URL; const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  const r = await fetch(`${url}/rest/v1/rpc/fam_version`, { method: 'POST', headers, body: JSON.stringify({ p_code: String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '') }) });
  return r.ok;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Use POST' }); return; }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) { res.status(503).json({ error: 'Leitura de nota não configurada (falta ANTHROPIC_API_KEY na Vercel).' }); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const { code, text = '', images = [] } = body || {};
  if (!(await codeOk(code))) { res.status(401).json({ error: 'Código da família inválido.' }); return; }
  const imgs = (Array.isArray(images) ? images : []).slice(0, 4).filter((b) => typeof b === 'string' && b.length < 1_400_000);
  if (!imgs.length && !String(text).trim()) { res.status(400).json({ error: 'Mande foto ou texto da nota.' }); return; }
  const content = [
    ...imgs.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })),
    { type: 'text', text: buildNotaPrompt(imgs.length > 0, String(text)) },
  ];
  const t0 = Date.now();
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, messages: [{ role: 'user', content }] }),
    });
    const j = await r.json();
    console.log(JSON.stringify({ evt: 'nota', ok: r.ok, status: r.status, imgs: imgs.length, ms: Date.now() - t0, in: j?.usage?.input_tokens, out: j?.usage?.output_tokens }));
    if (!r.ok) { res.status(502).json({ error: j?.error?.message || 'Falha na leitura.' }); return; }
    const out = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    res.status(200).json({ text: out });
  } catch (e) {
    console.log(JSON.stringify({ evt: 'nota', ok: false, err: String(e) }));
    res.status(502).json({ error: 'Não consegui falar com o serviço de leitura.' });
  }
}
