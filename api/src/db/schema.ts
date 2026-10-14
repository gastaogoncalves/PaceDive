import {
  primaryKey,
  pgTable,
  serial,
  text,
  varchar,
  date,
  boolean,
  timestamp,
  integer,
  numeric,
  jsonb,
  doublePrecision,
} from 'drizzle-orm/pg-core';

// Schema espelha o modelo de dados do protótipo (Main.dc.html).
// Categorias/tipos ficam como varchar simples (não enum) de propósito —
// mais fácil de evoluir num projeto pessoal sem migration toda hora.

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  title: text('title').notNull(),
  category: varchar('category', { length: 32 }).notNull(), // trabalho | faculdade | pessoal | academia
  dueDate: date('due_date'), // YYYY-MM-DD, opcional
  done: boolean('done').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// A chave é (id, profileId), não só o id.
//
// O id é texto escolhido pelo usuário ('academia', 'estudo'), e com chave
// simples o segundo perfil que criasse um hábito chamado "academia" esbarraria
// no primeiro — ou pior, editaria o hábito dele.
export const habits = pgTable(
  'habits',
  {
    id: varchar('id', { length: 32 }).notNull(), // ex: 'academia', 'estudo'
    profileId: integer('profile_id').notNull().default(1),
    name: text('name').notNull(),
    days: jsonb('days').$type<boolean[]>().notNull().default([false, false, false, false, false, false, false]),
  },
  (t) => [primaryKey({ columns: [t.id, t.profileId] })],
);

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  title: text('title').notNull(),
  // Texto livre, e não uma lista fechada: os tipos sugeridos cobrem o comum,
  // e quem tem um assunto que não está entre eles escreve o dele.
  type: varchar('type', { length: 32 }).notNull(),
  // A cor escolhida na hora de marcar. É ela que pinta o sublinhado do dia no
  // calendário — por isso vive no evento, e não numa tabela de tipos: quem
  // escolhe é quem está marcando, ali.
  color: varchar('color', { length: 9 }),
  date: date('date').notNull(),
  time: varchar('time', { length: 16 }), // ex: "14h", opcional
  // nenhum | diaria | semanal | quinzenal | mensal | mensal_ultimo | mensal_ultimo_util | anual
  //
  // 24, e não 16. Era 16, e "mensal_ultimo_util" tem 18: a primeira pessoa a
  // escolher "último dia útil" levou um erro 500 — o Postgres recusava o valor
  // e o servidor só sabia dizer "erro interno". O teste `colunas` confere cada
  // valor possível contra esta largura.
  repeat: varchar('repeat', { length: 24 }).notNull().default('nenhum'),
});

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  title: text('title').notNull(),
  category: varchar('category', { length: 32 }).notNull(),
  content: text('content').notNull().default(''),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  desc: text('desc').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  type: varchar('type', { length: 16 }).notNull(), // fixo | variavel
  // Em que o dinheiro foi: mercado, alimentação, transporte...
  //
  // Preenchida na criação pelo classificador que já existia pro extrato — ele
  // conhece ~200 estabelecimentos brasileiros e tem 33 casos de teste. Fica
  // gravada, e não calculada na exibição, porque você precisa poder corrigir:
  // o classificador acerta a maioria, não todas.
  category: varchar('category', { length: 24 }),
  // Data do gasto, separada do createdAt: sem isso não dá pra fechar um mês
  // nem lançar algo retroativo — a tela somava a tabela inteira, pra sempre.
  date: date('date').notNull().defaultNow(),
  // Recorrente = repete todo mês; a tela projeta em vez de você redigitar.
  recurring: boolean('recurring').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Entradas: salário e qualquer outra receita. Antes só existia `monthlyBudget`
