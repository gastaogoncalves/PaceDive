Você é designer de produto mobile. Preciso de propostas para a **tela inicial (Home)** de um app Android pessoal chamado **PaceDive**. Entregue **mockups em HTML** (um arquivo só, CSS e JS inline), com **4 a 6 versões lado a lado**, cada uma num "celular" de 360×780 px, e uma nota curta embaixo de cada uma dizendo a ideia.

## O app

PaceDive junta num lugar só: agenda (compromissos e calendário), tarefas e notas, rotina e hábitos, treino de academia e finanças pessoais. A navegação é uma barra embaixo com 5 abas: **Tarefas · Rotina · Home · Financeiro · Treino** (Home no meio, ativa).

O jeito principal de usar o app é **falar**: um toque no microfone e a pessoa diz "adicionar compromisso dentista dia 13 às 15h30", "gastei 50 no mercado", "lembrar de pagar o boleto sexta". O app entende e cria a coisa certa na aba certa.

## O que a Home precisa ter

1. **Saudação com o nome**: "Boa tarde, Gat" (bom dia / boa tarde / boa noite conforme a hora).
2. **A foto de perfil em destaque** (redonda). Tocar nela abre o perfil.
3. **O microfone**: o botão principal da tela, redondo, grande, laranja, com espaço em volta. Ao tocar: ondas saindo dele enquanto ouve, o texto falado aparecendo embaixo e, depois, a confirmação do que foi criado (ex.: "✓ Exame dentista · ter 13/10 · 15:30").
4. **Os próximos dias, bem enxuto**: uma faixa de 7 dias (de hoje em diante) só com número e a letra do dia; hoje tem contorno quadrado laranja (cantos arredondados, não círculo); feriado tem contorno pontilhado laranja; dia com compromisso tem um pontinho na cor do compromisso embaixo. Embaixo da faixa, **uma linha** com o compromisso do dia tocado ("Academia · Hoje · 18:00") ou "Nada marcado". No canto da faixa, um **"+" pequeno** (novo compromisso) e um **"›"** (abre o mês inteiro).
5. A data de hoje ("Sábado, 10 de outubro") pode aparecer, discreta.

Use dados de exemplo: hoje = sábado 10/10/2026; Academia hoje 18:00 (cor petróleo #2A9D8F); Exame dentista ter 13/10 15:30 (violeta #7C5CFC); Prova qua 14/10 19:00 (azul #3A86FF); feriado seg 12/10.

## O problema a resolver

- A versão antiga tinha **coisa demais** (campo de texto, exemplos, listas de tarefas, cartões de agenda e academia). Ficou poluída.
- A versão só com o microfone ficou **vazia e branca demais**, fria.
- Quero o meio-termo: **calma, acolhedora, pessoal**. Ao abrir, a pessoa sente tranquilidade e depois escolhe o que fazer.

## O que já foi testado e RECUSADO (não repetir)

- **Degradê** de qualquer tipo (fundo, capa, botão). O app não tem degradê nenhum.
- **Cartão flutuante** (caixa branca com sombra "boiando" sobre o fundo) para a saudação. Quero algo mais natural, integrado ao fundo.
- **Fundo desfocado / efeito vidro.**
- Calendário com cartão, bordas e legenda na Home (pesado demais).
- Botão grande "Novo compromisso" (tem que ser um "+" pequeno).
- Emojis e ilustrações inventadas.

## Regras de design (obrigatórias)

**Cor**
- Tema **claro**. Fundo off-white **#F9F9FB**, superfícies brancas **#FFFFFF**, cinza de apoio **#F0F1F5**, texto **#2B2D42**, texto secundário **#6B7086**, linhas **#E3E5EC**.
- Cor da marca: **laranja vivo #FC5200**, usada em **pouco lugar** (microfone, hoje no calendário, um destaque). Nada de laranja "sujo", âmbar, terracota ou marrom. Um laranja bem clarinho chapado (#FFF1EA) pode ser usado como fundo.
- **Cor tem que ter significado**: laranja = ação/ativo/progresso; verde = feito/entrada; vermelho = perigo/gasto; cores de categoria só para identificar o tipo de compromisso. O resto é neutro. Nada de cor só para enfeitar.
- **Cores chapadas apenas** (sem degradê). Sombras só se forem bem suaves.

**Forma e layout**
- **Simetria é essencial**: elementos irmãos com o mesmo tamanho e alinhados; números lado a lado com larguras iguais.
- Texto que pode quebrar em 2 linhas quebra a simetria: mantenha 1 linha (ajuste o tamanho).
- "Cantos arredondados" não é círculo. Botões quadrados arredondados ≠ redondos.
- Alvo de toque mínimo de 48 px.
- Bastante respiro; poucos elementos.

**Texto**
- Fontes: **Sora** (títulos, números, nome) e **Manrope** (textos), do Google Fonts.
- **Sem texto explicativo na tela** ("toque aqui para…", "fale um comando…"). Só títulos e estados.
- Português do Brasil, frases curtas e humanas.

**Movimento**
- Animações suaves e curtas (até ~400 ms), curva de saída `cubic-bezier(0.22, 1, 0.36, 1)`. As ondas do microfone podem pulsar em loop enquanto ouve.

## Direções que gostaríamos de ver (pode propor outras)

- Saudação grande com tipografia forte e a foto ao lado, direto no fundo, sem caixa.
- A foto dentro de um **anel de progresso** da semana (quanto da meta de treinos já foi feito, em laranja).
- Uma **frase do dia** montada com os dados ("Boa tarde, Gat. Hoje tem academia às 18h."), com só o essencial em laranja.
- Um bloco de cor chapada no topo (laranja forte ou laranja clarinho), borda reta, com a foto saindo da borda.
- Qualquer ideia que deixe a tela **viva sem poluir**.

## Entrega

- Um HTML só, abrindo direto no navegador, versões lado a lado (quebrando em colunas no celular).
- Cada versão com: nome curto, uma frase explicando a ideia, e o microfone funcionando ao tocar (simulação da fala + confirmação).
- Tocar nos dias da faixa troca a linha do compromisso embaixo.
