# Rotina App — contexto do projeto

App pessoal pra centralizar tarefas, rotina/academia, calendário, financeiro e
notas. Nasceu de um protótipo do Claude Design e virou dois projetos:

```
rotina-app/
  mobile/   React Native (Expo) — o que roda no celular
  api/      Next.js (App Router) + Drizzle + Postgres (Neon), hospedada no Vercel
```

## Decisões fechadas (não reabrir)

- **Mobile nativo** via Expo, não web/PWA.
- **Backend no Vercel + Postgres no Neon** — decisão explícita pra poder acessar
  os dados de outros lugares, não só do celular.
- **Auth por header `x-api-key`** — não é login de verdade; app de um usuário só.
- **Navegação por bottom tabs** (Hoje · Tarefas · Rotina · Financeiro · Mais).
  Substituiu o stack puro com Home-menu; HIG e Material recomendam tab bar pra
  3–5 destinos de topo.
- **Design system com papéis semânticos** (Material 3): hierarquia por elevação
  tonal, não por borda. A paleta antiga do protótipo foi ajustada porque
  reprovava em contraste — ver abaixo.

## Design system — regras que valem pro app inteiro

Tudo em `mobile/src/theme`. Nenhuma tela declara cor ou tamanho de fonte literal.

1. **`primary` (#AE8FEC) é a única cor de ação.** As cores de identidade
   (`blue`, `orange`, `violet`, `green`, `pink`) marcam categoria — ícone,
   bolinha, badge — e nunca viram botão.
2. **Hierarquia de superfície por elevação tonal**: `surface` → `surfaceLow` →
   `surfaceContainer` → `surfaceHigh` → `surfaceHighest`. Borda só quando o
   elemento precisa de limite próprio.
3. **Todo texto passa pelo `<Txt variant="...">`**, que só aceita variantes da
   escala em `typography.ts`.
4. **Alvo de toque mínimo de 48** (`touch.min`). Ícone pequeno ganha área com
   `hitSlop`, não engordando o layout.
5. **Contraste conferido contra WCAG 2.2**: texto ≥ 4.5:1 em qualquer
   superfície, elemento não-textual ≥ 3:1. Ao trocar um tom, refaça a conta —
   foi assim que os problemas abaixo apareceram.

O que foi corrigido da paleta original do protótipo:

| Antes | Medição | Agora |
|---|---|---|
| `ink3` #766F82 em texto secundário | 3.56:1 — reprova AA | `onSurfaceMuted` #9C95AA (5.2:1) |
| Ícone branco sobre cor de categoria | 2.05–2.88:1 — reprova | ink escuro #17141D (6.3–8.9:1) |
| Borda do card `hairline` #2A2632 | 1.16:1 — invisível | elevação tonal + `outline` #7D7691 |

## Estado atual

**mobile/** (Expo SDK 57, RN 0.86, React Navigation v7)

- 8 telas, todas funcionais — nenhuma placeholder:
  **Hoje** (resumo do dia), **Tarefas** (CRUD completo com categoria, prazo,
  edição, exclusão e filtros), **Rotina** (grade semanal de hábitos),
  **Financeiro** (lançamentos + orçamento), **Calendário**, **Notas**,
  **Perfil** (nome, orçamento, status da conexão) e **Mais**.
- Design system em `src/theme` (colors/typography/spacing) e 13 componentes
  base em `src/components`.
- `src/data/useResource.ts` — hook único com loading, pull-to-refresh, erro
  visível e rollback otimista.
- `src/data/api.ts` — fala com a API ou cai num store em memória quando
  `EXPO_PUBLIC_API_URL` não está definida.
- `src/lib/date.ts` — datas em horário local (25 casos testados) e moeda pt-BR.
- Fontes Sora + Manrope carregadas de verdade via `expo-font`.

**api/** (Next.js 16, Drizzle, Neon)

- CRUD completo das 6 tabelas: `tasks`, `habits`, `events`, `notes`, `expenses`,
  `settings` — 14 rotas.
- `src/lib/http.ts` — wrapper `route()` com auth + tratamento de erro, e
  validadores que rodam antes de encostar no banco (corpo inválido = 400).
- `src/lib/auth.ts` — **falha fechada**: sem `API_KEY`, responde 503 em vez de
  liberar. Comparação de chave em tempo constante.
- `GET /api/health` diz o que falta configurar sem vazar valor de variável.
- Build e lint limpos.

## Banco (conectado)

Projeto Neon `polished-truth-61286336`, branch `production`, banco `neondb`.
As 6 tabelas foram criadas (`db:push`) e populadas (`db:seed`); os 14 endpoints
foram testados de ponta a ponta contra ele — CRUD completo, 404 e validação.

- `api/.neon` vincula a pasta ao projeto; `api/.env.local` tem a `DATABASE_URL`
  (gerada pela CLI do Neon). Ambos fora do git.
- `api/.env` é onde vai a `API_KEY`, que é sua e não vem do Neon.
- `api/src/lib/env.ts` carrega `.env.local` + `.env` pros scripts de CLI —
  `dotenv/config` sozinho leria só `.env` e não acharia a connection string.
- `api/neon.ts` é a policy da branch. O projeto veio com **Neon Auth**
  provisionado (schema `neon_auth`), mas o app **não usa**: a auth continua
  sendo o header `x-api-key`, como decidido.

## Deploy (publicado)

API no Vercel: projeto `rotina-api` (org `gats-projects-889c39d0`).
URL de produção: `https://rotina-api-gats-projects-889c39d0.vercel.app`.
`DATABASE_URL` e `API_KEY` configuradas como Secret no ambiente Production.
`mobile/.env` aponta pra essa URL com a mesma chave.

> **Pendência de 1 clique:** o projeto subiu com *Deployment Protection*
> (Vercel Authentication) ligada por padrão, então a API responde 302 pro SSO
> em vez de servir o JSON. Desligar em Settings → Deployment Protection. A API
> é protegida pelo `x-api-key`, que é o desenho pretendido.

## Fila de trabalho (a–e)

- **(a) Tela financeira + login** — feito.
- **(b) Gastos fixos** — BLOQUEADO: faltam os valores de Claude Code,
  Wellhub Basic+, Spotify estudante e academia da namorada. Não inventar.
- **(c) Extrato do Nubank em PDF** — classificador pronto (33/33). Falta o
  parser, que depende de um PDF real pra não ser escrito no chute.
- **(d) GitHub + APK** — BLOQUEADO em `gh auth login` e `eas login`.
- **(e) Comando de voz** — feito. NÃO precisa de IA: o Android/iOS faz
  voz→texto on-device de graça, e comando de app é linguagem pequena o
  bastante pra gramática determinística (`mobile/src/lib/comandoVoz.ts`,
  22/22 nos testes). O botão de microfone dedicado exige módulo nativo, que
  não roda no Expo Go — por enquanto o campo aceita o ditado do teclado.

## O que falta

1. **Registro de hábito concluído.** Hoje `habits.days` guarda só em quais dias
   da semana o hábito acontece — não existe "marquei que fiz hoje". Pra isso
   falta uma tabela `habit_logs (habit_id, date)`; é a mudança de schema que
   transforma a Rotina de agenda em tracker de verdade.
4. **Notificações locais** (`expo-notifications`) pra lembrete de rotina e de
   tarefa vencendo.
5. **Cache offline** (AsyncStorage). Hoje, sem internet e com a API
   configurada, as telas ficam vazias com um banner de erro.
6. Gráfico de gastos por mês no Financeiro (hoje o total não filtra por mês —
   soma tudo que está na tabela).

## Como rodar

```bash
# Mobile (funciona sozinho, offline)
cd mobile && npm install && npx expo start

# API (precisa de DATABASE_URL, ou ALLOW_INSECURE_LOCAL=1 pra subir sem banco)
cd api && npm install && npm run dev
```

Não há repositório git inicializado — decisão deixada em aberto.
