# PaceDive — contexto do projeto

App pessoal (Android) pra centralizar tarefas, calendário, rotina/treino,
financeiro e notas. Pacote `com.gat.pacedive` — **nunca mudar** (quebraria a
atualização de quem já tem o app instalado).

```
pacedive/
  mobile/   React Native (Expo SDK 57, RN 0.86, React Navigation v7)
  api/      Next.js 16 (App Router) + Drizzle + Postgres (Neon), no Vercel
```

Repositório privado no GitHub, branch `main`. Vercel: projeto `pacedive-api`
(antes `rotina-api`).

**Endereço da API: `https://rotina-api-gats-projects-889c39d0.vercel.app`** —
o nome antigo ficou, de propósito. Ele está gravado no APK instalado
(`updates.url` em `app.json`) e foi fixado como domínio permanente do projeto
no Vercel. **Nunca remover esse domínio**: o app no celular perderia a API e
as atualizações OTA.

## O dono

Gastão (GitHub `gastaogoncalves`) é o dono e o único usuário real. Escreve em
português informal e rápido, com erros de digitação; testa no celular Android
e manda print. Não é dev de carreira: explicar o porquê em linguagem simples,
sem jargão. Decide visual por referência (Inter, Strava) e é exigente com cor
e forma:

- Laranja vivo, nunca âmbar/terracota/marrom; laranja em pouco lugar.
- "Cantos arredondados" não é círculo.
- Não inventar ícone/arte: um ícone minimalista criado pelo Claude foi
  rejeitado ("odiei"). Usar a arte que ele manda.
- Na dúvida sobre forma, mostrar antes de publicar.

## Decisões fechadas (não reabrir)

- **Mobile nativo** via Expo pro Android. O iPhone usa a **versão web** do
  mesmo código, servida pela própria API em `/app` (veja "Versão web").
- **Backend no Vercel + Postgres no Neon**, pra acessar os dados de outros lugares.
- **Auth**: o APK manda `x-api-key`; o site **não** (seria pública no JS).
  Sem chave, a API só aceita as rotas de entrada (`ROTAS_DE_ENTRADA` em
  `api/src/lib/auth.ts`) ou pedido com sessão válida, conferida na porta.
  Por cima, login por perfil (sessão com token) e trava por biometria no APK.
  Login com Google pelo site só entra em conta **já ligada** a um perfil.
- **Bottom tabs**: Tarefas · Rotina · Home · Financeiro · Notas. O calendário
  vive dentro de Tarefas; Mercado/Compras/nota fiscal dentro de Financeiro.
  Cada aba volta pra raiz ao sair dela (`popToTopOnBlur` — `unmountOnBlur` não
  existe mais no v7).
- **Cor do app é do código, não do usuário.** O usuário só escolhe claro/escuro
  (sem "do sistema"); o padrão é **claro**, inclusive no login.
- **Comando de voz sem IA**: voz→texto on-device + gramática determinística
  (`lib/comandoVoz.ts`, `lib/comandoTreino.ts`).

## Design system

Tudo em `mobile/src/theme`. Nenhuma tela declara cor ou tamanho de fonte literal.

- **`theme/marca.ts` é o único lugar da cor**: `COR_DA_MARCA = '#FC5200'`.
  A paleta inteira (claro e escuro) é gerada a partir dela por `tonal.ts`
  (`construirFamilia`, neutros frios matiz 228) e `paletas.ts`. Trocar a cor do
  app = mudar essa linha.
- Referência visual: Inter/Strava — fundo branco/cinza claro, laranja forte em
  pouco lugar. Paleta do dono: laranja #FC5200, verde #2DC653/#2A9D8F,
  vermelho #E63946, escuro #2B2D42, off-white #F8F9FA. Nada de tons
  âmbar/terracota/"marrom" — já foram rejeitados.
- `primary` é acento (≥ 3:1); `primaryText` é o laranja pra texto (≥ 4.5:1).
  Texto sobre laranja é **branco** no tema claro (preso por teste). Títulos de
  tela usam o laranja.
- Gráficos: entrada verde, saída vermelha; todo gasto é vermelho.
- Cores de categoria (`colors.ts`) marcam categoria, nunca viram botão.
- Todo texto passa por `<Txt variant>`; alvo de toque mínimo 48; contraste
  WCAG 2.2 conferido em teste (`tonal.test`) — ao mexer num tom, rode os testes.
- Logo: `mobile/assets/marca.png` (vetorizada pelo dono). Ícone do launcher com
  fundo transparente.

## Partes que têm pegadinha

- `lib/recorrencia.ts` — motor de repetição (função pura): diária, semanal,
  mensal no dia N, último dia do mês, último dia útil. `events.repeat` é
  varchar(24); valor que não cabe dava 500 — `colunas.test` pega isso.
- `lib/escala.ts` — curvas monótonas (Fritsch–Carlson, não passam abaixo de 0)
  e `fatiaNoPonto` (toque na rosca por geometria, sem toques fantasmas).