// em settings, que é um TETO de gasto, não renda — não dava pra saber a
// dinâmica do mês (quanto entrou x quanto saiu x quanto sobrou).
export const incomes = pgTable('incomes', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  desc: text('desc').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  date: date('date').notNull().defaultNow(),
  recurring: boolean('recurring').notNull().default(false),
  // Último mês em que esta entrada ainda vale (AAAA-MM-DD), pra recorrente.
  //
  // Sem isso, mudar o salário reescrevia o passado: a linha é projetada em
  // todo mês a partir da data, então trocar 3800 por 4500 fazia parecer que
  // você sempre ganhou 4500. Agora a linha antiga é encerrada e uma nova
  // começa, e cada mês guarda o que de fato entrou nele.
  until: date('until'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Investimentos. `rate` é texto livre ('130% do CDI') porque o que importa é
// registrar a posição; calcular rendimento exigiria a série do CDI.
export const investments = pgTable('investments', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  institution: varchar('institution', { length: 64 }).notNull(),
  product: varchar('product', { length: 64 }).notNull(),
  rate: varchar('rate', { length: 48 }),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  // Data da aplicação — de quando o dinheiro está rendendo.
  //
  // Separada do `updatedAt`, que é carimbo técnico e muda a cada edição: se o
  // rendimento saísse dele, corrigir um centavo no saldo zeraria o histórico
  // de juros. Começa na data do cadastro e você ajusta se aplicou antes.
  appliedAt: date('applied_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Patrimônio: bens que você possui (casa, moto, etc.).
//
// `details` é jsonb de propósito: cada tipo de bem tem campos que só fazem
// sentido pra ele — imóvel tem endereço e IPTU, veículo tem placa e ano. Criar
// coluna pra cada um deixaria a tabela cheia de NULL e exigiria migration toda
// vez que surgisse um tipo novo. O app sabe quais campos mostrar por tipo.
export const assets = pgTable('assets', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  kind: varchar('kind', { length: 24 }).notNull(), // imovel | veiculo | outro
  name: text('name').notNull(),
  value: numeric('value', { precision: 14, scale: 2 }).notNull(),
  // Saldo devedor, quando financiado. Patrimônio líquido = value - debt.
  debt: numeric('debt', { precision: 14, scale: 2 }),
  details: jsonb('details').$type<Record<string, string>>().notNull().default({}),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Perfis com senha. A senha é guardada como derivação PBKDF2-SHA256 com salt
// por perfil — nunca em texto puro, e sem dependência nativa (Web Crypto).
export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 48 }).notNull().unique(),
  // Continua obrigatório: quem entra pelo Google recebe um hash aleatório que
  // ninguém conhece. Perfil sem senha utilizável é melhor do que uma coluna
  // que às vezes é nula — a rota de senha nunca precisa de um caso especial.
  passwordHash: text('password_hash').notNull(),
  // Identidade Google, quando existir. O `sub` é o id estável da conta; o
  // e-mail o Google deixa mudar, então ele serve pra exibir, não pra casar.
  googleSub: varchar('google_sub', { length: 64 }).unique(),
  email: varchar('email', { length: 160 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Sessão de login: guarda o HASH do token, não o token. Vazou o banco, ninguém
// entra com o que está lá.
export const profileSessions = pgTable('profile_sessions', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
  profileId: integer('profile_id').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
});

// Configurações simples de usuário único (orçamento mensal, nome de exibição etc.)
// — uma linha só, id fixo = 1, já que o app é de uso pessoal (sem multiusuário).
// Uma linha POR PERFIL, e o id da linha É o id do perfil.
//
// Antes era uma linha só pro app inteiro (id fixo 1): tema, foto, cor e
// orçamento eram compartilhados entre todos os perfis. Reaproveitar o id como
// chave do perfil resolve sem coluna nova e sem migração de dados — a linha 1
// que já existe continua sendo a do perfil 1.
export const settings = pgTable('settings', {
  id: integer('id').primaryKey().default(1),
  monthlyBudget: numeric('monthly_budget', { precision: 10, scale: 2 }).notNull().default('2500'),
  displayName: text('display_name').notNull().default(''),
  // personalização do perfil
  // Marcador, não caminho: vale 'servidor' quando existe foto guardada em
  // `avatarData`. Guardava o caminho do arquivo no aparelho, e era por isso que
  // a foto sumia ao reinstalar — o caminho continuava no banco, apontando pra
  // um arquivo que o desinstalador tinha apagado.
  avatarUri: text('avatar_uri'),
  // A foto em si, em base64. Fica numa coluna à parte e NÃO sai no GET das
  // settings: elas são lidas em toda tela, e carregar a imagem junto poria
  // dezenas de KB em cada leitura. Sai só pela rota própria, uma vez, e o app
  // guarda em arquivo local depois disso.
  avatarData: text('avatar_data'),
  accentColor: varchar('accent_color', { length: 9 }),  // cor do nome
  theme: varchar('theme', { length: 8 }).notNull().default('claro'), // escuro | claro | auto
});

// Exercícios do treino do usuário, agrupados por divisão (push/pull/legs).
// `exerciseId` aponta pro banco de animações (github.com/hasaneyldrm/exercises-dataset);
// `name` é o nome em português que o usuário usa de verdade na academia, que
// nem sempre bate com o nome em inglês do dataset.
export const workoutExercises = pgTable('workout_exercises', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  day: varchar('day', { length: 16 }).notNull(), // push | pull | legs
  name: text('name').notNull(),
  exerciseId: varchar('exercise_id', { length: 16 }), // id no dataset, null se for livre
  gif: varchar('gif', { length: 96 }), // nome do arquivo .gif
  sets: integer('sets').notNull().default(3),
  reps: varchar('reps', { length: 16 }).notNull().default('10-12'),
  // carga em kg; numeric pra não ter erro de ponto flutuante (chega como string no JSON)
  weight: numeric('weight', { precision: 6, scale: 2 }),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Lista de compras. `price` e `brand` são preenchidos depois da compra —
// pela nota fiscal — pra virar histórico de quanto cada item custou.
export const shoppingItems = pgTable('shopping_items', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  name: text('name').notNull(),
  qty: numeric('qty', { precision: 8, scale: 3 }).notNull().default('1'),
  unit: varchar('unit', { length: 12 }).notNull().default('un'),
  checked: boolean('checked').notNull().default(false),
  price: numeric('price', { precision: 10, scale: 2 }),
  brand: text('brand'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Wishlist: o que você quer comprar. Um desejo agrupa várias OPÇÕES (lojas
// diferentes do mesmo produto), cada uma com link, preço e descrição.
export const wishes = pgTable('wishes', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  title: text('title').notNull(),
  note: text('note'),
  bought: boolean('bought').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const wishOptions = pgTable('wish_options', {
  id: serial('id').primaryKey(),
  wishId: integer('wish_id').notNull(),
  url: text('url'),
  price: numeric('price', { precision: 10, scale: 2 }),
  description: text('description'),
  // data de inclusão gerada automaticamente
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Registro de treino feito: qual divisão, em que dia.
//
// Até aqui `habits.days` só dizia em quais dias o treino ESTÁ PREVISTO. Não
// havia como marcar que você foi — então não existia sequência, nem progresso
// da semana, nem histórico. É esta tabela que transforma a Rotina de agenda
// em acompanhamento.
export const workoutLogs = pgTable('workout_logs', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  day: varchar('day', { length: 16 }).notNull(), // push | pull | legs
  date: date('date').notNull(),
  note: text('note'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Compras lidas da nota fiscal, pra virar histórico de preço.
export const purchases = pgTable('purchases', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull().default(1),
  chave: varchar('chave', { length: 44 }).notNull().unique(), // evita a mesma nota duas vezes
  estabelecimento: text('estabelecimento'),
  cnpj: varchar('cnpj', { length: 14 }),
  total: numeric('total', { precision: 10, scale: 2 }),
  date: date('date').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const purchaseItems = pgTable('purchase_items', {
  id: serial('id').primaryKey(),
  purchaseId: integer('purchase_id').notNull(),
  profileId: integer('profile_id').notNull().default(1),
  descricao: text('descricao').notNull(),
  // Campos derivados do nome, gravados na ingestão: reprocessar nota antiga
  // depois seria pior, porque o dicionário de marcas muda com o tempo.
  categoria: varchar('categoria', { length: 48 }),
  marca: varchar('marca', { length: 48 }),
  cluster: varchar('cluster', { length: 96 }),
  quantidade: numeric('quantidade', { precision: 10, scale: 3 }).notNull().default('1'),
  unidade: varchar('unidade', { length: 12 }),
  valorUnitario: numeric('valor_unitario', { precision: 10, scale: 2 }).notNull(),
  valorTotal: numeric('valor_total', { precision: 10, scale: 2 }).notNull(),
  /** Preço por litro/quilo — o que torna tamanhos diferentes comparáveis. */
  precoBase: numeric('preco_base', { precision: 10, scale: 4 }),
  unidadeBase: varchar('unidade_base', { length: 4 }),
});

// Tentativas de login, pra travar força bruta.
//
// Chaveada pelo NOME tentado, não pelo perfil: quem ataca chuta nomes que
// podem nem existir, e contar só os que existem deixaria a porta aberta pra
// descobrir quais existem pelo comportamento.
//
// Mora no banco porque a API é serverless: não há memória compartilhada entre
// duas requisições, então um contador em RAM zeraria sozinho a cada chamada.
export const loginAttempts = pgTable('login_attempts', {
  name: varchar('name', { length: 48 }).primaryKey(),
  failures: integer('failures').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Contador da Rotina: quanto tempo levou ir a um lugar ou fazer alguma coisa.
// Uma linha por medição; o resumo (média, melhor) é calculado no app.
export const timings = pgTable('timings', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull(),
  label: varchar('label', { length: 60 }).notNull(),
  startedAt: timestamp('started_at').notNull(),
  seconds: integer('seconds').notNull(),
  // O tempo exato, em ms (o contador mostra milésimos). Nulo nas medições
  // feitas antes dele; `seconds` continua preenchido em todas.
  millis: integer('millis'),
  // Como foi (a_pe, bicicleta, moto, carro, onibus, trem) — o meio do trecho
  // mais longo quando houve pontos marcados. Nulo nas medições antigas.
  mode: varchar('mode', { length: 12 }),
  // Os trechos entre pontos marcados no caminho ("Estação"):
  // [{ ate: 'Estação' | null (chegada), ms, meio }]. Nulo sem marcação.
  segments: jsonb('segments').$type<{ ate: string | null; ms: number; meio: string | null }[]>(),
  // O caminho feito, gravado pelo GPS: [[lat, lng], …] já simplificado
  // (~8 m). Nulo sem GPS. Desenha o mapa do histórico da rota.
  path: jsonb('path').$type<[number, number][]>(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Onde o perfil está, pros feriados do calendário. Uma linha por perfil.
//
// Tabela própria, e não colunas em `settings`: as settings são lidas em toda
// tela, e uma coluna nova ainda não criada no banco derrubaria o app inteiro.
// Assim, sem a tabela, só os feriados somem (503 tratado em `http.ts`).
// O nome da cidade não fica aqui: sai do código IBGE, em `lib/feriados.json`.
export const locations = pgTable('locations', {
  profileId: integer('profile_id').primaryKey(),
  uf: varchar('uf', { length: 2 }).notNull(),
  ibge: integer('ibge').notNull(),
  // A flag "mostrar feriados" do calendário.
  holidays: boolean('holidays').notNull().default(true),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Relógio (app do Galaxy Watch). Ele não tem login próprio: o celular, já
// logado, gera um código de 6 dígitos e o relógio troca esse código por uma
// sessão do MESMO perfil. Código: vale 5 minutos, uma vez só, guardado em hash.
export const watchCodes = pgTable('watch_codes', {
  codeHash: varchar('code_hash', { length: 64 }).primaryKey(),
  profileId: integer('profile_id').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

// A sessão do relógio fica numa tabela à parte, e não em `profile_sessions`,
// porque ela é RESTRITA: só consulta e as marcações que o relógio faz (lista
// em `lib/relogio.ts`). Um relógio perdido não mexe em finanças, senha, nada.
export const watchSessions = pgTable('watch_sessions', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
  profileId: integer('profile_id').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
});

// ---------------------------------------------------------------- amigos
// Hub de amigos (foco: academia). Regra de ouro: um perfil só lê algo de
// outro se forem amigos ACEITOS e se o dono ligou aquele compartilhamento
// (`friend_shares`, tudo começa desligado). Regras puras em lib/amigos.ts.

/** O código que você passa pra alguém te adicionar (6 letras/números). */
export const friendCodes = pgTable('friend_codes', {
  profileId: integer('profile_id').primaryKey(),
  code: varchar('code', { length: 8 }).notNull().unique(),
});

/** Pedido de amizade: `pendente` até o outro aceitar. Recusar/remover apaga. */
export const friendships = pgTable('friendships', {
  id: serial('id').primaryKey(),
  fromId: integer('from_id').notNull(),
  toId: integer('to_id').notNull(),
  status: varchar('status', { length: 12 }).notNull().default('pendente'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/** O que cada perfil mostra aos amigos. Sem linha = nada. */
export const friendShares = pgTable('friend_shares', {
  profileId: integer('profile_id').primaryKey(),
  treinos: boolean('treinos').notNull().default(false),
  conquistas: boolean('conquistas').notNull().default(false),
  treinoCopiavel: boolean('treino_copiavel').notNull().default(false),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/** Conversa 1 a 1 entre amigos. */
export const friendMessages = pgTable('friend_messages', {
  id: serial('id').primaryKey(),
  fromId: integer('from_id').notNull(),
  toId: integer('to_id').notNull(),
  text: varchar('text', { length: 1000 }).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ---------------------------------------------------------- notificações do banco
// Toda notificação do app do Nubank que o celular repassa (o APK lê as
// notificações com a permissão "Acesso a notificações"). O texto é lido aqui
// no servidor por `lib/notificacaoBanco.ts`:
//  - lancada: virou gasto/entrada (o id fica em expense_id/income_id);
//  - ignorada: sabemos o que é e não é dinheiro (ex.: cartão verificado);
//  - nao_lida: não soube ler — aparece no Financeiro pra classificar depois;
//  - descartada: o dono tirou da lista.
// `key` = hash do perfil + identidade da notificação: a mesma notificação
// chegando duas vezes (o celular reenvia as que estão na bandeja ao religar)
// não vira dois gastos.
export const bankNotifications = pgTable('bank_notifications', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull(),
  key: varchar('key', { length: 64 }).notNull().unique(),
  app: varchar('app', { length: 64 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  text: varchar('text', { length: 1000 }).notNull(),
  postedAt: timestamp('posted_at').notNull(),
  status: varchar('status', { length: 12 }).notNull(),
  expenseId: integer('expense_id'),
  incomeId: integer('income_id'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// "Avaliar o app" (Perfil): uma nota de 1 a 5 estrelas por perfil, com
// comentário opcional. Avaliar de novo substitui a anterior.
export const appRatings = pgTable('app_ratings', {
  profileId: integer('profile_id').primaryKey(),
  stars: integer('stars').notNull(),
  comment: varchar('comment', { length: 500 }),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Lugares do Contador (Casa, Trabalho, Faculdade…): com eles o celular sabe
// que você CHEGOU e fecha a medição sozinho. `radius` = raio de chegada (m).
export const places = pgTable('places', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull(),
  name: varchar('name', { length: 40 }).notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  radius: integer('radius').notNull().default(150),
  // O endereço escolhido na busca ("Av. Cândido X, 1000 · Mogi das Cruzes").
  address: varchar('address', { length: 200 }),
  // O setor ("Casa", "Trabalho", "Academia"…): agrupa Minha casa e Casa da
  // namorada. Nulo nos antigos — o app deduz do nome.
  category: varchar('category', { length: 24 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// VA/VR (vale-alimentação e vale-refeição, pedido do dono, 07/10): o crédito
// que cai no cartão e os gastos pagos com ele. Mora numa tabela à parte de
// propósito — entrada de vale NÃO é dinheiro na conta, e nada daqui pode
// entrar no Saldo, no gráfico de entradas e saídas ou no resumo do mês.
export const vales = pgTable('vales', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id').notNull(),
  beneficio: varchar('beneficio', { length: 2 }).notNull(), // VA | VR
  tipo: varchar('tipo', { length: 8 }).notNull(), // credito | gasto
  desc: varchar('desc', { length: 80 }).notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  date: date('date').notNull().defaultNow(),
  category: varchar('category', { length: 24 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// O que foi marcado como feito num dia (2.66.0): a rotina de "Todo dia" do
// widget (creatina de manhã e à noite). Uma linha por compromisso por dia;
// desmarcar apaga a linha. Sem id: a chave é o próprio trio.
export const marcados = pgTable(
  'marcados',
  {
    profileId: integer('profile_id').notNull(),
    eventId: integer('event_id').notNull(),
    date: date('date').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.eventId, t.date] })],
);
