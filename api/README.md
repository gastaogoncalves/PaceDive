# Rotina App — API (Next.js + Drizzle + Neon)

API hospedada no Vercel que serve os dados do app mobile. Os dados moram num
Postgres na nuvem (Neon), não no celular, pra dar pra acessar de outros lugares.

## 1. Banco (já configurado)

O projeto no Neon é `polished-truth-61286336`, branch `production`, banco
`neondb`. A pasta está vinculada via `.neon` (fora do git).

Pra recuperar as credenciais numa máquina nova:

```bash
npm i -g neon@latest
neon login
neon link --project-id polished-truth-61286336 --branch production -y
```

Isso escreve `DATABASE_URL` e as demais variáveis em **`.env.local`** — não em
`.env`. As duas são lidas, com `.env.local` tendo prioridade (é a gerada pelo
Neon); `.env` fica pro que você define à mão, como a `API_KEY`.

> Os scripts de CLI (`db:push`, `db:seed`) não passam pelo Next.js, então
> carregam as duas explicitamente via `src/lib/env.ts`. Um `import 'dotenv/config'`
> sozinho leria só `.env` e não enxergaria a connection string do Neon.

## 2. API_KEY

`.env.local` não inclui a `API_KEY` — essa é sua. Crie um `.env` com:

```bash
API_KEY=<uma-chave-aleatoria-longa>
```

No PowerShell, pra gerar uma:

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Max 256 }))
```

> **Atenção:** sem `API_KEY` definida, todas as rotas de dados respondem **503**.
> Isso é proposital — antes elas ficavam abertas, então esquecer a variável no
> Vercel deixava o banco público sem aviso. Pra rodar local sem configurar nada,
> use `ALLOW_INSECURE_LOCAL=1` (e nunca no Vercel).

## 3. Schema e dados

```bash
npm install
npm run db:push    # cria as 6 tabelas (já foi rodado)
npm run db:seed    # popula com exemplos (já foi rodado)
npm run db:studio  # interface visual
```

## 4. Política do Neon (`neon.ts`)

`neon.ts` declara a configuração da branch como código. `neon config plan` mostra
o diff sem aplicar; `neon deploy` aplica e repuxa o `.env.local`.

O projeto tem **Neon Auth** provisionado (o schema `neon_auth`, com 9 tabelas).
Ele veio ligado na criação do projeto e o app **não usa** — a autenticação
continua sendo o header `x-api-key`. Se quiser desligar, mude pra `auth: false`
e rode `neon deploy`.

## 5. Rodar local

```bash
npm run dev
```

`http://localhost:3000/api/health` não exige key e informa o que falta
configurar (banco acessível? `API_KEY` definida?). As demais rotas exigem o
header `x-api-key`.

## 6. Deploy no Vercel

1. Suba o repositório no GitHub.
2. No Vercel: "Add New Project" -> importe o repo -> **Root Directory = `api`**.
3. Em Environment Variables, adicione `DATABASE_URL` e `API_KEY`.
4. Deploy. Confira em `https://<sua-url>.vercel.app/api/health` — se vier
   `"ok": true`, está tudo configurado.
5. Essa URL é o `EXPO_PUBLIC_API_URL` do app mobile.

## Endpoints

Todos exigem o header `x-api-key`, exceto `/api/health`.

| Recurso | Rotas |
|---|---|
| Saúde | `GET /api/health` |
| Tarefas | `GET` · `POST /api/tasks` · `PATCH` · `DELETE /api/tasks/:id` |
| Hábitos | `GET` · `POST /api/habits` · `PATCH` · `DELETE /api/habits/:id` |
| Agenda | `GET` · `POST /api/events` · `PATCH` · `DELETE /api/events/:id` |
| Notas | `GET` · `POST /api/notes` · `PATCH` · `DELETE /api/notes/:id` |
| Gastos | `GET` · `POST /api/expenses` · `PATCH` · `DELETE /api/expenses/:id` |
| Ajustes | `GET` · `PATCH /api/settings` |

`GET /api/settings` cria a linha padrão na primeira chamada, então um banco
recém-criado nunca devolve 404 ali.

## Como as rotas são escritas

Toda rota passa pelo wrapper `route()` de `src/lib/http.ts`, que já cuida de
autenticação e tratamento de erro. Os validadores (`str`, `oneOf`, `isoDate`,
`amount`, `weekDays`) rodam **antes** de encostar no banco, então corpo inválido
vira `400` com mensagem legível em vez de `500`:

```ts
export const POST = route(async (req) => {
  const body = await readJson(req);
  const values = { title: str(body, 'title')!, category: oneOf(body, 'category', TASK_CATEGORIES)! };
  const [created] = await getDb().insert(tasks).values(values).returning();
  return NextResponse.json(created, { status: 201 });
});
```

## Detalhe importante do `numeric`

As colunas `expenses.amount` e `settings.monthlyBudget` são `numeric` no
Postgres e o driver devolve **string** no JSON. Quem normaliza pra `number` é o
mobile, em `src/data/api.ts` — não espalhe `parseFloat` pelas telas.
