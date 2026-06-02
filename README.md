# Z-IA

Cliente de chat com **Anthropic (Claude)** e **IA local via Ollama** (túnel padrão: `https://ia.guilhermezaialaw.com`). Autenticação, conversas e configurações por usuário no **Supabase**.

## Stack

- [TanStack Start](https://tanstack.com/start) + React 19 + Vite
- Supabase (Auth, Postgres, RLS)
- Deploy: [Vercel](https://vercel.com) (preset Nitro `vercel`)

## Desenvolvimento local

```bash
npm install
cp .env.example .env
# Preencha .env com as chaves do projeto Supabase
npm run dev
```

## Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) ou use o existente (`supabase/config.toml` → `project_id`).
2. Aplique as migrations:

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase db push
```

3. No painel Supabase → **Authentication** → URL Configuration, adicione:
   - Site URL: `https://seu-app.vercel.app`
   - Redirect URLs: `https://seu-app.vercel.app/**`, `http://localhost:5173/**`

4. Variáveis necessárias:
   - `VITE_SUPABASE_URL` / `SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY` (anon key)
   - `SUPABASE_SERVICE_ROLE_KEY` (apenas servidor — streaming em `/api/public/chat-stream`)

Chaves Anthropic e URL do Ollama ficam **por usuário** na tabela `user_settings` (não no `.env`).

## GitHub

```bash
git init
git add .
git commit -m "Initial commit: Z-IA chat Claude + Ollama"
```

Crie o repositório em GitHub (site ou [GitHub CLI](https://cli.github.com/)) e envie:

```bash
git remote add origin https://github.com/SEU_USUARIO/Z-IA.git
git branch -M main
git push -u origin main
```

## Vercel

1. Importe o repositório em [vercel.com/new](https://vercel.com/new).
2. **Framework Preset**: Other (o `vercel.json` define build e saída).
3. **Build Command**: `npm run build` (já no `vercel.json`).
4. **Output Directory**: `.vercel/output` (já no `vercel.json`).
5. **Node.js**: 22.x recomendado.
6. Configure as variáveis de ambiente (Production + Preview), espelhando `.env.example`.
7. Após o primeiro deploy, atualize as URLs de redirect no Supabase.

Validar build localmente antes do push:

```bash
npm run build
# Deve existir: .vercel/output/config.json, static/, functions/
```

## IA local (Ollama)

O servidor Vercel chama seu túnel (`local_ai_base_url` nas configurações do usuário). Mantenha o túnel e o Ollama ativos na máquina local; modelos são listados via `/api/tags` no endpoint configurado.

## Licença

Privado — Zaia Law.
