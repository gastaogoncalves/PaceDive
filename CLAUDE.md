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
- **Simetria é essencial** (regra do dono): elementos irmãos com o mesmo
  tamanho e as mesmas linhas na mesma altura (título, legenda, barra
  alinhados entre cartões); grade sem "buraco" na última linha — se o número
  de itens não fecha a grade, mude a organização (ex.: conquistas viraram 1
  cartão por trilha, 2×2). Texto que pode quebrar em 2 linhas quebra a
  simetria: 1 linha, ajustando o tamanho.
- **Nada de mensagem ao desenvolvedor na tela**: nunca "mande print pro
  Claude", "APK gerado no PC", "precisa do APK novo (…)" — o usuário do app
  não é o dev. Falta peça no app instalado = "Atualize o app pra usar".
- **Sem texto explicativo na tela** (regra do dono, 2.45.0): nada de
  legenda/rodapé explicando como a coisa funciona ("Baixa só o que mudou,
  sem reinstalar", "Galaxy Watch: mostra um código…", "feriados do
  calendário", "Toque num lugar pra…"). Polui mais do que diz. A explicação
  aparece **quando a pessoa usa** a função (ao tocar: diálogo, aviso, folha).
  Na linha fica só o título e, se tiver, o ESTADO/valor (Ligado, Indisponível,
  "Mogi das Cruzes, SP", "Definir"). Estados vazios (EmptyState) e dicas
  dentro de formulário continuam.

## Decisões fechadas (não reabrir)

- **Mobile nativo** via Expo pro Android. O iPhone usa a **versão web** do
  mesmo código, servida pela própria API em `/app` (veja "Versão web").
- **Backend no Vercel + Postgres no Neon**, pra acessar os dados de outros lugares.
- **Auth**: o APK manda `x-api-key`; o site **não** (seria pública no JS).
  Sem chave, a API só aceita as rotas de entrada (`ROTAS_DE_ENTRADA` em
  `api/src/lib/auth.ts`) ou pedido com sessão válida, conferida na porta.
  Por cima, login por perfil (sessão com token) e trava por biometria no APK.
  **Cadastro aberto** (pedido do dono — a namorada usa iPhone): pelo site dá
  pra criar perfil com senha ("Não tem perfil? Criar um" no login) ou com
  Google (conta nova vira perfil novo, nunca adota um existente). Teto de 3
  cadastros por dia no total (`lib/cadastro.ts`). **Nenhuma adoção de
  perfil pelo Google** (2.50.0, preparo pra Play Store): o APK adotava perfil
  sem Google com o mesmo nome — com o app público, qualquer "Ana" tomaria o
  perfil "Ana". Quem tem perfil com senha entra com a senha.
- **Bottom tabs (2.61.0)**: Agenda · Rotina · Home · Financeiro · **Treino**.
  A aba Notas saiu da barra; o Treino (TreinoScreen + Banco de exercícios,
  `TreinoNavigator`) ganhou a 5ª posição. Mercado/Compras/nota fiscal dentro
  de Financeiro.
- **Agenda (2.61.0, escolhida pelo dono na prévia `previas/agenda-nova.html`,
  variante B)**: a rota continua `Tarefas`/`TarefasHome` (rótulo "Agenda"),
  SEM subabas. `TarefasAbas` = `CalendarioScreen embaixo={…}`: calendário de
  **2 semanas** (`Calendario semanas={2} titulo="Próximos dias"` — o dono
  achou "Esta semana e a próxima" feio); legenda e "Mostrar feriados" sempre
  à vista; **"Ver o mês" ABRE UMA TELA** (2.61.1, pedido do dono: tela nova
  com voltar, não expandir) — `Calendario` no TarefasStack = o
  `CalendarioScreen` sem `embaixo` (mês com ‹ ›, agenda mês a mês, "Já
  passou"); voltar recarrega a Agenda. Na Agenda: cartão do dia, "Novo
  compromisso" e, embaixo, `Segmentado` **Tarefas |
  Notas** (uma lista de cada vez; montam na 1ª visita e ficam). As telas de
  Tarefas e Notas rodam embutidas via `TelaEmbutida` (components/Screen.tsx:
  o `Screen` de dentro vira um bloco que rola com o de fora). Atalho:
  `navigate('Tarefas', { screen: 'TarefasHome', params: { aba: 'notas' } })`.
  "+1" de nota cai na Agenda; de treino, no Treino.
- **Subabas (2.46.0, pedido do dono: "tudo no seu devido lugar")**: coisa
  diferente não divide tela nem ícone. `components/SubAbas.tsx`: nomes no
  topo com larguras iguais, tracinho laranja que desliza (igual ao da barra)
  e a tela corre pro lado (só deslocamento, 360 ms, SAIDA, nativo — sem
  esmaecer, por causa das sombras cinza); cada subaba monta na 1ª visita e
  fica montada. Raízes em `screens/AbasInternas.tsx`: **Rotina** = Hábitos ·
  Contador (bolinha laranja se estiver rodando; a Academia virou a aba
  Treino em 2.61.0); **Financeiro** = Mês · Investimentos
  (+ Patrimônio) · Compras (MercadoScreen: lista, cupom, wishlist).
  `FinanceiroScreen secao`. Ícone da Rotina virou `repeat` (o halter dizia
  "só academia"). Atalho pra uma subaba: `navigate('Rotina', { screen:
  'RotinaHome', params: { aba: 'contador' } })`.
  Cada aba volta pra raiz ao sair dela (`popToTopOnBlur` — `unmountOnBlur` não
  existe mais no v7).
- **Cor do app é do código, não do usuário.** O usuário só escolhe claro/escuro
  (sem "do sistema"); o padrão é **claro**, inclusive no login. **2.52.4**:
  escuro SÓ com `theme: 'escuro'` — o antigo 'auto' não segue mais o modo
  noturno do celular, e as páginas do site (`globals.css`) não têm mais
  `prefers-color-scheme: dark`.
- **Comando de voz sem IA**: voz→texto on-device + gramática determinística
  (`lib/comandoVoz.ts`, `lib/comandoTreino.ts`). Home e Treino usam o mesmo
  `BotaoMicrofone` (um toque e fala; não o microfone do teclado).

## Design system

Regras gerais de design do dono (cor com significado, simetria, sem texto
explicativo, movimento, estados): skill **`design-de-interface`**
(`.claude/skills/design-de-interface/SKILL.md`) — ler antes de mexer em tela.
Abaixo, o que é específico deste projeto.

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
- Gráficos: entrada verde, saída vermelha; todo gasto é vermelho (barras de
  gasto, dívida, preço que subiu). Preço que desceu é verde. Barra de gasto
  usa `colors.gasto` (#E63946, o vermelho vivo do dono); o `danger` do tema
  claro é mais escuro (#C1121F) porque vira texto — o dono não gostou dele
  na barra.
- **Cor tem que ter significado** (diretriz do dono): cor diz alguma coisa —
  estado, progresso, perigo, categoria — e não serve só pra colorir. Na
  dúvida, neutro (`onSurfaceVariant` sobre `surfaceHigh`). Muitas cores
  juntas pioram a leitura: ícone de linha de ajuste é neutro; laranja =
  ativo/progresso/conquista/ação; vermelho = perigo ou gasto; verde =
  entrada/feito. `IconBadge` sem `color` é neutro (o padrão); só passe cor
  quando ela significar algo. Revisão feita no app todo (2.29.3): Patrimônio,
  Wishlist, Investimentos, Treino, Contador, tipos de bem e ondas do login
  perderam cor decorativa; ficaram as cores de categoria, dos gráficos
  (ligam fatia à legenda), entrada/saída e estados.
- Cores de categoria (`colors.ts`) marcam categoria, nunca viram botão. São
  fixas em `paletas.ts` (azul, verde, petróleo #2A9D8F, violeta, rosa) — o
  dourado que existia ali foi trocado pelo petróleo por ler como âmbar.
- Véus e fundos escurecidos vêm do tema (`colors.scrim`, `comAlfa`), nunca
  de `rgba` solto.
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
- Cor de compromisso (`lib/coresDeEvento.ts`): o banco guarda hex do tema do
  dia em que foi marcado; a tela traduz pro nome da cor e desenha no tema de
  agora (`corNaTela`). Tipo que já tem cor não pergunta de novo (`corDoTipo`,
  o mais recente vence). Âmbar saiu da lista; os antigos aparecem petróleo.
  Tocar num compromisso edita (numa série, edita a série).
- **Investimento por voz/texto (2.43.0)**: "investimento de 1414,38 reais
  em CDB 130%" virava GASTO de R$ 130. Intenção `investimento` em
  `comandoVoz` (gatilho antes de tudo: investimento/investi/apliquei…): a
  TAXA sai antes do valor; produto e banco por listas (CDB, LCI, Tesouro…;
  Nubank, Inter…); "CDB 130%" = "130% do CDI" (o servidor calcula o
  rendimento por esse texto). Banco não dito = "Não informado". Junto,
  `extrairValor` lia números grandes pela metade: "1414,38" → 141, "1.000"
  → 1, "2 mil" → 2 (corrigido; casos no `comandoVoz.test`). Financeiro:
  botão **+** laranja (quadrado arredondado) na seção Investimentos abre
  "Novo investimento".
- **Bateria de frases do dono (2.48.0)**: `mobile/src/lib/__tests__/bateria.test.ts`
  (386 frases de voz e treino) e `api/src/lib/__tests__/bateria.test.ts` (173:
  categoria, frase→categoria, Nubank, nota fiscal) — rodam no `npm test`.
  Frase nova que falhar no celular = acrescentar ali primeiro. Decisões:
  **uma operação por frase** (gasto+entrada/investimento juntos, ou dois
  valores com dois lugares → "não entendi"); **gasto planejado LANÇA**
  ("vou gastar 100 no mercado amanhã", "vou pagar 80 sexta" → data pra
  FRENTE; o dono planeja gastos — voltou atrás em 01/10), mas vontade não
  ("quero comprar", "vou investir" → nada); "preciso/tenho que" = tarefa; frase que começa com verbo no
  infinitivo e sem valor = tarefa ("pagar o boleto sexta", "tirar o lixo");
  "tenho <x> <quando>" = compromisso; "nova agenda X" / "adicionar na agenda X" = compromisso (2.66.9); "adicionar/novo/marcar compromisso|consulta X" = compromisso (2.63.1; antes o "adicionar" virava tarefa); hora de 1 a 6 sem "da manhã" = tarde ("dentista 3:30" = 15:30); **sem palavra-chave mas com QUANDO = compromisso** (2.66.9, dono: "seja mais flexível": "dentista às 14", "15/09 show de comédia"; "vou <verbo> amanhã" = tarefa; a tela confirma antes);
  **nota guarda o texto como foi dito** (acento, pontuação; `nota()` usa o
  original); uma unidade não ganha "1x"; "assinatura/assinei" = fixo;
  "essa semana" = hoje; "semana passada" = −7 dias; "de manhã" sem hora =
  sem horário; capacete = Transporte; Mercado Pago/Apple Store = Serviços;
  Pix cancelado/recusado fica em "não consegui ler" (sem print real ainda).
  Uma leitura de dinheiro só (`lerDinheiro`: gasto, entrada e fala solta),
  números por extenso em `lib/extenso.ts` (também no treino; tolera 1 letra
  errada em palavra longa), "1k", hesitação ("uns", "tipo"), correção
  ("50, não, 55"). Classificador: termo de até 5 letras só como palavra
  inteira ("GAS" não pega "GASTO"), `=TERMO` = nome inteiro, e 1 letra
  errada tolerada ("mercdo", "carrefur"). Nubank: compra
  cancelada/recusada/não aprovada = ignorar, "R$ 50" sem centavos, "no
  cartão final". **Sem lookbehind `(?<` nas regex do app** (motor do celular).
- **Produtos da nota fiscal (2.48.1)**: `api/src/lib/produto.ts` tem um
  CATÁLOGO (antes do leitor antigo, palavra a palavra) que diz o QUE é o
  produto e o que o diferencia — corte de carne, sabor/zero do refrigerante,
  integral/desnatado/sem lactose, arroz parboilizado, feijão carioca/preto,
  ração cão/gato e filhote, dose de remédio… Vence a regra que casa MAIS CEDO
  no nome ("CHOC HERSHEYS AO LEITE" = chocolate). Coca e Pepsi = mesmo grupo
  (cola); guaraná é outro. `preparar()` lê "BEB.ENERGETICA", "S/GAS",
  "LT350", "C8", "20CPR". Vendido por peso: "KG" solto no nome ou `UN: KG`
  da nota (`entenderProduto(desc, unidade)`) = preço do quilo. Item sem
  tamanho no nome fica fora da comparação de preço. A lista real do dono
  (271 itens) está em `api/src/lib/__tests__/produtosDoDono.txt` e roda na
  bateria. O agrupamento é recalculado na leitura — corrigir o catálogo
  conserta o histórico.
- **Sem categoria (2.49.0, pedido do dono)**: Financeiro → Compras →
  Organizar → "Sem categoria" (`SemCategoriaScreen`, FinanceiroStack).
  `GET /api/financeiro/sem-categoria` lista gastos com `category` nula e
  produtos das notas que o leitor não reconhece (`Produto.reconhecido`: sem
  catálogo/abreviação/marca, a "categoria" era só a 1ª palavra do nome), com
  a sugestão das regras de hoje (`lib/semCategoria.ts` + teste). `POST`
  classifica: gasto só PREENCHE categoria vazia (a escolhida nunca muda);
  produto regrava categoria/marca/cluster (são derivados do nome). O que
  continua sem saber sai em tabela ("Compartilhar os que faltam") pro dono
  mandar e o mapa ser escrito no classificador/catálogo.
- **Compras feitas (2.56.0, dono: "escaneei o QR e não tenho como conferir
  os produtos")**: Financeiro → Compras → Mercado → "Compras feitas"
  (`ComprasFeitasScreen`): as notas lidas (`GET /api/purchases`, que já
  trazia os itens), loja · data · N produtos · total. A busca procura o
  produto em TODAS as compras (nome da nota, tipo e marca; "integral" acha
  "INTEG" — `itemCombina` em `lib/compras.ts` + `compras.test`) e a loja.
  Tocar abre `CompraScreen` (produto por produto, na ordem do cupom, busca
  dentro dela). Linha = `components/LinhaDoProduto.tsx`: nome como veio,
  "6 × R$ 4,79 · Leite" (uma unidade sem "1 ×"), total à direita.
- **Cupom com QR borrado (2.66.3, Pão de Açúcar do dono)**: papel térmico
  manchado e a câmera não lê. O leitor ganhou "Digitar a chave" (44 números,
  grupos de 4, DV conferido). Os cupons de SP já vêm com o **QR versão 3**
  (`?p=chave|3|1`, sem hash): `urlConsulta` monta essa URL só com a chave
  quando a nota foi emitida com a SEFAZ no ar (posição 35 = 1); em
  contingência (9) só pelo QR. Na web, o campo aceita link ou chave.
- Data de lançamento (voz e "Outro dia" no Novo gasto): `extrairDataPassada`
  em `lib/comandoVoz.ts` olha **pra trás** ("dia 25", "sexta", "25/09" = o
  mais recente) e sai da frase **antes** do valor — o 25 de "dia 25/09" já
  virou o valor. Tarefa e compromisso continuam olhando pra frente.
- Editar gasto: a linha inteira toca (Financeiro) e os itens da categoria no
  Gráfico também; os dois usam `data/editarGasto.ts` (descrição, valor,
  fixo/variável em chips, data — menos no gasto que repete, que é projetado).
- **Gota do "+1"/"−1"** (`components/GotaNaBarra.tsx`, física pura em
  `lib/gotaNaBarra.ts` + `gotaNaBarra.test`): a própria linha da barra
  levanta em cima da aba, afina num fio, solta uma gota que vira o selo
  "+1" verde (`colors.novidade` #4CAF50), fica **~2 s** e **volta pelo mesmo
  caminho** (o selo some e a linha sobe até ele e recolhe — **sem bolinha
  por cima do número**: na volta a gota só existe abaixo de `BASE_DO_SELO`,
  pedido do dono; a linha balança no fim). Quem avisa:
  `data/avisoNaBarra.ts` (`avisarNaBarra(aba, sinal)`), chamado pelo próprio
  `data/api.ts` ao criar (tarefa/compromisso → Tarefas, nota → Notas,
  gasto/entrada/parcelado → Financeiro, treino → Rotina) e por
  `data/novidades.ts` (pedido/mensagem de amigo novo → Home). Tirar pelo
  microfone da Home ("tirar o gasto de 50 do mercado", intenção `remover`
  em `comandoVoz`, busca em `lib/remocao.ts` + `remocao.test`, confirma antes
  de apagar) mostra **"−1" vermelho** (`colors.gasto`). **Tudo no motor
  nativo** (`useNativeDriver`): a física vira um roteiro de amostras
  (`roteiroDaGota`) e a linha é uma fileira de fatias de 1 px, cada uma com
  seu `interpolate`. A 1ª versão desenhava SVG quadro a quadro pelo JS e no
  Android do dono só o selo aparecia — não voltar a isso. O selo usa tempos
  fixos (a mola nativa não "terminava" e ele ficava preso na tela). Espera
  450 ms (a folha do Novo gasto fecha por cima da barra). Em repouso NADA
  fica por cima da linha. A linha entra no máximo ~1,7 px na barra (teste).
  Aprovada numa prévia HTML depois de 4 tentativas (bola cheia, bolha, "goo"
  do v0: rejeitados).
- **VA/VR (2.61.0, pedido do dono)**: vale-alimentação e vale-refeição. É
  entrada mas NÃO conta no Saldo: mora na tabela própria `vales`
  (`beneficio` VA|VR, `tipo` credito|gasto, desc, amount, date, category) —
  nada de gráfico, resumo ou saldo do mês lê ela. `GET /api/vales?mes=`
  devolve `{ saldo: {VA, VR}, itens }` (saldo de sempre até o fim do mês;
  `lib/vale.ts` + `vale.test`); POST/PATCH/DELETE `/api/vales[/id]`; gasto
  ganha categoria pelo classificador. Tela: `components/CartaoDoVale.tsx` no
  Financeiro → Mês, entre Entradas e os gastos: os dois saldos lado a lado,
  "+" laranja (folha `EditarValor`: vale, Gasto/Crédito, descrição, valor,
  data), linhas tocáveis pra editar, lixeira. Sem a tabela no banco, o
  cartão mostra o recado do servidor. Excluir conta apaga `vales`.
- Avatar fica no banco (`settings.avatarData`), sobrevive a reinstalar.
- `api/src/lib/http.ts` — valida antes do banco; erro 22001 vira 400.
- **Erros na tela = frase de gente** (2.41.0, pedido do dono, que viu "Erro
  400 da API: {json}"): `data/api.ts` passa toda recusa por
  `lib/mensagemDeErro.ts` (`mensagemDeErro`, `mensagemDeErro.test`): recado
  do servidor vira frase (maiúscula, ponto), nome de campo em código vira
  nome de gente ("amount é obrigatório" → "O valor é obrigatório"), 5xx e
  HTML não vão pra tela, sem internet tem frase própria. Nunca mais montar
  "Erro N da API". `EditarValor` mostra o erro DENTRO da folha (caixa
  avermelhada perto do botão), não em diálogo; `Banner` ganhou fundo tingido.
- **Senha conferida antes de mandar**: `lib/senha.ts` repete as regras de
  `api/src/lib/password.ts` (`senha.test` na API garante que concordam).
  `ForcaDaSenha` recebe `nome`: senha óbvia ou com o nome do perfil pinta a
  barra de vermelho, "Essa senha não pode ser usada" + a linha do motivo.
  Criar perfil (Login) e trocar senha (`CampoEdicao.nomeDoPerfil`) param
  antes do servidor; criar perfil não apaga mais a senha digitada ao errar.

## Play Store (2.50.0 — preparo, pedido do dono)

**Aviso do Play Protect ao instalar o APK (dono, 10/10: "o play service está
apitando"):** app de fora da loja que lê notificações (o leitor do banco) e
usa localização "o tempo todo" cai na proteção contra fraude do Google. O
`SYSTEM_ALERT_WINDOW` ("aparecer sobre outros apps", vinha do React Native e
o app não usa) foi bloqueado em `android.blockedPermissions` (app.json) — vale
a partir do próximo APK. O aviso só some de vez com o app instalado pela Play
(teste interno já basta) ou instalando pelo PC com `adb install`.

Feito no código: **Excluir conta** (Perfil → Configurações → Conta; `DELETE
/api/conta` com `{confirmar:'EXCLUIR'}` apaga o perfil e TODAS as tabelas
dele — `conta.test` quebra se uma tabela nova ficar de fora), páginas
públicas **`/privacidade`** e **`/excluir-conta`** (Next, `src/app/Pagina.tsx`;
descrevem o que o app faz de verdade — mudou a coleta, muda lá), **aviso
antes de pedir a localização "o tempo todo"** (`pedirPermissao` em
`data/localizacao.ts`; a Play exige o aviso antes do pedido do Android). O
leitor do Nubank já tinha o aviso ao tocar. A `x-api-key` no APK público não
abre dado nenhum sem sessão (`currentProfileId` falha fechado).
**Usuários de teste** (`npm run usuarios-teste`, de `api/`, no PC — a nuvem
não alcança a API): cria Ana/Bruno/Carla Teste com dados falsos e confere
isolamento, amizade, mensagens, carga simultânea e excluir conta; `--
--apagar` remove tudo (são dados de teste no banco de produção).
Falta (dono): conta de desenvolvedor, AAB (`gradlew bundleRelease`), usar a
MESMA chave como chave de assinatura do app (senão o Google login quebra e o
APK instalado não atualiza pela loja), teste fechado, formulários (Segurança
dos dados, localização em 2º plano, recursos financeiros, saúde), arte da
loja. Na hora de abrir: subir `CADASTROS_POR_DIA` (hoje 3) e ver os limites
grátis do Vercel/Neon. Passo a passo em `PC.md`.

## Contador (aba Rotina)

Mede quanto tempo leva ir a um lugar ou fazer algo. Lógica pura em
`lib/contador.ts` (marcas de tempo, não tique: fechar o app não para a
contagem), testada em `contador.test`. O cronômetro rodando fica no aparelho
(`data/cronometroSalvo.ts`, via cofre); a medição salva vai pra tabela
`timings` (`/api/timings`). Formato **00:03:27** (HH:MM:SS, dois dígitos,
escolha do dono — ele viu com milésimos e preferiu sem). Mede em ms: a
medição guarda `millis` (exato) além de `seconds` (arredondado, mín. 1);
medições antigas sem `millis` valem pelos segundos (`duracaoEmMs`). Se uma
tabela ou coluna faltar, a API responde 503 (42P01/42703 em `http.ts`). A entrada do Contador na Rotina aparece
**sempre** (antes se escondia sem aviso e o dono achou que não existia); a
tela do Contador mostra o recado do servidor quando falha.

**Meio e pontos marcados (2.37.0, pedido do dono):** escolhe-se como vai
(A pé, Bicicleta, Moto, Carro, Ônibus, Trem/Metrô — `MEIOS` em
`lib/contador.ts`, mesma lista em `api/src/lib/medicao.ts`). Rodando, "Marcar
ponto" ("Estação") fecha o trecho até ali com o meio dele e o próximo começa
com o meio escolhido (`marcar`, `trechosDe`). Salva `mode` (meio do trecho
mais longo) e `segments` (jsonb `[{ ate, ms, meio }]`, `ate: null` = chegada).
A tela mostra resumo por rota **e meio** e a seção **Por trecho**
(`resumirTrechos`: "Estação → Faculdade · trem"; as pontas saem do nome da
rota, "Casa → Faculdade"). **Tocar numa medição edita** (`PATCH
/api/timings/:id`: nome, tempo — `lerDuracao` aceita 00:25:10, 25:10 ou "25"
minutos —, meio e cada trecho; com trechos, o total é a soma). Sem as
colunas novas no banco, GET/POST caem pro básico (não quebra o Contador).

**Lugares, GPS e rotas de ida e volta (2.38.0, pedido do dono):**
- **Lugares** (Contador → "Seus lugares", `LugaresScreen`): Casa, Trabalho…
  salvos "onde estou agora" pelo GPS, com raio de chegada (100–500 m).
  Tabela `places`, `/api/lugares` (`lib/lugar.ts` valida). No Contador,
  chips **De/Para** montam "Casa → Faculdade".
- **Chegada automática**: se o destino do nome é um lugar salvo, Iniciar liga
  o vigia (`data/localizacao.ts`; web em `localizacao.web.ts`, só com a
  página aberta). Com "Permitir o tempo todo", roda com o app fechado
  (tarefa `pacedive-vigia-de-chegada` registrada em `index.ts`, aviso fixo
  "PaceDive medindo o trajeto"). O GPS só grava eventos com a HORA
  (`lerPosicao` em `lib/lugares.ts`); quem fecha a medição é
  `data/medicaoAutomatica.ts` (`processarGps`, chamado nas Abas ao abrir /
  voltar pra frente) via `aplicarEventos` (`lib/contador.ts`) — o tempo sai
  certo mesmo abrindo o app depois. Pontos já usados na rota que são lugares
  (ex.: Estação) são marcados sozinhos. Leitura com precisão ruim não conta.
  expo-location/expo-task-manager são nativos → **só no próximo APK**
  (carregados só se a peça existir, como o view-shot).
- **Suas rotas**: `macroRotas` junta as medições pelo par de pontas (sem
  ordem) num card com **Ida e Volta** (ida = sai de Casa; sem casa, o
  sentido mais medido). Nome sem pontas ("Corrida") fica em "Outros tempos".
  Tocar no card abre `RotaScreen` (RootStack, `transparentModal`) com o
  **card que vira tela**: o card é medido (`measureInWindow`) e um bloco
  cresce dele até o cabeçalho (560 ms, SAIDA, nativo), histórico entra
  260 ms depois; voltar encolhe até o card.

**Endereço e mapa dos caminhos (2.39.0, pedido do dono):**
- **Busca de endereço** nos Lugares ("fatec mogi das cruzes"): `GET
  /api/lugares/buscar` (`lib/geocodificar.ts` + `geocodificar.test`) — sem
  Google (chave/cartão): Photon (OSM, feito pra digitar) e Nominatim de
  reserva, chamados SÓ pelo servidor. Resultado → mapinha pra conferir →
  salva com `places.address`. "Usar onde estou agora" continua (GPS).
- **Caminho gravado**: com GPS, toda medição grava o trajeto (arquivo
  `trajeto.json`, não o cofre) via `juntarPonto`; ao salvar,
  `trajetoParaSalvar` corta na chegada e simplifica (Douglas–Peucker 8 m,
  `lib/trajeto.ts`). Vai em `timings.path` (jsonb); a lista não traz,
  `GET /api/timings/trajetos?ids=` sim.
- **Mapa** (`components/MapaDeTrajetos.tsx`, contas em `lib/mapa.ts` +
  `mapa.test`): tiles do **OpenStreetMap pelo nosso servidor** (`GET
  /api/mapa/z/x/y`, fora da trava em `auth.ts`, cache longo na CDN; reserva
  Esri) — 2.53.0: a CARTO passou a exigir chave e os tiles vinham com "API
  KEY REQUIRED" (print do dono). Crédito "© OpenStreetMap" obrigatório + SVG redesenhado só quando a vista muda (arrasto move
  a camada inteira; +/− e "mostrar tudo"). **Mapa de calor**: passos grudam
  no nó mais próximo (raio ~5 px, mín. 15 m), cada ligação conta 1 vez por
  viagem → rua mais feita = mais escura/grossa, viagens repetidas = uma linha
  só (pedido do dono). Tocar numa viagem do histórico pinta ela de laranja.
  Início = bolinha vazada, fim = alfinete.
- **Setores (2.40.0, pedido do dono)**: lugar tem setor (`places.category`,
  campo `setor`): Casa → Minha casa, Casa da namorada; Trabalho → Fábrica,
  Escritório; Academia → as academias. Sem setor salvo, `setorDe` deduz do
  nome ("Academia Braz" → Academia), senão "Outros". No Contador, "Saindo
  de / Indo para" abrem `EscolherLugar`: digita "casa" e vêm as casas
  (`filtrarLugares`, sem acento); nome solto ainda vale ("Usar …", sem GPS);
  ⇅ inverte. "Suas rotas" ganha título por par de setores ("CASA ⇄
  ACADEMIA"). Lugares: escolhe o setor (ou "Outro…") e depois qual é; a
  lista sai agrupada. Lógica em `lib/lugares.ts` (`lugares.test`).
- **Contador em passos (2.47.0, pedido do dono)**: a tela abre só com o
  cronômetro + "De onde?"; escolhido, aparece "Pra onde?"; depois "Como você
  vai?" (chips). Escolhidos os três, vira UMA linha ("Casa da namorada →
  Fábrica" / "a pé") com ⇄ e o Iniciar; tocar na linha reabre os passos.
  Campo com sugestões suspensas embaixo (`components/CampoComSugestoes.tsx`:
  lugares salvos por setor + nomes já usados; Enter pega a 1ª). Cada passo
  entra com `Aparecer` (280 ms, nativo). "Suas rotas" = uma linha por rota
  (ida/volta com o tempo); **Por trecho e as medições (com lápis pra editar)
  saíram do Contador e moram na RotaScreen** (`lib/edicaoDeMedicao.ts`).
  "Outros tempos" compacto (tocar edita a mais recente). Embaixo, **Simular
  rota** (`lib/simulacao.ts` + `simulacao.test`): medido → volta → trechos
  juntados (Dijkstra nos trechos/rotas medidos, nos dois sentidos) → pela
  distância entre lugares salvos (×1,35 de ruas, km/h por meio). No site,
  `Screen` não fecha o teclado ao rolar (tirava o foco do campo).
- **Endereço direto no campo (2.51.0, print do dono: "não pega os endereços
  do Google Maps")**: "De onde?/Pra onde?" (e o Simular rota) buscam
  endereço a partir de 3 letras (`CampoComSugestoes` `buscarEndereco`, 400 ms
  parado, até 4, perto do 1º lugar salvo); escolher um **salva como lugar**
  (`useEnderecosNoCampo` no Contador; repetido a ~50 m ou com o mesmo nome
  reaproveita) — a chegada automática e a simulação por distância já valem.
  O servidor expande abreviações ("dr" → doutor, "av" → avenida…,
  `expandirAbreviacoes` em `geocodificar.ts`) e busca as duas formas.
  **Rápido (2.51.2, dono: "demora MUITO")**: 250 ms parado; resposta de
  busca anterior vale se for mais nova que a da tela (antes, digitando
  devagar, toda resposta era descartada); lista anterior fica até chegar a
  nova; buscas lembradas no app (`LEMBRADOS`) e no servidor (cache 24 h,
  vazio não); tocar no campo "acorda" o servidor (`q=` vazio → `[]`). No
  servidor só o Photon (3 s); Nominatim só se o Photon FALHAR (vazio é
  resposta — antes caía nele e somava até 5 s).
- **2.52.2 (dono: "cheguei e não parou"; busca "traz só do Fatec e 4-5 s
  depois o resto")**: o campo junta tudo que as buscas trouxeram (`achados`)
  e mostra só o que combina com o texto de agora (`enderecoCombina` em
  `lib/lugares.ts`: cada palavra ≥3 letras, menos abreviações, começa uma
  palavra do nome/detalhe) — resposta velha nunca aparece pra texto novo, e
  o que já veio e combina aparece na hora. Chegada: `chegou` soma a margem
  de erro do GPS (até 100 m) ao raio; `conferirAgora()` (localizacao.ts) lê
  a posição na hora ao abrir/voltar e a cada 20 s com o app aberto e uma
  chegada vigiada (Samsung segura o GPS de fundo); destino sem endereço
  salvo e falha ao salvar endereço AVISAM em vez de calar.
- **2.53.0 (dono, 04/10: mapa reto, "parou antes", rotas "OUTROS ⇄
  OUTROS")**: chegada exige **duas leituras seguidas dentro** (o tempo é o
  da 1ª; `CHAVE_QUASE` em localizacao.ts) e a folga do GPS caiu pra 50 m;
  `setorDe` deduz o setor pelo tipo do nome (Fatec/Etec/escola → Faculdade,
  Shopping/mercado → Compras, estação/terminal → Estação, hospital → Saúde,
  academias) quando o lugar não tem setor escolhido.
- **2.57.0 (dono, 06/10: "não parou quando cheguei")**: o pedido de
  posição tinha `distanceInterval: 15` — parado no destino o celular não
  mandava a 2ª leitura que a 2.53.0 passou a exigir, e a medição nunca
  fechava. Agora `distanceInterval: 0` / 8 s; `chegouComCerteza` (círculo
  de erro inteiro dentro do raio, precisão ≤ 50 m) fecha com UMA leitura; e
  uma **cerca do Android** (`startGeofencingAsync`, tarefa
  `pacedive-cerca-de-chegada`, raio ≥ 100 m, só com "o tempo todo") é um 2º
  caminho — entrada no 1º minuto da vigia é ignorada (`Vigia.desde`).
  Parar na mão uma medição vigiada explica (`explicarPorQueNaoParou`): sem
  nenhum ponto de GPS → bateria "Sem restrições"; parou a ≤ 800 m fora do
  raio → "acerte o ponto em Seus lugares".
- **App caindo ao iniciar a rota (2.63.0, dono, 09/10: "inicio a rota, ele
  sai do aplicativo e depois não consigo mais abrir")**: defeito do
  `LocationTaskService` do expo-location 57 — `startForeground()` só era
  chamado depois do bind e o serviço pedia `START_REDELIVER_INTENT`; após
  qualquer queda o Android o recriava sem o aviso e derrubava o app de novo
  a CADA abertura. Conserto nativo em `mobile/patches/expo-location+57.0.20.patch`
  (`patch-package` no `postinstall`): `startForeground` na hora em
  `onStartCommand`, `START_NOT_STICKY`, intent nulo tratado. Como só vale no
  APK ≥ 2.63.0 (`APK_COM_CONSERTO`, lido de `ExpoApplication.nativeApplicationVersion`),
  no APK antigo o serviço NÃO é usado: chegada com app fechado pela cerca
  (geofence, sem serviço), caminho gravado com o app aberto
  (`watchPositionAsync`). `comecarVigia` reordenado: cronômetro já salvo →
  permissão de frente + leitura com app aberto → só então o pedido "o tempo
  todo" (que leva aos Ajustes) → cerca → serviço (só APK consertado, só com
  o app na frente, nunca após queda). Toda chamada nativa tem prazo
  (`comPrazo`). Trava contra queda: `gpsLigando` marcado antes de ligar e
  apagado depois; se o app abrir com ele marcado, `recuperarDoGps()`
  (index.ts, antes de tudo) desliga o serviço, marca `gpsSuspenso` e as Abas
  avisam. Atualizar o expo-location = refazer o patch.
- **Destinos (2.54.0, pedido do dono: "colocar destino… clicar e ver quanto
  tempo demora de cada lugar")**: "Suas rotas" (por par de setores) saiu do
  Contador. No lugar, **Destinos** (`destinos()` em `lib/lugares.ts`, teste
  em `lugares.test`): um card, uma linha por lugar de chegada (nome + setor
  quando difere + "N origens"); tocar abre (um por vez, `animarLayout`, sem
  fundo destacado) uma linha por origem: meio mais usado, "de Casa", vezes e
  melhor, média à direita; tocar na origem abre a RotaScreen do par. A
  simulação continua usando as médias.
- **Endereço com número e grafia (2.55.0, dono: "Fatec Moji" e "Rua São
  Francisco 185, Biritiba, Poá" não achavam)**: o filtro do campo
  (`enderecoCombina`) exigia o NÚMERO e toda palavra no resultado — agora
  ignora números, compara pelo som (`som`: moji=mogi, braz=bras) e, com 3+
  palavras, deixa faltar uma (bairro com outro nome). Servidor
  (`geocodificar.ts`, testes no `geocodificar.test`): `separarNumero`,
  `outraGrafia` e, em paralelo, Photon como digitou / por extenso / outra
  grafia / rua+cidade sem o número, e Nominatim quando há número.
  `ordenar`: o endereço com o número exato vem primeiro; senão a rua vira
  "Rua São Francisco, 185" com `aproximado: true` (o OSM quase não tem
  número de casa no Brasil). **Tocar no mapinha marca o ponto exato**
  (`MapaDeTrajetos aoTocar`, `doToque` em `lib/mapa.ts`; a vista fica
  parada, o alfinete anda) em Seus lugares (novo e "mudar onde fica").
  Escolher um aproximado no campo do Contador salva e avisa pra acertar o
  ponto em Seus lugares.
- Título da RotaScreen usa `colors.primary` (igual aos cabeçalhos; o
  `primaryText` ficou "outro tom de laranja" pro dono).

## Feriados (Calendário) e local (Perfil)

Flag "Mostrar feriados" embaixo da grade do calendário; ligar sem local abre
a folha de escolher cidade (`components/EscolherLocal.tsx`). Local e flag
ficam na tabela `locations` (uma linha por perfil; `/api/local`), editável
no Perfil → Ajustes. Sem a tabela, flag e linha do Perfil somem (503).

- Nacionais calculados em `api/src/lib/feriados.ts` (Páscoa + lei; 20/11 só
  desde 2024), testados contra a base pública de 2010 a 2026. Carnaval,
  Cinzas e Corpus Christi são "ponto facultativo" — viram feriado onde a
  cidade decretou. Um feriado por dia, o mais forte vence.
- Estaduais e municipais: `api/src/lib/feriados.json` (~320 KB, só no
  servidor), gerado por `scripts/gerarFeriados.ts` a partir de
  github.com/joaopbini/feriados-brasil (MIT). Vira regra (data fixa ou
  distância da Páscoa), então vale pra qualquer ano; acerta 99,6% das datas
  reais de 2024–2025. Atualizar quando a base publicar um ano novo.
- Grade: o dia do feriado ganha borda pontilhada laranja, **sem fundo**
  (com fundo cinza o dono achou feio); facultativo, pontilhada cinza. O
  sublinhado fica só pros compromissos.
- Agenda agrupada por mês **no mesmo formato da legenda de categorias do
  Gráfico** (o dono mandou print): um card só, uma linha por mês (nome,
  "N compromissos · N feriados", chevron — **sem bolinha**: a mesma cor em
  todo mês não dizia nada); **sem fundo destacado** no mês aberto (o dono
  quer as linhas soltas na caixa — só o chevron muda). Os itens do mês
  formam uma **linha do tempo** (desenho do dono): cada bolinha liga na do
  item de baixo por um traço da cor dela.
  Mostra os meses do **ano atual** (do mês atual a dezembro, mesmo vazios;
  o atual vem aberto). "Ver mais · <ano>" soma o **ano** seguinte inteiro
  (só os meses com algo, com o ano como rótulo), até 3 anos à frente. Um mês
  aberto por vez.
- **Calendário opção B (2.58.0, escolhida pelo dono em 06/10 na prévia
  `previas/calendario.html`, mantendo o desenho de sempre)**: a grade virou
  o MÊS inteiro com ‹ › (antes 2 semanas), com o contorno quadrado de hoje,
  o sublinhado colorido e o feriado pontilhado; embaixo, o **cartão do dia**
  (o tocado ou hoje): "Terça, 6 de outubro · N compromissos", feriado e
  compromissos na ordem da hora, barrinha da cor, relógio + hora · tipo;
  o que já passou fica apagado (barra cinza); tocar edita. A agenda por mês
  não filtra mais pelo dia tocado. Dos pontinhos da prévia, NÃO — o dono quis
  o sublinhado.
- **Legenda (2.59.0, pedido do dono)**: sempre à vista embaixo da grade,
  numa linha: Compromisso (sublinhado), Feriado (pontilhado laranja), Ponto
  facultativo (pontilhado cinza). "Hoje" NÃO entra (pedido do dono).
- Nome do perfil: edita tocando nele (topo do Perfil); o campo "Nome de
  exibição" em Ajustes saiu, a pedido do dono.

## Borda que brilha (Home, 2.64.0)

Pedido do dono: "a borda que brilha, mas só dos lados" (opção B da prévia
`previas/home-exemplos.html`, inspirada na Siri do iOS 18).
`components/BordaQueBrilha.tsx`, por cima da Home, sem pegar toque: em cada
lateral um fio laranja fraco + 3 luzes compridas que sobem e descem; cada
viagem é sorteada em `lib/bordaQueBrilha.ts` (`proximaViagem`,
`bordaQueBrilha.test`) — nunca se repete. Parado: devagar (4–8 s) e fraco;
**ouvindo**: rápido, aceso e mais grosso. Quem avisa é o `BotaoMicrofone`
(`data/ouvindo.ts`: `marcarOuvindo`/`aoMudarOuvindo`). Brilho = `boxShadow`
colorido; tudo no motor nativo (o JS só sorteia a próxima viagem).
**2.65.1 (dono: "horrível, não está igual à Siri, dá pra ver as barras
passando")**: as barrinhas com `boxShadow` saíram. Agora as luzes são
IMAGENS (`assets/brilho/luz.png`: fio fino e forte colado na borda + halo
leve pra dentro, apagando nas pontas; `borda.png` = o brilho de base, a
altura toda), 4 por lado, sobrepostas — viram um brilho só que sobe e desce.
Ouvindo, engordam pra dentro (`scaleX` 1,7 com `translateX` compensando, pra
não sair da borda). Não voltar a desenhar barra.
**2.65.2 (dono, 14/10)**: a borda SÓ aparece enquanto o microfone ouve
(a camada inteira tem `opacity` = força de ouvir); parada, não se vê nada.
**2.66.2 (dono: "se eu falasse ela ficasse mais brilhante, que nem a
Siri")**: o `BotaoMicrofone` liga `volumeChangeEventOptions` (80 ms) e manda
o volume (`volumeDaFala`: -2…10 do Android → 0…1) por `marcarVolume`; a borda
acende (camada = ouvindo × 0,5→1 pelo volume) e as luzes engordam (+0,9 de
largura) conforme a voz — sobe em 90 ms, desce em 220 ms. 
**Home "O" (2.65.0, dono: "a página inicial está igual ainda")** — aplicada a
tela das prévias `home-o2`/`home-exemplos` (`screens/HojeScreen.tsx`): data
em laranja ("terça · 13 out", `overline`), "boa tarde, gat" e "o que temos
hoje?" em minúsculo, foto; no meio o `BotaoMicrofone grande` (92, laranja)
num anel cinza que acende laranja enquanto ouve; embaixo dele, num lugar de
altura fixa, o que ele ouviu → o que entendeu (`descrever`) com Cancelar |
Criar (confirma antes, como o ComandoRapido; a execução é o `useComando`
exportado de `ComandoRapido.tsx`) → "✓ …" por 3,2 s. Quatro anéis só com
número (`components/AneisDaHome.tsx`, contas em `lib/aneisDaHome.ts` +
teste): Tarefas (feitas/com prazo hoje), Treino (semana ÷ meta do hábito
Academia), Agenda (compromissos de hoje que já passaram) e Financeiro (gasto
÷ entradas do mês, vermelho; escondido = "—"); laranja andando, verde cheio,
"—" sem dado; tocar abre a aba. Hábitos não entrou: não existe registro de
hábito feito (item 1 do "O que falta"). `components/FaixaDaSemana.tsx`: 7
dias sem título, hoje contorno laranja, feriado pontilhado, tocado escuro,
pontinho da cor do 1º compromisso; uma linha com o próximo do dia, "+" (abre
o Calendário com "Novo compromisso" aberto: `Calendario: { novo }`) e "›".
Saiu da Home: campo de texto do comando, exemplos, listas de tarefas,
agenda e academia.

## Rotina do dia e "Todo dia" (2.66.0, pedido do dono, 14/10)

"Tudo que for marcado como recorrência todo dia deve aparecer", com
checkbox, separado em manhã e tarde (ex.: creatina de manhã e à noite).
- Repetição nova **`diaria`** ("Todo dia") nos compromissos: `EventRepeat`,
  `EVENT_REPEATS` (app e `api/src/lib/http.ts`), `recorrencia.ts` (passo 1
  dia, teste) e o relógio (`Logica.kt` `ocorreEm`). "Todo dia" fica FORA da
  grade/lista do Calendário, da faixa e do anel Agenda da Home e do widget da
  Agenda (seriam 365 linhas); aparece no **cartão do dia** com um
  quadradinho de feito (verde) à direita.
- Tabela **`marcados`** (profile_id, event_id, date; chave = os três);
  `GET /api/marcados?de&ate`, `POST /api/marcados {eventId,date,feito}` (só
  compromisso do próprio perfil); excluir conta apaga. SQL (conferido):
  `CREATE TABLE IF NOT EXISTS marcados (profile_id integer NOT NULL, event_id
  integer NOT NULL, date date NOT NULL, created_at timestamp NOT NULL DEFAULT
  now(), CONSTRAINT marcados_profile_id_event_id_date_pk PRIMARY KEY
  (profile_id, event_id, date));`
- **Widget "Rotina de hoje"** (4×2, `widget/WidgetRotina.tsx`, mesmo vidro
  claro; widget NOVO = só no próximo APK; o da Agenda continua): título +
  "N de M" (laranja; verde quando tudo feito), colunas MANHÃ | TARDE (antes
  do meio-dia ou sem hora = manhã), até 3 por coluna e "+N". Tocar no item
  (`clickAction: 'MARCAR'`) marca SEM abrir o app: grava em
  `widget-rotina.json` (itens, marcados por dia, fila `pendentes`), redesenha
  e tenta mandar (`enviarPendentes`, lê a sessão do cofre se o app está
  fechado). Regras puras em `lib/rotinaDoDia.ts` (`rotinaDoDia.test`).
  `sincronizarRotina` (ao abrir a Agenda/Home) manda a fila e traz o que foi
  marcado em outro lugar; `marcarNoWidget` reflete na hora o que o app marca.
- **Um "Novo" só na Agenda (2.66.1, dono: "muito poluída, junte tarefa e
  compromisso numa coisa só")**: `CalendarioScreen aoNovo` troca o "Novo
  compromisso" por "Novo"; tocar abre no lugar três botões iguais
  Compromisso | Tarefa | Nota (`animarLayout`). Tarefa/Nota trocam o
  Segmentado e abrem o formulário (`pedidoNovo` em TarefasScreen/NotasScreen,
  que escondem o próprio "Nova tarefa"/"Nova nota" quando embutidas).

**Fundo dos widgets (2.66.6, dono: "branco e menos transparente, pode ser
configurável")**: Perfil → Personalização → "Fundo dos widgets" (só no APK
com widget): Vidro 30% · Claro 60% · **Branco 85% (padrão)** · Sólido 100%
(`lib/fundoDoWidget.ts` + teste). Fica no aparelho (`widget-fundo.json`);
trocar redesenha os 3 widgets na hora (`vidro(opacidade)` em WidgetAgenda).

## Ocultar valores (Financeiro)

Olho **laranja** no canto direito do cabeçalho de toda tela do Financeiro,
ao lado da foto (`components/OlhoDosValores.tsx`, `headerRight` do
FinanceiroStack) — sempre à vista. Ao esconder, pisca e um risco se desenha
por cima; ao mostrar, o risco recolhe e pisca (Animated, thread nativo). Fechado, **todo valor em
dinheiro do app** vira "R$ **,**" (simétrico; asterisco: a fonte Sora não tem "•" e desenhava quadrados; formato fixo, sem ponto de milhar — escolha do dono — pra não entregar a ordem de grandeza): `money()` (lib/date) e `curto()`
(lib/escala, eixos e barras dos gráficos) leem a chave de `lib/privacidade.ts`.
Os gráficos continuam desenhados, sem número (nem tocando). A chave fica no
aparelho (cofre) e mora no TemaProvider, que faz o app redesenhar ao trocar.
Oculto, o saldo perde sinal e cor, e some a proporção "Nx o que entra".
Valor novo formatado fora de `money`/`curto` escaparia — sempre usar os dois.

## Perfil

Topo (`components/PersonalizarPerfil.tsx`): foto dentro de um **anel da
semana** (treinos da semana ÷ meta = dias do hábito "Academia"), nome com
lápis, local, e três números (treinos, semanas seguidas, tarefas feitas).
Depois **Conquistas** (prateleira que rola: a maior feita de cada trilha, em
laranja, e a próxima, neutra com barra de quanto falta), um menu **Mais** e
**Sair**. Os ajustes moram em **subtelas** (pedido do dono: tudo separado),
registradas no RootStack: `Personalizacao` (tema, salário, local),
`Configuracoes` (digital, senha) e `Sobre` (versão, buscar atualização,
créditos das animações). Linhas em `components/LinhaDeAjuste.tsx` (ícone
neutro). Lápis do nome: `MaterialCommunityIcons` "pencil" (o do Ionicons é
fino e o dono achou feio). Contas puras em `lib/perfil.ts` (`perfil.test`):
semana começa no domingo; a sequência só quebra com uma semana inteira sem
treino. **Conquistas sem pular (2.52.3)**: dependem de 4 buscas (treinos, hábitos, tarefas, medições) e apareciam depois, empurrando o menu; agora o lugar existe desde o começo (4 cartões vazios do mesmo tamanho, `carregando`) e os últimos números ficam em memória (`ultimosNumeros`) — a 2ª abertura já mostra na hora. **Conquistas com água (2.59.0, escolhida pelo dono em 06/10 na prévia
`previas/conquistas-agua.html`, versão "bolhas + ícone + aro com folga"):**
só aparece a PRÓXIMA de cada trilha (as feitas saem; trilha toda feita
mostra a última, cheia), com "8 de 10 · faltam 2" (semanas: "4 de 13
semanas"). `components/MedalhaDeAgua.tsx`: aro laranja, folga branca e um
círculo que enche de água até o progresso (1,4 s, SAIDA), duas ondas
deslizando (SVG fixo + translateX), bolhas subindo e o ícone da trilha cinza
fora da água e branco dentro (janela que sobe com o nível + ícone
contra-transladado) — tudo nativo. **Física da água (2.60.0, pedido do dono: "só com o movimento da aba de
perfil", reação mínima; protótipo de partículas aprovado em
`previas/agua-recipiente.html`)**: a água reage à GAVETA — abrir (460 ms)
empurra pro lado, fechar (320 ms) empurra de novo
(**2.61.0**: gaveta mais lenta, abrir 820 ms / fechar 640 ms, véu 520/480,
amplitude 13%/10% — dono: "pra ver a água sofrendo o empuxo"); sem dedo, sem sensor.
`lib/aguaFisica.ts` (`roteiroDaAgua`, `aguaFisica.test`): tanque raso em
colunas (águas rasas lineares, inércia = −aceleração da gaveta pela curva
SAIDA, viscosidade, volume constante), simulado UMA vez por movimento e
normalizado (amplitude 11% abrir / 8% fechar). A água da medalha é uma
fileira de 36 FATIAS (frente laranja + trás clara OPACA — transparente fazia
listras), cada uma com `interpolate` do roteiro + a ondinha de sempre
(9 fases), no motor nativo (técnica da gota). A `Gaveta` dá o contexto
(`GavetaContexto`: `abertaEm`, `distancia`, `aoFechar`); medalha que monta
no meio da abertura pega só o resto. Recusados antes: fogo procedural, fogo
de desenho, emoji Noto animado ("horrorosa"), fogo pintado. Referência: Nike Run Club (competir consigo mesmo). Tudo sai de dados
que já existem — sem tabela nova.

## App do relógio (Galaxy Watch) — `watch/`

App nativo Wear OS (Kotlin + Compose for Wear OS 1.4), pacote
`com.gat.pacedive`, fala **direto com a API** (sem app ponte). Não é OTA:
cada mudança = APK novo instalado no relógio (instruções em
`watch/LEIA-ME.md`). O GitHub Actions compila (`relogio` em conferir.yml) e
publica o APK de teste em Artifacts — a nuvem do Claude não tem Android SDK
(dl.google.com bloqueado) e só compila/testa a lógica pura (`watch/verificar`,
`./gradlew test`).

- **Login único**: sem senha no relógio. Celular (Perfil → Configurações →
  Conectar relógio — a linha aparece SEMPRE; falha vira aviso, não some) pede `POST /api/relogio/codigo` (6 dígitos, 5 min, uso
  único, hash); relógio troca em `POST /api/relogio/parear` (rota de entrada,
  trava por endereço) por um token `rel_…` guardado criptografado. Tabelas
  `watch_codes` e `watch_sessions`. A sessão do relógio é **restrita** à
  lista de `api/src/lib/relogio.ts` (`relogio.test`); rota nova nasce
  proibida (403). Trocar senha e "desconectar" no celular derrubam o relógio.
- Telas: carrossel de ícones grandes (Rotina · Treino · **Home** · Financeiro
  · Notas; vizinho aparece pequeno na borda, dois pra lá some — `aparencia()`
  em `logica/Logica.kt`), moldura passa página e rola listas. Treino: iniciar
  → exercício (GIF, "Série feita") → descanso 1:00 (vibra, tela acesa) →
  finalizar (`POST /api/workout/logs`, conta o dia). Financeiro começa com
  valores escondidos. Regras copiadas do celular (sugestão de treino,
  repetição de evento, máscara): mudou lá, muda em `logica/`.
- Acessibilidade primeiro: alvos ≥ 48dp (ícones 96dp, teclas 52dp), texto em
  sp, fundo preto, nomes pro TalkBack, vibração nas ações.

## Amigos (Perfil → Amigos)

Foco em **academia**; dinheiro nunca é compartilhado. Telas `Amigos` (código,
pedidos, lista, treinos dos amigos, chaves do que você mostra), `Amigo` (o que
ele mostra, "Copiar" uma divisão do treino dele pro fim da sua — sem carga,
nada apagado — e "Conversar") e `Conversa` (1:1, pergunta a cada 4 s com a
tela aberta; sem notificação ainda). Balões neutros; laranja só no enviar.

- Tabelas `friend_codes` (código de 6, sem 0/O/1/I/L), `friendships`
  (pendente/aceita; pedido cruzado vira amizade), `friend_shares` (três
  chaves, **tudo desligado por padrão**, vale pra todos os amigos) e
  `friend_messages` (≤ 1000). Sem tabela, as rotas dão 503.
- Toda leitura entre perfis passa por `exigirAmizade` (`lib/amigosDb.ts`) —
  só amizade **aceita**; o resto é 403. Cada bloco do perfil só é
  consultado se o dono dele ligou aquilo. O relógio não entra (fora da
  allowlist). Código errado conta na trava `amigo:<perfil>`.
- **Novidades** (`data/novidades.ts`, `GET /api/amigos/novidades`): pedido
  esperando você ou mensagem não aberta acende uma **bolinha laranja na
  foto** do cabeçalho (toda tela) e um selo "+N" na linha Amigos do Perfil e
  no amigo com mensagem. Pergunta de minuto em minuto com o app aberto e ao
  voltar pra frente. "Lida" fica no aparelho (cofre `mensagensVistas`, id da
  última vista por amigo) — sem tabela. Notificação de verdade = item 2.
- Regras puras em `api/src/lib/amigos.ts` (`amigos.test`); as medalhas do
  amigo saem do mesmo `conquistas()` do seu Perfil, a partir dos totais.

## Leitor do Nubank (notificações)

Compra e Pix do Nubank viram lançamento **na hora**, sem digitar. O APK tem
um leitor de notificações (`mobile/modules/leitor-banco`, módulo Expo local
em Kotlin: `LeitorDeNotificacoes` = NotificationListenerService, `Fila` =
fila no aparelho + envio). Ele lê **só** o pacote `com.nu.production` e manda
título e texto crus pra `POST /api/banco/notificacoes`, **direto, mesmo com o
app fechado** (endereço, chave e token chegam por `configurar`, chamado em
`data/session.ts`). Sem internet ou deslogado, fica na fila e vai depois.

- Quem **entende** o texto é o servidor (`api/src/lib/notificacaoBanco.ts`,
  `notificacaoBanco.test`): regra nova = só deploy, sem APK. Formatos
  confirmados em print: "Compra no crédito aprovada" / "Compra de R$ X
  APROVADA em LOJA para o cartão com final NNNN." e "Cartão verificado"
  (ignorada). Débito e Pix são **palpites cautelosos** — confirmar com print.
- Tabela `bank_notifications` (status `lancada` | `ignorada` | `nao_lida` |
  `descartada`; `key` = hash do perfil + identidade da notificação, pra não
  lançar duas vezes). Gasto entra como variável, categoria pelo classificador.
- O que não souber ler aparece no topo do Financeiro
  (`components/NaoLidasDoBanco.tsx`, pedido do dono) com o texto inteiro, pra
  ele mandar print e a regra ser escrita. Propaganda (ex.: "NuCel") cai aí.
- Com o app aberto, o leitor avisa (`aoEnviar`) e a barra mostra o "+1".
- Ligar: Perfil → Configurações → Nubank (a linha aparece SEMPRE; no APK
  antigo diz que precisa do APK novo; no iPhone, que não dá). Android 13+
  com APK de fora da loja: "Permitir configurações restritas" antes.
- **Lançamento automático (2.52.1, dono: "não é pra ter tela Nubank, outras
  pessoas vão ter outros bancos")**: nada na tela fala de um banco só.
  Configurações → Financeiro → "Lançamento automático" (Ligado/Desligado)
  abre `LancamentoAutomaticoScreen`: "Acesso a notificações", "Bancos"
  (`lib/bancos.ts`: pacote → nome; hoje só Nubank), "Esperando envio" N
  (fila no celular; toque reenvia) e "Últimas que chegaram" (`GET
  /api/banco/notificacoes?todas=1`, 20 últimas, "Nubank · hoje 08:41" +
  Lançada verde / Ignorada / Não entendi vermelho). Banco novo = `BANCOS`
  no Kotlin (APK) + `BANCOS_LIDOS` + regra em `notificacaoBanco.ts`.
- O Kotlin só compila no GitHub (job `leitor-banco` em conferir.yml).
- SQL da tabela (conferido; o dono cola no Neon):
  `CREATE TABLE IF NOT EXISTS bank_notifications (id serial PRIMARY KEY,
  profile_id integer NOT NULL, key varchar(64) NOT NULL CONSTRAINT
  bank_notifications_key_unique UNIQUE, app varchar(64) NOT NULL, title
  varchar(200) NOT NULL, text varchar(1000) NOT NULL, posted_at timestamp NOT
  NULL, status varchar(12) NOT NULL, expense_id integer, income_id integer,
  created_at timestamp NOT NULL DEFAULT now());`

## Animações novas (2.36.0 — aprovadas numa prévia HTML)

Prévia: https://claude.ai/artifact/T2fY1cmFAETYbJmZZ5vJxY. Curvas em
`lib/movimento.ts` (MOLA, MOLA_SUAVE, SAIDA, ENTRA_E_SAI — os números do
protótipo CSS). Tudo em `Animated` com `useNativeDriver` (lição da gota);
nada de SVG redesenhado pelo JS. **"Reduzir/remover animações" do Android é
IGNORADO** (2.45.2): o celular do dono tem isso ligado e ele quer as
animações — respeitar apagava o saldo rolando e o gráfico subindo e parecia
que tinham sido tiradas. `useReduzirMovimento` devolve sempre false.

- **Avisos** (`components/Avisos.tsx`, `avisar(texto)`, montado no App):
  escuro embaixo, check verde, empilham (máx. 3), somem em 3,2 s. Só onde a
  gota do +1 não aparece (senha trocada, relógio conectado, resumo baixado,
  avaliação enviada).
- **Tarefas**: `Segmentado` (fundo desliza, lista entra pelo lado) e
  `LinhaDeslizavel` (arrastar pra excluir, usa o mesmo `remove` com
  desfazer). Forma decidida em 5 rodadas com o dono: linha e vermelho
  **encostados, os dois redondos**; o vermelho só existe no espaço que abre
  (+14 px por baixo da ponta redonda), com a **ponta de trás reta** — senão
  vazava fio vermelho / aparecia o começo do botão. O gesto é pego na fase
  de CAPTURA e uma camada engole o clique do fim do arrasto (sem isso,
  arrastar abria a edição).
- **Financeiro**: saldo `Odometro` (dígitos rolando; pisca verde/vermelho
  1,3 s; oculto não rola); `GraficoSeisMeses` substituiu o GraficoEvolucao
  no card "Evolução" (Gastos vermelho / Entradas verde, barras crescendo,
  maior mês forte com o valor; total contando). **Baixar resumo**
  (`BaixarResumo`): PDF/HTML, anel de duas metades girando (sem SVG) que
  segue as etapas reais; o servidor devolve um link assinado de 10 min
  (`POST /api/financeiro/exportar` → `GET /api/exportar/<token>`, liberada
  na porta em `auth.ts`; `lib/resumoArquivo.ts` + `resumoArquivo.test`,
  PDF com `pdf-lib`), aberto no navegador. Nome **"financ set 26.pdf"**.
- **Perfil = gaveta** (`components/Gaveta.tsx`): a rota `Perfil` é
  `transparentModal`; entra pela direita (lado da foto), 88%, véu, blocos em
  cascata (inclusive os que chegam depois de carregar); fechar anima antes
  de sair (`beforeRemove`). Linhas do menu **só com título** (sem legenda — a gaveta
  ficava apertada, pedido do dono); título "Perfil" em `colors.primary`.
  **2.45.0**: 88% da tela; ícones do menu MaterialCommunityIcons SEM a
  caixinha cinza (`LinhaDeAjuste` `mci` + `iconeSolto`; os do Ionicons
  pareciam esticados); conquistas = **1 cartão por trilha numa grade 2×2
  parada** (medalha, título da maior conquista, próximo passo, barra — tudo
  na mesma altura; a prateleira que rolava de lado e a grade de 3 com barras
  desalinhadas foram recusadas). Medalha pintada = barra CHEIA (barra pela metade com
  medalha pintada é contraditório); a barra ocupa 70% do cartão (100% ficou
  feio).
- **Troca de tema sem o APK novo (2.45.0)**: a onda que pintava a tela
  inteira foi recusada. Sem a peça que fotografa a tela, `misturarAte`
  (TemaProvider) leva a PALETA inteira do tema velho pro novo em 600 ms
  (hex a hex, redesenho a cada ~45 ms): textos e elementos parados, só a
  cor muda. Com o APK novo, volta a revelação em círculo aprovada.
- **Avaliar o app** (Perfil → Avaliar, `AvaliarScreen`): estrelas
  **laranja** (âmbar recusado), tabela `app_ratings`, `/api/avaliacao`.
- **Força da senha** (`ForcaDaSenha`, criar perfil e trocar senha via
  `CampoEdicao.forca`): vermelho → laranja → verde-claro (`verdeClaro`,
  só na barra) → verde, sem amarelo. O olho do `Input` ganha um risco
  diagonal ao mostrar a senha.
- **Tema**: botão sol/lua (`SolLua`) em Personalização. **Revelação de
  verdade — APROVADA ("perfeito!!!")**: textos parados, só a cor muda por
  onde o círculo passa (720 ms); o sol/lua nunca some (cópia do botão por
  cima). Usa `react-native-view-shot` 5.1.0 (nativo → **só no próximo
  APK**): foto da raiz (`registrarRaizDoApp` no App), troca por baixo, foto
  nova dentro de um círculo escalado com a imagem contra-escalada. O módulo
  só é carregado se a peça nativa existir (importar sem ela derruba o app);
  APK antigo fica com a mistura de cores (`misturarAte`). **Site (2.45.3)**:
  mesmo círculo pelo navegador (View Transitions, `theme/revelarNaWeb.web.ts`).
- **Troca de aba**: a TELA troca na hora (`animation: 'none'`, 2.45.3 — o
  `shift` com opacidade fazia as sombras dos cartões virarem blocos cinza
  no Android, o "tilt" que o dono reclamou; não voltar). **O tracinho laranja DESLIZA de uma aba pra outra** (era o
  que o dono queria: "a linha de selecionar passar para outro elemento"):
  `components/IndicadorDaAba.tsx` — cada aba tem um `LugarDoTracinho`
  invisível que mede onde fica; `BarraComTracinho` (em volta da barra)
  desenha UM tracinho e o leva até a aba ativa (380 ms, SAIDA, estica 2,2×
  no meio), motor nativo. Sem o
  círculo cinza do Android ao tocar (`tabBarButton` = `PlatformPressable`
  com ripple transparente; `@react-navigation/elements` virou dependência
  direta).
- **Gráfico do Financeiro**: o destaque (barra forte + valor) é o **mês que
  você está vendo** (padrão: o atual), não mais o maior; muda de barra em
  320 ms; embaixo do nome desse mês, uma barrinha na cor do gráfico (4 px,
  um pouco abaixo do texto — o sublinhado do texto saiu, 2.45.4). **Saldo**: o `Odometro` é o ORIGINAL APROVADO — não mexer (2.42 trocou
  por duas camadas cruzando cor e o dono perdeu a animação: "antes
  funcionava"). Spec do dono: cada dígito é uma coluna 0–9 que rola até o
  valor (950 ms, MOLA_SUAVE, 60 ms por dígito da esquerda pra direita);
  subiu = verde, caiu = vermelho por ~1,3 s, depois a cor normal. Único
  acréscimo: cada coluna nasce no 0 e o Odometro é remontado (`key`) toda
  vez que a aba Financeiro aparece — o saldo chega rolando sempre.
- `ForcaDaSenha` tem `espaco`: distância do campo = distância até o que vem
  embaixo (pedido do dono). Erro de rede ("fetch failed: java.net.
  UnknownHost…") vira "Sem conexão…" (`ehFalhaDeRede` olha o texto, não o
  tipo; `textoDoErro` no useResource) e GET que falha por rede tenta de novo
  1 vez após 800 ms (POST não, pra não lançar em dobro).
- **Fora**: cartão que vira tela (shared element; Reanimated não instalado).
- **"Elemento cinza" do Android (2.50.1, regra)**: cartão com sombra
  (`elevation`) que fica translúcido mostra a sombra por dentro = bloco
  cinza. Por isso: animação de layout só por `animarLayout()`
  (`lib/movimento.ts`: entra/sai pela altura, sem opacidade —
  `sombraCinza.test` barra `LayoutAnimation` solto) e todo `Animated.View`
  que anima `opacity` com cartões dentro leva `{...SEM_SOMBRA_CINZA}`. Quem
  tem sombra e some sozinho (o aviso) fica sem `elevation`.
  **2.60.1 (dono, 07/10: "faixa cinza no canto dos quadrados", Perfil e
  Tarefas)**: a `elevation` do Android desenhava um contorno cinza no canto
  arredondado. Cartão, Segmentado, botões do mapa e o bloco da RotaScreen
  usam `boxShadow` (`theme/sombra.ts`: `SOMBRA_CARTAO`, `SOMBRA_BAIXA`;
  arquitetura nova do RN) — sombra macia só por fora. Não voltar a pôr
  `elevation` em cartão (só onde ela serve pra empilhar: aviso, gota,
  gaveta, transição de tema).

## Sem internet (2.44.0, pedido do dono: "abri sem internet e nada rodou")

Toda leitura (GET) que dá certo é **guardada no aparelho**
(`data/guardado.ts`: arquivo na pasta privada do app; web: localStorage),
com a chave = resumo da sessão + endereço (outro perfil não vê). Sem
internet, `request` (data/api.ts) devolve a última cópia e avisa
"Sem internet · mostrando o que estava salvo (há N min)" (`avisar(texto,
'offline')`, ícone de nuvem neutra). **Sair apaga as cópias.** "Buscar
atualização" traduz o erro do expo-updates ("…has been rejected / Failed to
check for update") pra frase de gente.

## Buscar atualização (Perfil)

**Atualização automática (2.42.3):** o `ON_LOAD` baixa a versão nova mas só
a usa quando o app abre DO ZERO — e o Android quase nunca fecha o app, então
o dono ficava versões atrás ("não vejo a animação"). `data/atualizacaoAutomatica.ts`
(ligado no App): ao abrir e ao voltar pro app (máx. a cada 10 min) procura e
baixa; baixou, recarrega quando o app vai pro FUNDO — na volta já é a nova.
Nunca recarrega na frente do dono. Web: nada (recarregar a página basta).

O manifesto OTA leva `extra.pacedive = { versao, bytes: {hash: tamanho} }`
(`api/src/app/api/updates/manifest`). O app soma só os arquivos que ainda não
tem (`lib/atualizacao.ts`) e mede a internet baixando 256 KB do próprio
bundle com `Range` (`data/velocidade.ts`) pra estimar a espera. Se a versão
rodando é a do APK (sem hashes comparáveis), mostra "até X".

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
- Deploy é só pelo push na `main`: `vercel --prod` local falha, porque o Root
  Directory do projeto é `api/`.
- **Mudou schema** (decisão do dono, por segurança): o Claude escreve o SQL
  só de criação (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`),
  confere contra o `schema.ts` num Postgres local (depois dele, `drizzle-kit
  push` tem que dizer "No changes detected") e manda pro dono colar no
  **SQL Editor do Neon** — funciona pelo celular. `npm run db:push` no PC
  continua valendo. **Nunca automatizar o push** (build, CI): testado, o
  `drizzle-kit push` sem terminal apaga coluna com dado sem perguntar, e sai
  com sucesso. Mudança que apaga/renomeia/troca tipo: explicar e pedir antes.
- **APK pelo GitHub (2.66.6, dono: "não quero mais rodar nada no PC")**:
  `.github/workflows/apk.yml`, só na main e só por "Run workflow" (Actions →
  APK, dá pelo celular). Compila, assina, cria o release e grava a rota
  `/api/app/version` na main. A chave fica nos **segredos do GitHub**
  (criptografada, não dá pra ler de volta; aberta só na máquina temporária
  do build, apagada no fim) e o build confere o SHA-1 (8F:0E:9B:89…2B:CE)
  antes de compilar. Os segredos são postos UMA vez por `npm run segredos`
  (de `api/`, no PC: chave + as 3 `EXPO_PUBLIC_*` do `mobile/.env`). Senha
  da chave: `ANDROID_KEYSTORE_PASSWORD` se existir, senão a de sempre
  (`plugins/withReleaseSigning.js`). Subir `versionCode` antes de cada APK.
  **Funcionou** (23/10): o 1º, 2.66.6 / versionCode 17, levou ~27 min.
- **OTA pelo GitHub (2.66.9)**: `.github/workflows/ota.yml` (Actions → OTA →
  Run workflow) roda `npm run web` + `npm run ota` com os MESMOS segredos e
  grava `api/public` + `versao.ts` na main. Use quando a sessão não tiver as
  3 `EXPO_PUBLIC_*` (o script local se recusa sem elas).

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
  banco (`DATABASE_URL` não vai pro ambiente da nuvem) — schema novo vai
  como SQL pro dono (veja "Publicar").
- Commits terminam com a linha `Co-Authored-By` que o Claude Code indicar na
  sessão (ela acompanha o modelo em uso).

## Testes

De dentro de `api/`, antes de todo commit:

- `npm test` — todos os testes sem banco (API e app), com resumo no fim.
- `npm run typecheck` — tipos da API e do app.
- `npm run lint` — ESLint da API (ignora `public/`, que é gerado).

O GitHub roda os três a cada push (`.github/workflows/conferir.yml`); X
vermelho no commit = algo quebrou. Com banco (só local, `DATABASE_URL`):
`npx tsx src/lib/__tests__/seguranca.test.ts` e `idor.test.ts` (API local de
pé). Diagnósticos só-leitura do banco em `api/scripts/diagnostico*.ts`.

## O que falta

0. **Pendente do dono**: colar no Neon o SQL de `bank_notifications`
   (no fim de "Leitor do Nubank") e o de `app_ratings`:
   `CREATE TABLE IF NOT EXISTS app_ratings (profile_id integer PRIMARY KEY,
   stars integer NOT NULL, comment varchar(500), updated_at timestamp NOT
   NULL DEFAULT now());` e as colunas do Contador:
   `ALTER TABLE timings ADD COLUMN IF NOT EXISTS mode varchar(12);
   ALTER TABLE timings ADD COLUMN IF NOT EXISTS segments jsonb;` e a dos lugares:
   `CREATE TABLE IF NOT EXISTS places (id serial PRIMARY KEY, profile_id
   integer NOT NULL, name varchar(40) NOT NULL, lat double precision NOT
   NULL, lng double precision NOT NULL, radius integer NOT NULL DEFAULT 150,
   created_at timestamp NOT NULL DEFAULT now());` e mais:
   `CREATE TABLE IF NOT EXISTS vales (id serial PRIMARY KEY, profile_id
   integer NOT NULL, beneficio varchar(2) NOT NULL, tipo varchar(8) NOT NULL,
   "desc" varchar(80) NOT NULL, amount numeric(10,2) NOT NULL, date date NOT
   NULL DEFAULT now(), category varchar(24), created_at timestamp NOT NULL
   DEFAULT now());` (VA/VR, 2.61.0; conferido com drizzle-kit) e
   e a da rotina (2.66.0): `CREATE TABLE IF NOT EXISTS marcados (profile_id
   integer NOT NULL, event_id integer NOT NULL, date date NOT NULL, created_at
   timestamp NOT NULL DEFAULT now(), CONSTRAINT
   marcados_profile_id_event_id_date_pk PRIMARY KEY (profile_id, event_id,
   date));` e
   `ALTER TABLE places ADD COLUMN IF NOT EXISTS address varchar(200);
   ALTER TABLE places ADD COLUMN IF NOT EXISTS category varchar(24);
   ALTER TABLE timings ADD COLUMN IF NOT EXISTS path jsonb;`
   **Próximo APK** (`npm run apk`, no PC) — leva o **leitor do Nubank**, a
   **revelação do tema** (view-shot), o **GPS do Contador** (expo-location,
   expo-task-manager; escolher "Permitir o tempo todo")
   (versionCode 16, com os widgets **Agenda** e **Rotina de hoje**), o fundo #F9F9FB da abertura, o
   `userInterfaceStyle: light` e a permissão `POST_NOTIFICATIONS` (sem ela o
   Samsung deixa "Permitir notificações" cinza e o aviso "PaceDive medindo o
   trajeto" não aparece; o app pede ao ligar o GPS em segundo plano). Não
   confundir com "Acesso a notificações" (o leitor do Nubank).
1. **Registro de hábito concluído** — tabela `habit_logs (habit_id, date)`.
2. **Notificações locais** (`expo-notifications`).
3. **Offline — escrever sem internet**: LER já funciona (2.44.0, abaixo);
   criar/editar sem internet ainda falha com "Sem conexão" (falta uma fila).
4. **Gastos fixos do dono** — faltam os valores (Claude Code, Wellhub Basic+,
   Spotify estudante, academia da namorada). Não inventar.
5. **Parser do extrato Nubank em PDF** — classificador pronto; parser espera
   um PDF real. (As notificações já lançam na hora — veja "Leitor do Nubank".)
6. Versão web: offline (service worker) e notificações ainda não existem.
7. **App do relógio — próximas fases**: batimento cardíaco (Health
   Services), atalho na tela do relógio (tile), gravar a sessão no Samsung
   Health via Health Connect.
8. **Hub de amigos — próximas fases**: investimento compartilhável só como
   resumo em % por ativo ("Itaú: +10%"), nunca R$ (falta o dado de
   rendimento); aviso de mensagem nova (com as notificações, item 2).
9. **Atividades de outros apps → tarefas** (pedido do dono, 08/10; prévia
   `previas/proximos-passos.html`, parte 1, esperando aprovação): o leitor
   de notificações passa a ler apps de agenda/estudo/trabalho escolhidos,
   filtrando pelo e-mail da conta. **Na tela, NUNCA o nome de um app** (o
   dono: "não escreva especificamente a palavra teams") — a função é
   "Apps de agenda" dentro de Lançamento automático; o nome do app só como
   dado. Aviso "Atividades novas" na Agenda → folha "Adicionar às
   tarefas?" com Não | Sim por item (começa em Sim). Com data e hora =
   compromisso. Precisa de prints reais das notificações e de APK novo
   (lista de pacotes no Kotlin).
10. **Widget da tela inicial — FEITO no código (2.62.0), chega no APK
   versionCode 15** (pedido do dono, 08/10; prévia
   `previas/proximos-passos.html`, parte 2; fundo TRANSLÚCIDO a pedido
   dele): `react-native-android-widget` (plugin no app.json: `AgendaCurta`
   4×1 e `AgendaGrande` 4×2, fontes Sora/Manrope copiadas, redesenho a cada
   30 min). Regra pura em `lib/widgetAgenda.ts` (`diaDoWidget`,
   `widgetAgenda.test`): o PRÓXIMO dia com compromisso (hoje se ainda falta
   algo; o que já passou sai), os 2 próximos pela hora (dia todo antes),
   3+ = "+N" cinza; no 4×2 o título diz o total e a linha de baixo diz
   quais ("+2 mais tarde · 19:00 Aula, 21:00 Academia"). Desenho em
   `widget/WidgetAgenda.tsx` (número do dia laranja, barrinha na cor do
   compromisso). **Vidro claro (2.63.2, escolha do dono 13/10)**: branco 30% +
   filete branco 55%, texto escuro — widget não desfoca o papel de parede
   (Android não deixa). Imagem na lista de widgets: `assets/widget/*_preview.png`
   (`previewImage` no app.json; só vale no próximo APK). O widget NÃO busca na internet: a
   Agenda grava os próximos 60 dias em `widget-agenda.json`
   (`widget/atualizarWidget.tsx`, chamado no CalendarioScreen) e pede o
   redesenho; `registrarWidget()` no index.ts responde ao Android. Tocar
   abre `pacedive://agenda` (tratado nas Abas). **4×2 virou calendário
   (2.66.4, referência do dono "Dynamic Island on One UI")**: "Agenda" no
   topo, "OUT." / "22" grandes à esquerda, grade do mês à direita (domingo
   primeiro), dia da semana por extenso embaixo (`mesDoWidget`). **2.66.5 (dono:
   "vai ficar no wallpaper da pessoa, que talvez não seja laranja")**: tudo
   escuro — hoje = bolinha escura com número branco, compromisso = tracinho
   escuro (a cor do compromisso não importa, só "tem coisa"). **2.66.7 (dono:
   "mais parecido com a referência, calendário mais estreito, texto mais
   moderno e maior")**: grade de largura fixa (7 × 24 dp, números perto),
   números 12, letra Outfit. **2.66.8**: o dono viu 16 letras em prévias
   (Poppins, Urbanist, Syne, Unbounded, Zen Dots, Michroma, Syncopate,
   Megrim…) e ficou com a **Space Grotesk** (600 na data, 400 na grade);
   data maior, 38/50. Fontes de widget vêm no APK — antes dele, a do Android. O desenho vem
   por OTA; a imagem da lista de widgets, só no próximo APK. **Tudo do widget só carrega
   se a peça nativa existir** (`widget/temWidget.ts`) — o APK antigo recebe
   o mesmo JS por OTA e importar a lib sem a peça derrubaria o app.
