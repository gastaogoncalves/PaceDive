# Rotina App

App pessoal pra centralizar tarefas, rotina/academia, calendário, financeiro e
notas.

```
rotina-app/
  mobile/   app React Native (Expo) — o que você usa no celular
  api/      API Next.js no Vercel + Postgres no Neon
```

## Por que separado assim

- **mobile/** — Expo/React Native, roda no celular via Expo Go sem precisar de
  Android Studio/Xcode pra desenvolver.
- **api/** — Next.js só de API, com Drizzle + Postgres no Neon. Fica no Vercel
  de graça, então os dados não ficam presos no celular.

## Ver funcionando agora (sem configurar nada)

```bash
cd mobile
npm install
npx expo start
```

Escaneie o QR code com o **Expo Go**. O app sobe com dados de exemplo.

## Colocar de pé com banco real

1. **Banco** — `api/README.md`, passos 1 a 4 (Neon, `.env`, `db:push`).
2. **Deploy da API** — `api/README.md`, passo 6 (Vercel, Root Directory = `api`).
3. **Conectar o app** — `mobile/README.md` (preencher `.env`, rodar com `-c`).

## O que o app tem

| Tela | O que faz |
|---|---|
| **Hoje** | Resumo do dia: o que vence hoje, atrasados, rotina do dia, próximos compromissos e quanto do orçamento já foi |
| **Tarefas** | CRUD completo — categoria, prazo, editar, excluir, filtros (abertas/hoje/atrasadas/todas) |
| **Rotina** | Grade semanal de hábitos: toque nos dias em que cada um acontece |
| **Financeiro** | Lançamentos fixos e variáveis, com barra de orçamento |
| **Calendário** | Compromissos agrupados por data, com o passado colapsado |
| **Notas** | Lista e editor em tela cheia, com categoria |
| **Perfil** | Nome, orçamento mensal e status da conexão com a API |

Navegação por bottom tabs; Calendário, Notas e Perfil ficam em "Mais".

## Convenções

Antes de mexer no código, vale ler as regras de design system e o padrão de
tela no [CLAUDE.md](CLAUDE.md) — em resumo: nenhuma cor ou tamanho de fonte
literal fora de `mobile/src/theme`, e toda rota de API passa pelo wrapper
`route()` de `api/src/lib/http.ts`.

## Git

Cada pasta tem seu `.gitignore` (`node_modules`, `.env`, `.expo`, `.next`).
Nenhum repositório foi inicializado ainda — rode `git init` na raiz (um repo pros
dois projetos) ou um em cada pasta.

> Se for usar um repo só, o Vercel precisa apontar **Root Directory = `api`**.
