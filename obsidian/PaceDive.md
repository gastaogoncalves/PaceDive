---
tipo: projeto
status: ativo
versao: 2.36.0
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

- **Versão 2.35.0**, publicada em 28/09/2026.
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

- Laranja vivo (#FC5200), em pouco lugar; nada de âmbar, amarelo ou marrom.
- Cor tem que significar algo. Vermelho = gasto/perigo; verde = entrada/feito.
- Tema claro é o padrão. As 5 abas: Tarefas · Rotina · Home · Financeiro · Notas.
- Comando de voz sem IA.
- Mudança no banco: o Claude manda o SQL e eu colo no Neon.

## Histórico recente

- **2.36.0**: filtros deslizando, arrastar pra excluir, saldo rolando, gráfico crescendo, baixar resumo, avisos, força da senha, avaliar o app, Perfil em gaveta, sol/lua.
- **2.35.0**: leitor do Nubank e gota sem bolinha na volta.
- **2.34.0**: selo +1 fica ~2 s e volta; +1 em Tarefas, Notas, Rotina e Home; "tirar" pelo microfone com −1 vermelho.
- **2.33.0**: gota passou pro motor nativo (enfim funcionou no Android).
- Antes: amigos, gastos retroativos pela voz, editar gasto, bolinha de novidade na foto.
