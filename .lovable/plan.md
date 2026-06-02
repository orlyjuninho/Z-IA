# Claude Browser

App tipo Claude com login, chat com streaming, alternância entre **Anthropic Claude** (chave por usuário) e **Ollama local** (via seu túnel `https://ia.guilhermezaialaw.com`), projetos com contexto fixo, anexos e geração de artefatos para download.

## Stack & decisões já tomadas

- TanStack Start + Tailwind + shadcn/ui (já no template)
- **Lovable Cloud** (já habilitado): banco, auth, storage
- Auth: **email/senha + Google** (Google já configurado)
- Tema: **Midnight Indigo**, fontes **Sora + Manrope**, layout **sidebar + chat central**, com **toggle dark/light**
- IA local: **Ollama** (`/api/chat` + `/api/tags`)
- Anthropic: chave por usuário, salva no backend e nunca exposta ao cliente

## Banco (já criado)

`profiles`, `user_settings`, `projects`, `project_files`, `conversations`, `messages`, `artifacts` + buckets privados `chat-attachments`, `project-files`, `artifacts`. RLS escopada por `auth.uid()`.

## O que vou construir (MVP: chat primeiro)

### 1. Design system (`src/styles.css`)
Paleta Midnight Indigo nos modos claro e escuro; fontes Sora (headings) + Manrope (body) via Google Fonts.

### 2. Tema & layout
- `src/components/ThemeProvider.tsx` — claro/escuro/system, persiste em localStorage
- `src/components/ThemeToggle.tsx` — botão sol/lua na header
- `src/components/AppSidebar.tsx` — sidebar shadcn colapsável: Nova conversa, lista de conversas recentes, Projetos, Configurações, perfil + logout no rodapé

### 3. Autenticação
- `src/routes/auth.tsx` — tabs Login/Cadastro com email/senha + botão Google (via `lovable.auth.signInWithOAuth`)
- `src/routes/_authenticated/route.tsx` — gate client-rendered (`ssr: false`) que redireciona para `/auth`
- `src/routes/_authenticated/layout.tsx` (`__root` da subtree) — `SidebarProvider` + header com `SidebarTrigger` + theme toggle

### 4. Configurações (`src/routes/_authenticated/settings.tsx`)
- Campo chave Anthropic (salva via server fn, nunca volta para o cliente em texto puro — só máscara "sk-ant-…XXXX")
- URL do túnel Ollama (default `https://ia.guilhermezaialaw.com`) + modelo (com botão "Listar modelos" chamando `/api/tags`)
- Provedor e modelo padrão
- Botão "Testar conexão" para cada provedor

### 5. Lista de conversas (`src/routes/_authenticated/index.tsx`)
Estado vazio com CTA "Nova conversa"; cards das conversas recentes; botão para iniciar a partir de um projeto.

### 6. Chat (`src/routes/_authenticated/chat.$conversationId.tsx`)
- Header: título da conversa, seletor provedor (Claude/Ollama) + seletor de modelo
- Lista de mensagens com `react-markdown` + `remark-gfm` (suporte a code blocks, tabelas, listas)
- Input com textarea expansível, botão de anexo (PDF/imagem) e enviar
- Stream token-a-token; indicador "digitando…" enquanto recebe
- Botão em cada resposta do assistant: **"Salvar como artefato"** (PDF ou Markdown)
- Anexos exibidos como chips acima do input antes do envio

### 7. Server functions (`src/lib/`)
- `settings.functions.ts` — `getSettings` (retorna sem a chave), `saveSettings`, `testConnection`, `listOllamaModels`
- `chat.functions.ts` — `createConversation`, `listConversations`, `getMessages`, `saveMessage`, `generateTitle` (Lovable AI dá um título à conversa após a 1ª resposta)
- `files.functions.ts` — `uploadAttachment` (signed URL ou base64 para envio), extração de texto de PDF
- `artifacts.functions.ts` — `saveArtifact` (markdown), `generatePdfArtifact` (markdown → HTML → PDF) e retorna URL assinada
- `*.server.ts` — helpers (não importados pelo cliente)

### 8. Streaming SSE (`src/routes/api/public/chat-stream.ts`)
Server route que recebe `conversationId` + `messages` + provider/model, autentica via **Bearer token** do Supabase (validado com `supabaseAdmin.auth.getUser(token)`), roteia para Anthropic (`/v1/messages` com `stream: true`) ou Ollama (`/api/chat` com `stream: true`) e retorna o stream original re-encodado como SSE OpenAI-compatible. Cliente consome via `fetch` + ReadableStream e atualiza a UI token a token.

### 9. Pacotes a instalar
- `react-markdown` + `remark-gfm` ✅ já instalados
- `next-themes` (ou implementação simples própria) para tema claro/escuro
- `@react-pdf/renderer` ou `markdown-pdf` para gerar PDF de artefatos (no servidor, compat. com Workers — escolho `markdown-it` + render PDF puro em JS-only)

### 10. Página inicial pública (`src/routes/index.tsx`)
Redireciona para `/auth` se não logado, para `/` autenticado se logado. Ou landing simples com CTA "Entrar".

## Roadmap pós-MVP (próximas conversas)

- **Projetos**: CRUD, system prompt, upload de arquivos de contexto, conversas vinculadas a projeto
- **Multimodal Anthropic**: PDF/imagem nativo em mensagens via base64
- **Geração de PDF** mais rica com diagramação
- **Conversão de voz** (Whisper) se quiser

## Confirmação

Posso prosseguir com este plano? Vou começar pelo **chat completo + auth + settings + streaming**, deixando projetos para a próxima iteração conforme combinado.
