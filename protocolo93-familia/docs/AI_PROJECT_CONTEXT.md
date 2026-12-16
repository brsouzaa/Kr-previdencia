# Protocolo 93kg · Gestão & Família — contexto do projeto

## O que é
App web (React + Vite + Tailwind + lucide-react) da família: painel diário por pessoa (Pai, Esposa, Filho de 3 anos),
cardápio de 30 rotinas, receitas com timer, lista de compras calculada do cardápio, despensa (estoque),
leitura de nota fiscal, aba de treino com alternativas por equipamento e protocolo de 16 semanas do Pai.

## Arquitetura
- `src/data.js`: alimentos (macros por 100 g), porções por pessoa, pratos, rotinas, itens de compra, receitas, usuários padrão, fases.
- `src/engine.js`: cardápio de 30 rotinas, porções, macros, lista de compras, saquinhos de carne, despensa (necessidade, viabilidade).
- `src/gym.js`: equipamentos, exercícios com alternativas, planos de treino (Pai sem perna por padrão; Esposa 3 ou 4 dias).
- `src/sync.js`: sincronização com Supabase pelo código da família (só funções RPC, tabela fechada).
- `src/App.jsx`: interface e regras de estado.
- `api/nota.js`: função Vercel que valida o código da família e chama a API do Claude para ler a nota.
- `supabase/familia_protocolo93.sql`: tabela `familias` + funções `fam_create/fam_get/fam_version/fam_save`.

## Decisões que não devem ser desfeitas
- Rotinas não são presas ao calendário: só avançam quando o dia é fechado/validado.
- Trava: ao virar o dia sem validar, o app exige fechar o dia anterior (o que cada um comeu). O feito sai da despensa;
  almoço/jantar que ninguém fez passa para o dia seguinte no mesmo horário (dayOverride).
- A próxima rotina é escolhida pelo estoque (pula rotina sem carne/ovos suficientes).
- Filho: em dia de escola (seg-sex) café e almoço são na escola; em casa só lanche, jantar e ceia.
- Pai usa Mounjaro (prescrição médica); o app não indica dose. Esposa não usa; foco dela é definição.
- Sincronização: estado da família inteiro em um JSON com versão; conflito = pega o remoto e reaplica as ações pendentes.
- `ANTHROPIC_API_KEY` só na Vercel, nunca no front.

## Como rodar
`npm install` · `npm run dev` (precisa de `.env.local` com as variáveis do `.env.example`).
