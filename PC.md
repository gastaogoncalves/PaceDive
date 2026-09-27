# O que fazer no PC

Tudo que precisa do computador, em ordem. Cada item diz o comando e quanto
tempo leva. Os comandos rodam de dentro da pasta `api/` (no terminal:
`cd caminho/do/pacedive/api`).

## Antes de tudo (uma vez só, ~20 min)

1. **Atualizar o código:** `git pull` (na pasta do pacedive).
2. **Android Studio:** baixar em developer.android.com/studio, instalar e
   abrir uma vez (ele baixa o Android SDK sozinho no primeiro uso). Serve pro
   app do celular e pro do relógio.
3. **Dependências:** `npm install` (em `api/` e em `mobile/`).

## 1. App do relógio (~10 min na primeira vez)

No relógio, uma vez: Configurações → Sobre o relógio → Informações do
software → tocar 7× em **Versão do software**. Depois Opções do
desenvolvedor → ligar **Depuração ADB** e **Depurar por Wi-Fi**; anotar o
endereço (ex.: `192.168.0.23:5555`). PC e relógio no mesmo Wi-Fi.

    npm run relogio -- 192.168.0.23:5555

Gera o app e instala. Na primeira vez o relógio pergunta se aceita o PC —
aceite. Depois: celular → Perfil → Configurações → **Conectar relógio** e
digitar o código no relógio.

> Sem PC também dá: o GitHub gera o APK a cada envio (Actions → Conferir →
> Artifacts → `pacedive-relogio`) e um app instalador no celular ("Bugjaeger"
> ou "Wear Installer") põe no relógio. Veja `watch/LEIA-ME.md`.
>
> Se aparecer erro de **assinatura** ao instalar por cima, desinstale o
> PaceDive do relógio e instale de novo (é só parear outra vez). Acontece ao
> trocar entre o APK do GitHub e o gerado no PC — cada um assina com uma chave.

## 2. APK do celular (~10 min)

Precisa quando muda algo nativo. O que está esperando: a cor de fundo da
tela de abertura e o app sempre claro (já no `mobile/app.json`).

    npm run apk

## Já no banco? (SQL no Neon — pelo celular mesmo)

Não precisa de PC: Neon → SQL Editor. O Claude manda o comando pronto
quando tem tabela nova; hoje falta o das tabelas do relógio (se ainda não
rodou).

## Mais pra frente

- **Health Connect** (o treino do relógio contar sozinho no app, e aparecer
  no Samsung Health): vai precisar de um APK novo do celular — `npm run apk`
  de novo, quando o Claude avisar.
