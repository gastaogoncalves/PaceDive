---
name: design-de-interface
description: Princípios de design de interface do Gastão (gastaogoncalves) — cor com significado, simetria, leitura sem texto explicativo, navegação "cada coisa no seu lugar", animações no motor nativo, feedback, busca, estados de carregamento e erro. Use SEMPRE que for criar, revisar ou ajustar tela, componente, cor, gráfico, animação, texto de interface, navegação ou prévia visual de qualquer app ou site dele, mesmo que ele não peça "design" com essas palavras (ex.: "arruma essa tela", "tá feio", "faz um gráfico", "muda a cor", "cria uma aba").
---

# Design de interface — as regras do Gastão

Regras gerais tiradas de dezenas de rodadas de ajuste com o dono. Não falam
de um projeto: a cor da marca, as fontes e os nomes vêm de cada projeto (veja
o CLAUDE.md dele). O que está aqui vale pra qualquer app ou site dele.

Cada regra traz o porquê. Quando uma regra daqui e um pedido novo dele
conflitarem, o pedido vale — e a regra muda.

---

## 1. Como trabalhar com ele

- **Ele decide por referência e por print.** Cita apps que admira (Inter,
  Strava, Nike Run Club, Nubank, Google Maps) e manda print do celular. Leia
  o print com atenção: o problema geralmente está num detalhe (um sublinhado,
  um cinza, uma linha desalinhada).
- **Forma incerta = prévia antes de publicar.** Animação nova, formato de
  componente, desenho de gráfico: faça um HTML de prévia com as opções lado a
  lado (com os mesmos números/curvas que irão pro app) e só implemente o que
  ele aprovar. Animações complexas costumam levar 3–5 rodadas.
- **O que foi aprovado não se mexe.** Se ele disse "perfeito", o componente
  vira "original aprovado": melhoria em volta não pode trocá-lo por outro
  ("antes funcionava" é a pior reclamação). Registre no projeto o que foi
  aprovado e o que foi recusado, com o motivo.
- **Explique em linguagem simples, sem jargão.** Ele não é dev de carreira:
  diga o que muda pra quem usa e por quê, não o nome da técnica.
- **Ele testa no celular de verdade.** Diga como pegar a versão nova e o que
  conferir. Se não deu pra testar algo de verdade, diga.
- **Volta atrás é normal.** Quando ele muda de ideia, registre a decisão nova
  e a data, e não discuta.

---

## 2. Cor

### Cor tem que ter significado
Cor diz alguma coisa — estado, progresso, perigo, categoria — e não serve
só pra enfeitar. Muitas cores juntas pioram a leitura.

| Significado | Cor |
|---|---|
| Ação, ativo/selecionado, progresso, conquista | a cor da marca |
| Perigo, erro, excluir, **gasto/saída de dinheiro**, preço que subiu, dívida | vermelho |
| Entrada de dinheiro, feito/concluído, preço que desceu, sucesso | verde |
| Categoria (fatia de gráfico ↔ legenda, tipo de compromisso) | paleta fixa de categorias |
| Todo o resto (ícone de linha de ajuste, ícone de menu, item comum) | **neutro** |

- **Na dúvida, neutro.** Ícone em linha de configuração é neutro; "badge" de
  ícone sem significado é neutro. Só ponha cor quando ela significar algo.
- **A cor da marca aparece em POUCO lugar**: títulos de tela, item ativo, botão
  principal, progresso. Se está em todo canto, deixa de destacar.
- **Mesma cor em todo item = cor sem significado.** Ex.: uma bolinha da mesma
  cor ao lado de cada mês da lista não dizia nada e saiu.
- **Cores de categoria marcam categoria; nunca viram botão.** São fixas (não
  mudam com o tema) e ligam a fatia do gráfico à legenda.
- **Feito conquistado = cor; ainda não = neutro.** Medalha pintada só quando
  a conquista existe. E estado tem que ser coerente: medalha pintada com barra
  pela metade é contradição — conquistou, barra cheia.
- Um "Ligado/Desligado", "Lançada", "Não entendi": verde pra deu certo,
  vermelho pra falhou, neutro pra ignorado/neutro.

