# PaceDive no relógio (Galaxy Watch)

App próprio do PaceDive pro relógio (Wear OS), em Kotlin + Compose for Wear OS.
Consulta e marcação: o dia (Home), o treino (com animação, séries e descanso),
a rotina, o saldo do mês e as notas. Criar e editar fica no celular.

## Como ele entra na sua conta

Não tem login próprio — é o do celular:

1. No celular: **Perfil → Configurações → Conectar relógio**. Aparece um código
   de 6 números (vale 5 minutos, uma vez só).
2. No relógio: abra o PaceDive e digite o código.

O relógio ganha uma sessão **restrita** (só lê e registra treino/tarefa — não
mexe em finanças nem senha). Desconectar: mesma tela no celular, ou trocar a
senha. Detalhes em `api/src/lib/relogio.ts`.

## Pegar o APK

A cada envio ao GitHub, a conferência (Actions → "Conferir") compila o app e
deixa o arquivo pra baixar: abra a execução mais recente → **Artifacts →
pacedive-relogio** (vem num .zip; o .apk está dentro).

## Instalar no relógio

Antes, no relógio (uma vez só):
1. Configurações → Sobre o relógio → Informações do software → toque 7 vezes
   em **Versão do software** (liga o modo desenvolvedor).
2. Configurações → **Opções do desenvolvedor** → ligue **Depuração ADB** e
   **Depurar por Wi-Fi**. Anote o endereço que aparece (ex.: 192.168.0.23:5555).
   Relógio e celular/PC no **mesmo Wi-Fi**.

**Pelo celular (sem PC):** instale um instalador de apps pra relógio da Play
Store (ex.: "Bugjaeger" ou "Wear Installer"), conecte no endereço do relógio,
aceite o aviso no relógio, e escolha o .apk.

**Pelo PC:** com o Android Studio (ou só as "platform-tools") instalado:

    adb connect 192.168.0.23:5555      (o endereço do relógio)
    adb install -r pacedive-relogio.apk

## Gerar no PC (opcional)

Abra a pasta `watch/` no Android Studio e aperte Run com o relógio conectado,
ou pelo terminal: `./gradlew assembleRelease`. Com a chave do app do celular
(`mobile/credentials/pacedive-release.keystore`) e as senhas em
`watch/local.properties` (`chave.senha=`, `chave.aliasSenha=`), o release sai
assinado com a mesma chave; sem elas, com a de depuração.

## Diferente do app do celular

- **Não atualiza sozinho.** Mudou o app do relógio → novo APK → instalar de novo.
- A lógica (treino do dia, repetição de compromisso, máscara de valores,
  carrossel) está em `app/src/main/java/.../logica/` e é testada sem Android
  em `verificar/` (`./gradlew test`) — roda na nuvem e no GitHub.