- `components/Calendario.tsx` — no Android o `borderRadius` do dia selecionado
  só aparece com borda: por isso todo dia tem borda transparente de 1.5.
- `data/api.ts` — o 401 só derruba a sessão se a requisição saiu com o token
  atual (corrida que apagava o login).
- Avatar fica no banco (`settings.avatarData`), sobrevive a reinstalar.
- `api/src/lib/http.ts` — valida antes do banco; erro 22001 vira 400.

## Publicar

A versão fica em `mobile/app.json` (`version`); `runtimeVersion` é `"3"`.
Comandos rodam de dentro de `api/`:

- **Só JS/visual (OTA)**: suba a `version` → `npm run ota` (e `npm run web`,
  pra o site acompanhar) → commit + push na `main`. O Vercel está ligado ao GitHub (Root Directory `api`) e publica
  sozinho em ~1 min; o app baixa a atualização ao abrir.
  `npm run ota -- --conferir` só confere o ambiente. Sem
  `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_KEY` e
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (de `mobile/.env` ou do ambiente) o script
  **se recusa** — um pacote sem elas deixaria o app sem API.
- **Mudou nativo** (plugin, permissão, ícone, lib nativa): `npm run apk`
  (precisa do Android SDK — só na máquina local) → commit + push. Conferir a
  assinatura: keystore `mobile/credentials/pacedive-release.keystore`, alias
  `pacedive`, SHA-1 `8F:0E:9B:89:…:2B:CE` (mesma chave de sempre; o arquivo
  e o alias eram `rotina`. Cópia do original em `~/.claude/backups/pacedive`).
- `vercel --prod` local **não funciona mais** (Root Directory mudou) — deploy é
  push.
- Mudou schema: `npm run db:push` (precisa de `DATABASE_URL`, só local).

## Versão web (iPhone)

`npm run web` (de `api/`) exporta o app pra `api/public/app`; o push publica em
`<endereço da API>/app`. No iPhone: abrir no Safari → Compartilhar →
"Adicionar à Tela de Início".

- Arquivos `*.web.ts` substituem os nativos no pacote web: `endereco` (mesma
  origem, sem chave), `cofre` (localStorage), `avatar`, `lib/google`
  (redirecionamento OpenID), `lib/reduzirFoto`.
- O script **recusa publicar** se a `EXPO_PUBLIC_API_KEY` aparecer no pacote,
  e achata `assets/` (o .gitignore ignora `node_modules/` e `build/`).
- `mobile/app.config.js` só liga o `baseUrl` `/app` quando o script pede;
  fora dele a config é o app.json puro.
- CSP e cabeçalhos do site em `api/next.config.ts` (só script do próprio
  endereço — é o que protege o token no localStorage).
- Google na web: no console do Google, o client ID Web precisa de
  `<endereço da API>/app` em "URIs de redirecionamento autorizados".
- Safari não lê QR pela câmera: a tela do cupom vira "cole o link".
- Ícones da tela de início: `python mobile/scripts/gerar_icones_web.py`.

## Regras

- Segredos fora do git: `.env*`, `api/.neon`, `.vercel/`, `*.keystore`,
  `*.apk`. Conferir `git status` antes de todo commit.
- O APK embute a `EXPO_PUBLIC_API_KEY` — não distribuir publicamente.
- Não imprimir a chave da API em chat/log.
- Não inventar dados financeiros do dono (valores de gastos fixos, etc.).
- Banco de produção: dado de teste é apagado depois; só o perfil "Gat" (id 1)
  é real. Nada destrutivo no Neon sem pedir.
- **Na nuvem (Claude Code web)**: pode editar, testar e publicar OTA (com as 3
  variáveis no ambiente). Não pode gerar APK (sem Android SDK) nem acessar o
  banco (`DATABASE_URL` não vai pro ambiente da nuvem).
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Testes

De dentro de `api/`: `npm run test:tonal`, `test:escala`, `test:recorrencia`,
`test:treino`, `test:colunas`, `test:classificador`, `test:nfce`,
`test:nfce-parser`, `test:acesso` (porta da API, sem banco). Voz: `npx tsx ../mobile/src/lib/__tests__/comandoVoz.test.ts`.
Tipos: `npx tsc --noEmit` em `mobile/` e em `api/`.

## O que falta

1. **Registro de hábito concluído** — tabela `habit_logs (habit_id, date)`.
2. **Notificações locais** (`expo-notifications`).
3. **Cache offline** (AsyncStorage).
4. **Gastos fixos do dono** — faltam os valores (Claude Code, Wellhub Basic+,
   Spotify estudante, academia da namorada). Não inventar.
5. **Parser do extrato Nubank em PDF** — classificador pronto; parser espera
   um PDF real.
6. Versão web: offline (service worker) e notificações ainda não existem.