### Tons
- **A cor da marca tem que ser viva.** Ele rejeitou variações "sujas"/escuras
  (que lêem como âmbar, terracota, marrom). Tom de categoria que lembra um
  desses também sai (um dourado foi trocado por petróleo por ler como âmbar).
- **Duas versões da cor da marca**: uma de **acento** (preenchimento, ícone,
  contraste ≥ 3:1) e uma pra **texto** (≥ 4.5:1). Mas atenção: se a de texto
  parecer "outro tom" ao lado da de acento, use a de acento nos títulos.
- **Vermelho de barra ≠ vermelho de texto.** No gráfico, o vermelho vivo; em
  texto de erro, um vermelho mais escuro (contraste). Usar o escuro na barra
  ficou feio.
- **Texto sobre a cor da marca é branco** no tema claro (prender com teste).
- **Uma cor só define o app**: a paleta inteira (claro e escuro) é gerada a
  partir de UM valor num arquivo só. Nenhuma tela declara cor ou tamanho de
  fonte solto; véus/escurecidos vêm do tema (nunca `rgba` avulso).
- **Contraste conferido em teste automático** (WCAG 2.2). Mexeu num tom, roda
  o teste.

### Tema claro/escuro
- **O tema principal é o CLARO (branco) — facilita a leitura.** Tudo nasce
  claro: app, login, site, páginas públicas, prévias HTML, PDFs e artefatos.
  O escuro existe só como escolha explícita da pessoa; **nunca** seguir o modo
  noturno do celular/navegador sozinho (nada de `prefers-color-scheme: dark`
  ligando o escuro, nada de "seguir o sistema"). A cor do app é decisão do
  design, não do usuário.
- Fundo off-white/cinza bem claro com **cartões brancos e sombra baixa e
  difusa** (a diferença de tom é pequena de propósito — a sombra é o que separa).
- **No escuro não há sombra** (preto sobre preto não existe): separa por tom.
- Troca de tema: **textos e elementos parados, só a cor muda**. Aprovado: um
  círculo que cresce a partir do botão sol/lua revelando o tema novo (o botão
  nunca some). Recusado: "onda" que pinta a tela inteira.

---

## 3. Simetria e layout (regra de ouro)

- **Elementos irmãos têm o mesmo tamanho e as mesmas linhas na mesma
  altura** — título, legenda, barra alinhados entre cartões vizinhos.
- **Grade sem buraco.** Se o número de itens não fecha a grade (ex.: 5 numa
  grade de 3), mude a organização (agrupe, 1 cartão por trilha, 2×2), não
  deixe a última linha manca.
- **Texto que pode quebrar em 2 linhas quebra a simetria**: 1 linha, com
  ajuste automático de tamanho, ou encurte o texto.
- **Distâncias simétricas**: o espaço entre um campo e o elemento auxiliar
  dele (ex.: barra de força da senha) é igual ao espaço até o próximo campo.
- **Nada pula quando carrega.** Conteúdo que chega depois tem o lugar
  reservado desde o começo (esqueleto do MESMO tamanho final, vazio e
  neutro). Seção que surge no meio e empurra o menu pra baixo é defeito.
  Lembre o último valor visto pra próxima abertura já mostrar.
- **"Cantos arredondados" não é círculo.** Botão quadrado arredondado ≠
  botão redondo. Confirme a forma.
- **Listas soltas dentro de uma caixa**: um cartão só, uma linha por item,
  divisória fina. Item aberto/selecionado **sem fundo destacado** — só o
  chevron (ou o indicador) muda.
- **Um aberto por vez** em listas que expandem (acordeão).
- Barra de progresso dentro de cartão: **~70% da largura**, centralizada
  (100% ficou feio).
- Alvo de toque mínimo **48** (dp/pt). Botão pequeno tem área de toque maior.
- Marcação em calendário: **borda pontilhada sem fundo** pra dia especial
  (fundo cinza ficou feio); sublinhado reservado pra outra coisa (ex.:
  compromissos). Um tipo de marca por significado.

---

## 4. Texto na tela (leitura)

- **Sem texto explicativo na tela.** Nada de legenda/rodapé explicando como a
  coisa funciona ("Baixa só o que mudou", "Toque num lugar pra…"). Polui mais
  do que diz. **A explicação aparece quando a pessoa USA**: ao tocar, um
  diálogo/folha explica e oferece a ação.
