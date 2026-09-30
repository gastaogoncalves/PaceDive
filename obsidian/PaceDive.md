---
tipo: projeto
status: ativo
versao: 2.45.0
atualizado: 2026-09-29
tags: [projeto, pacedive, app]
---

# PaceDive

App pessoal (Android, e iPhone pela versão web) pra juntar **tarefas,
calendário, rotina/treino, financeiro e notas**. Tem também app no relógio
(Galaxy Watch) e amigos (foco em academia).

- Repositório: github.com/gastaogoncalves/PaceDive (privado)
- API/site: rotina-api-gats-projects-889c39d0.vercel.app (o `/app` é a versão web)
- Detalhes técnicos completos: `CLAUDE.md` na raiz do repositório

## Onde está agora

- **Versão 2.42.0**, publicada em 29/09/2026.
- **Troca de aba animada**, gráfico destacando o mês atual e saldo mudando de cor aos poucos.
- **Erros em frase de gente** (nada de "Erro 400 da API") e senha conferida enquanto digita.
- **Setores dos lugares**: Casa (Minha casa, Casa da namorada), Trabalho, Academia…; no Contador, "Saindo de / Indo para" com busca por setor.
- **Lugares por endereço** (digitar "fatec mogi") e **mapa real** dos caminhos de cada rota (mais feito = mais escuro).
- **Contador**: meio (moto, trem…), pontos marcados (Estação), editar
  medição; lugares salvos (Casa, Faculdade…), fecha sozinho ao chegar pelo
  GPS (precisa do APK novo) e cards de rota com ida e volta que abrem o
  histórico.
- **Gota do +1/−1** na barra de abas: aprovada e funcionando no Android. A
  bolinha que aparecia em cima do número na volta foi tirada.
- **Leitor do Nubank**: compra no cartão (e, por palpite, Pix) vira gasto na
  hora, mesmo com o app fechado. O que ele não souber ler aparece no topo do
  Financeiro, pra mandar print e ensinar.
  - Lê certo: "Compra no crédito aprovada" e "Cartão verificado" (ignorado).
  - Falta confirmar com print: débito, Pix enviado e Pix recebido.

## Falta eu fazer

- [ ] Colar o SQL da tabela `bank_notifications` no SQL Editor do Neon (o SQL está no `CLAUDE.md`, seção "Leitor do Nubank")
- [ ] No PC: `git pull`, depois `npm run apk` dentro de `api/`, e instalar o APK novo (lembrete marcado pra 29/09, 19h)
- [ ] Ligar: Perfil → Configurações → Nubank → "Acesso a notificações"
  - Se a opção estiver cinza: Ajustes → Apps → PaceDive → ⋮ → "Permitir configurações restritas"
- [ ] Mandar print de um Pix e de uma compra no débito
- [ ] Colar no Neon o SQL da tabela `app_ratings` (Avaliar o app; está no `CLAUDE.md`)
- [ ] Colar no Neon as colunas do Contador (`timings`: mode, segments) e a tabela `places` (lugares; tudo no `CLAUDE.md`, "O que falta")
- [ ] Colar no Neon: `places.address`, `places.category` e `timings.path` (no `CLAUDE.md`)
- [ ] No APK novo, dar a localização "Permitir o tempo todo" pro Contador fechar sozinho
- [ ] Passar os valores dos gastos fixos (Claude Code, Wellhub Basic+, Spotify estudante, academia da namorada)

## Animações novas (2.36.0, no app)

Já estão no app (a revelação do tema só com o APK novo):
- Filtros de Tarefas deslizando
- Deslizar pra excluir tarefa
- Saldo rolando como odômetro
- Gráfico de gastos crescendo (sem rosa)
- Avisos empilhados
- Força da senha (sem amarelo)
- Tema com revelação em círculo de verdade (a tela fica, só a cor muda; vai junto no APK novo) e sol virando lua
- **Avaliar o app** com estrelas laranja
- **Baixar resumo** no Financeiro (PDF ou HTML, sem APK)
- **A foto abrindo o Perfil como gaveta lateral**

Ficaram de fora:
- Cartão que vira tela

## Decisões que valem sempre

- **Simetria é essencial**: cartões irmãos iguais, linhas alinhadas, grade sem buraco.
- **Nada de mensagem pro dev na tela** ("mande print pro Claude", "APK do PC").
- **Sem texto explicativo na tela**: a explicação aparece quando eu uso a função (ao tocar), não como legenda. Na linha, só título e estado.

- Laranja vivo (#FC5200), em pouco lugar; nada de âmbar, amarelo ou marrom.
- Cor tem que significar algo. Vermelho = gasto/perigo; verde = entrada/feito.
- Tema claro é o padrão. As 5 abas: Tarefas · Rotina · Home · Financeiro · Notas.
- Comando de voz sem IA.
- Mudança no banco: o Claude manda o SQL e eu colo no Neon.

## Histórico recente

- **2.42.0**: animação ao trocar de aba; gráfico destaca o mês atual; cor do saldo em transição.
- **2.41.0**: erros legíveis e bonitos; senha avisa na hora (nome do perfil, óbvia).
- **2.40.0**: lugares por setor e escolha "de qual casa / qual academia".
- **2.39.0**: busca de endereço nos lugares, caminho gravado pelo GPS e mapa real com mapa de calor.
- **2.38.0**: lugares, chegada automática pelo GPS, rotas de ida e volta, card que vira tela.
- **2.37.0**: Contador com meio, pontos marcados e edição.
- **2.36.0**: filtros deslizando, arrastar pra excluir, saldo rolando, gráfico crescendo, baixar resumo, avisos, força da senha, avaliar o app, Perfil em gaveta, sol/lua.
- **2.35.0**: leitor do Nubank e gota sem bolinha na volta.
- **2.34.0**: selo +1 fica ~2 s e volta; +1 em Tarefas, Notas, Rotina e Home; "tirar" pelo microfone com −1 vermelho.
- **2.33.0**: gota passou pro motor nativo (enfim funcionou no Android).
- Antes: amigos, gastos retroativos pela voz, editar gasto, bolinha de novidade na foto.
