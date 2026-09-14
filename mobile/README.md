# Rotina App — Mobile (Expo / React Native)

## Rodando local

```bash
npm install
npx expo start
```

Escaneie o QR code com o app **Expo Go**. Sem `.env`, o app roda offline com
dados de exemplo (úteis pra mexer nas telas sem depender do banco).

## Conectando na API real

1. Publique a API (`../api`) no Vercel — veja `../api/README.md`.
2. `cp .env.example .env` e preencha:
   - `EXPO_PUBLIC_API_URL` — a URL do Vercel, **sem barra no fim**
   - `EXPO_PUBLIC_API_KEY` — o mesmo valor da `API_KEY` do backend
3. Reinicie com `npx expo start -c` (o `-c` limpa o cache; variáveis
   `EXPO_PUBLIC_*` são embutidas no bundle e não recarregam sozinhas).

A tela **Perfil** mostra se o app está conectado ou em modo offline.

## Estrutura

```
App.tsx                 carrega as fontes e monta o navigator
src/
  theme/                design system: colors, typography, spacing
  navigation/           bottom tabs + stack interno de "Mais"
  screens/              uma tela por seção
  components/           blocos reutilizáveis (Button, Input, Card, ...)
  data/                 types, mocks, api.ts e o hook useResource
  lib/date.ts           datas em horário local e formatação de moeda
```

## Design system

Todo estilo sai de `src/theme` — não use cor ou tamanho de fonte literal numa
tela.

- **`colors.ts`** — papéis semânticos no estilo Material 3. A hierarquia vem de
  elevação tonal (`surface` -> `surfaceHighest`), não de borda. `primary` (roxo)
  é a única cor de ação; as cores de identidade (`blue`, `green`, ...) marcam
  categoria e nunca viram botão.
- **`typography.ts`** — escala fechada (`display`, `title`, `body`, `caption`...).
  Use o componente `<Txt variant="...">` em vez de `<Text>` direto.
- **`spacing.ts`** — escala 4/8 e `touch.min = 48`, o alvo de toque mínimo.

Os pares de cor foram conferidos contra WCAG 2.2: texto ≥ 4.5:1 sobre qualquer
superfície e elemento não-textual ≥ 3:1. Se trocar um tom, refaça a conta.

## Navegação

Bottom tabs com 5 destinos — **Hoje**, **Tarefas**, **Rotina**, **Financeiro** e
**Mais** (que abre Calendário, Notas e Perfil num stack). A tela Hoje é um
resumo do dia, não um menu: a navegação é papel do tab bar.

## Padrão de tela

Todas seguem a mesma forma — veja `TarefasScreen.tsx` como referência:

```tsx
const { data, loading, refreshing, error, clearError, reload, mutate } =
  useResource(getTasks, [] as Task[]);

// muda na tela na hora e desfaz sozinho se a API recusar
mutate(
  (prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
  () => updateTask(id, { done: !t.done }),
);
```

`useResource` centraliza loading, pull-to-refresh, erro e rollback otimista.
Erro sempre vira um `<Banner>` visível — nada de falha silenciosa.
