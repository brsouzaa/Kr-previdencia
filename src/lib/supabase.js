import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY

// 29/12/2026 (Bruno): TRAVA DE LOGIN VENCIDO.
// Quando o login vence (ou a renovacao falha porque o computador voltou da suspensao / internet caiu), a biblioteca
// manda a chamada com a chave publica, sem login. Funcao do banco que exige login, chamada assim, DERRUBA o banco
// inteiro por alguns segundos (falha do Postgres 17.6: quedas de 23, 24, 27, 28 e 29/12).
// Aqui a chamada de FUNCAO (rpc) sem login nem sai do navegador: volta como erro comum e a tela tenta de novo sozinha.
// Nao muda nada para quem esta logado. Tabelas, login, 2FA, arquivos e as paginas publicas (/cadastro, /parceria-pensao)
// seguem iguais: nenhuma delas chama funcao sem login.
function semLogin(headers) {
  const h = new Headers(headers || {})
  const auth = h.get('Authorization')
  return !auth || auth === `Bearer ${supabaseKey}`
}

async function fetchComTrava(input, init) {
  const url = typeof input === 'string' ? input : (input && (input.url || input.href)) || ''
  if (url.includes('/rest/v1/rpc/') && semLogin(init && init.headers)) {
    return new Response(JSON.stringify({ code: 'SEM_LOGIN', message: 'Seu login expirou ou a internet oscilou. Se não voltar sozinho, atualize a página e entre de novo.', details: null, hint: null }),
      { status: 401, headers: { 'Content-Type': 'application/json' } })
  }
  return fetch(input, init)
}

export const supabase = createClient(supabaseUrl, supabaseKey, { global: { fetch: fetchComTrava } })