- **Linha de ajuste = título + estado/valor** ("Ligado", "Desligado",
  "Indisponível", "Mogi das Cruzes, SP", "Definir", "3"). Sem subtítulo.
- **Menu lateral/gaveta só com títulos** (legendas apertavam tudo).
- Continuam valendo: **estado vazio** (ícone + frase curta) e **dica dentro de
  formulário** (placeholder de exemplo).
- **Nunca mensagem pro desenvolvedor na tela** ("mande print pro suporte",
  "precisa do build X", "APK gerado no PC"). O usuário não é o dev. Falta peça
  no app instalado → "Atualize o app pra usar".
- **Erro em frase de gente.** Nunca "Erro 400: {json}". Recado do servidor vira
  frase com maiúscula e ponto; nome de campo técnico vira nome humano ("amount
  é obrigatório" → "O valor é obrigatório"); erro 5xx/HTML não vai pra tela;
  sem internet tem frase própria ("Sem conexão…").
- **Erro de formulário aparece DENTRO da folha**, perto do botão (caixa
  levemente avermelhada), não num diálogo por cima.
- **Nada falha calado.** Se uma função não vai funcionar (destino sem
  endereço, permissão negada, falha ao salvar), avise na hora da ação.
- **Item que não está disponível aparece mesmo assim**, com estado
  "Indisponível" e o porquê ao tocar. Sumir faz a pessoa achar que a função
  não existe.
- **Não amarrar a interface a um fornecedor.** Tela "Nubank" virou
  "Lançamento automático" com a lista de bancos dentro: outras pessoas usam
  outros bancos. Nome genérico da função; o fornecedor aparece como dado.
- **Ação irreversível**: duas confirmações, a primeira dizendo exatamente o
  que some ("tarefas, finanças, treinos…"), botão em vermelho.
- **Excluir comum tem desfazer** (aviso com "Desfazer"), não confirmação.

### Números e formatos
- Dinheiro sempre pelo mesmo formatador (pra regras globais, como esconder
  valores, valerem em todo lugar).
- **Esconder valores**: formato FIXO e simétrico ("R$ **,**"), sem ponto de
  milhar — não pode entregar a ordem de grandeza. Gráficos continuam
  desenhados, sem número (nem ao tocar). Escondido, o valor perde sinal e cor.
  Use um caractere que a fonte tenha (bolinha "•" virou quadrado numa fonte).
- Duração: **00:03:27** (dois dígitos sempre, sem milésimos na tela).
- Datas curtas e humanas: "hoje 08:41", "ontem 19:02", "12/09 07:30".
- Total que muda conta/rola até o valor (veja Movimento).

---

## 5. Navegação e arquitetura de informação

- **Tudo no seu devido lugar.** Coisas diferentes não dividem tela nem
  ícone. Ex.: treino e cronômetro de trajeto são coisas diferentes → subabas
  separadas; o ícone da seção representa a seção inteira (um halter dizia "só
  academia" numa aba de rotina).
- **Subabas**: nomes no topo com **larguras iguais**, um tracinho de seleção
  que **desliza** até a escolhida (igual ao da barra de baixo), e a página
  corre pro lado (só deslocamento). Cada subaba carrega na 1ª visita e fica.
- **Barra de abas**: a tela troca na hora; o que anima é o **indicador que
  desliza** de uma aba pra outra (estica um pouco no meio do caminho). Sem o
  "ripple" cinza do Android ao tocar.
- **Cada aba volta pra raiz** quando você sai dela.
- **Ajustes em subtelas** separadas por assunto (Personalização,
  Configurações, Sobre), não uma tela gigante. A tela principal do perfil é
  sobre a pessoa (foto, números, conquistas), não sobre ajustes.
- **Perfil como gaveta lateral** que sai do lado do gatilho (a foto), ~88% da
  largura, com véu; os blocos entram em cascata; fechar anima antes de sair.
- **Formulário em passos que se revelam**: aparece só o primeiro campo;
  respondido, aparece o próximo (com animação curta). Completo, tudo vira
  **uma linha de resumo** tocável ("Casa → Trabalho · a pé") com a ação
  principal. Tocar no resumo reabre os passos. Melhor que um formulário
  inteiro que ocupa a tela.
- Detalhes ficam um nível abaixo: a lista principal é compacta (uma linha por
  item com o número que importa); histórico, edição e mapa abrem ao tocar.
- **Cartão que vira tela**: o cartão tocado cresce até virar o cabeçalho da
  tela de detalhe; voltar encolhe até o cartão.
- Atalhos pra uma subaba específica a partir de outras telas.

---

## 6. Movimento (animações)

- **Ele QUER animações.** No celular dele "remover animações" do sistema está
  ligado e mesmo assim ele quer ver o saldo rolando e o gráfico subindo — não
  desligar animação por causa disso sem perguntar.
- **Sempre no motor nativo** (transform/opacity com driver nativo). Desenhar
  SVG quadro a quadro pelo JavaScript falhou no Android dele (só um pedaço
  aparecia). Física complexa → pré-calcular um roteiro de amostras e animar
  por interpolação.
- **Tempos fixos > molas que "não terminam"** pra coisas que precisam sumir
  (um selo ficou preso na tela com mola).
- **Curvas** (mesmos números do protótipo aprovado):
  - mola (passa do ponto e volta): `cubic-bezier(0.34, 1.56, 0.64, 1)` — selo, estrela;
  - mola suave: `cubic-bezier(0.3, 1.3, 0.6, 1)` — filtros, avisos, barras, contador;
  - saída (rápida e freia): `cubic-bezier(0.22, 1, 0.36, 1)` — gaveta, listas, indicador;
  - entra-e-sai: `cubic-bezier(0.65, 0, 0.35, 1)` — revelação de tema, anéis.
- **Durações de referência**: indicador de aba 380 ms; subaba 360 ms; passo
  que aparece 280 ms; troca de destaque no gráfico 320 ms; cartão→tela 560 ms
  (conteúdo entra 260 ms depois); revelação de tema 720 ms; aviso some em
  ~3,2 s (máx. 3 empilhados); selo de "+1" fica ~2 s.
- **Regra do "bloco cinza" (Android)**: cartão com sombra que fica
  translúcido durante uma animação mostra a sombra por dentro = bloco cinza.
  Então: transição de tela/subaba **só desloca, sem esmaecer**; animação de
  layout (lista abrindo, item saindo) **cresce/encolhe pela altura, sem
  opacidade**; quando precisa esmaecer um grupo com cartões, desenhe o grupo
  numa camada à parte antes; elemento com sombra que some sozinho fica sem
  sombra.
- **Feedback de criação**: um "+1" que sai da barra em cima da aba onde a
  coisa foi parar (verde); remoção mostra "−1" vermelho. Em repouso, nada fica
  por cima da barra.
- **Número que muda**: cada dígito é uma coluna 0–9 que rola até o valor (da
  esquerda pra direita, ~60 ms de atraso por dígito); subiu = verde, desceu =
  vermelho por ~1,3 s, depois a cor normal; nasce do zero ao entrar na tela.
- **Gráfico de barras cresce** ao aparecer; total conta até o valor.
- **Ocultar valores**: o ícone de olho pisca e um risco se desenha por cima;
  ao mostrar, o risco recolhe.
- **Arrastar pra excluir**: linha e área vermelha encostadas, as duas
  arredondadas, o vermelho só existe no espaço que abre; o gesto não pode
  abrir a edição ao soltar.
- **Recusados**: onda pintando a tela, bolha "goo", bola cheia, prateleira
  que rola de lado, troca de aba com esmaecer.

---

## 7. Gráficos

- **Entrada verde, saída vermelha; todo gasto é vermelho.**
- **O destaque é o que a pessoa está vendo** (o mês selecionado), não o maior
  valor. Mostra o valor dele e uma **barrinha na cor do gráfico um pouco
  abaixo do rótulo** (não sublinhado no texto).
- Cores de categoria ligam a fatia à legenda; a legenda é uma lista (nome,
  valor, chevron) e abre os itens daquela categoria.
- **Curvas não passam abaixo de zero** (interpolação monótona) e o toque na
  rosca é por geometria (sem toque fantasma).
- Mapa de trajetos: o caminho mais feito fica mais escuro/grosso (mapa de
  calor); viagens repetidas viram uma linha só; o selecionado ganha a cor de
  destaque; início = bolinha vazada, fim = alfinete; crédito do mapa sempre.

---

## 8. Estados, espera e feedback

- **Carregando**: esqueleto do tamanho final, sem pular. Pra listas pequenas,
  o spinner da tela.
- **Sem internet**: mostra a última cópia guardada e avisa "Sem internet ·
  mostrando o que estava salvo (há N min)". Sair da conta apaga as cópias.
- **Aviso curto (toast)** só onde não há outro feedback visível (senha
  trocada, resumo baixado). Escuro, embaixo, com ícone de check.
- **Busca que demora**: mostrar o estado numa linha ("Buscando…", "Nada
  encontrado", o erro) — sem isso, vazio e quebrado parecem iguais.
- **Nunca mostrar resposta velha pra texto novo.** Guardar o que as buscas
  trouxeram e exibir só o que combina com o texto ATUAL; o que já veio e
  combina aparece na hora.
- **Mantenha a lista anterior** até a nova chegar (não piscar vazio).
- **Recarregar quando volta**: telas atualizam ao voltar pra frente.
- Atualização do app em segundo plano **nunca recarrega na frente da pessoa**:
  aplica quando o app vai pro fundo.

---

## 9. Campos e entrada de dados

- **Sugestões suspensas embaixo do campo**, agrupadas (salvos por grupo +
  usados antes + resultados externos), Enter/OK pega a primeira.
- Busca ignora acento e maiúscula, tolera 1 letra errada em palavra longa e
  entende abreviações comuns ("dr", "av").
- Espera curta depois de parar de digitar (~200–250 ms); o que já foi buscado
  volta na hora; tocar no campo já "acorda" o servidor.
- Nome livre sempre vale ("Usar 'x'") além das sugestões.
- **Conferir antes de mandar**: regras de senha checadas no aparelho com as
  MESMAS regras do servidor; barra de força (vermelho → cor da marca → verde
  claro → verde, sem amarelo); senha errada não apaga o que foi digitado.
- Olho de mostrar senha ganha um risco diagonal quando a senha está visível.
- Rolar a tela não fecha o teclado quando a pessoa está digitando num campo
  com sugestões.
- Voz: um toque e fala (botão próprio, não o microfone do teclado); entende
  frase natural sem IA (regras testadas com as frases reais dele).

---

## 10. Ícones e arte

- **Não inventar ícone nem arte.** Um ícone minimalista criado pela IA foi
  recusado ("odiei"). Use a arte que ele mandar.
- Uma família de ícones coerente; se um ícone parecer fino/esticado, troque
  por um de outra família com o peso certo (ex.: lápis mais encorpado).
- Ícones de menu **sem caixinha de fundo** quando a caixinha só enfeita.
- Ícone do app com fundo transparente; tela de abertura no mesmo fundo do app.

---

## 11. Acessibilidade

- Contraste WCAG 2.2 conferido em teste; alvos ≥ 48; texto escalável;
  rótulos pra leitor de tela em ícones e números ("Código 4 8 2 …").
- Relógio/telas pequenas: alvos ainda maiores, fundo preto, vibração nas ações.
- Tudo que é cor também tem texto ("Lançada", "Ligado") — cor nunca é a única
  pista.

---

## 12. Checklist antes de publicar uma tela

1. Abre no tema claro (sem seguir o modo noturno do sistema)?
2. Toda cor tem um significado da tabela? O resto está neutro?
3. A cor da marca aparece em poucos lugares?
4. Irmãos têm o mesmo tamanho e as linhas alinhadas? Grade sem buraco?
   Nenhum texto quebrando em 2 linhas?
5. Tem algum texto explicando a função na tela? (tire; explique ao tocar)
6. Alguma mensagem de desenvolvedor, código de erro ou JSON na tela?
7. O que carrega depois tem lugar reservado? Algo pula?
8. Alguma animação esmaece cartões com sombra? Anima fora do motor nativo?
9. Falha/indisponível avisa ou some calado?
10. Algum nome de fornecedor no lugar do nome da função?
11. É uma forma nova ou incerta? → prévia antes, aprovação, depois código.
