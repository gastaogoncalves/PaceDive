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

## 2. APK do celular (~15 min)

Precisa quando muda algo nativo (o Claude avisa). PowerShell, um comando por
linha (o `&&` não funciona nele):

    cd C:\Users\Gastao\WorkingOnProjetos\PaceDive\mobile
    npx expo prebuild --platform android --clean
    cd android
    .\gradlew assembleRelease
    cd ..\..\api
    npm run apk

Depois: `git add api/src/app/api/app/version/route.ts`, commit e push.
Se der "JAVA_HOME is set to an invalid directory": o Java está em
`C:\Program Files\Java\jdk-21.0.11` (`setx JAVA_HOME "..."` e abrir outro
terminal). O SDK está em `%LOCALAPPDATA%\Android\Sdk` (`ANDROID_HOME`).

## 3. Play Store (uma vez, quando for publicar)

1. **Conta de desenvolvedor**: play.google.com/console, taxa única de US$ 25,
   documento e verificação. Conta pessoal nova precisa de um **teste fechado
   com 12 pessoas por 14 dias** antes de liberar pra todo mundo.
2. **Criar o app** (nome PaceDive, gratuito). Pacote: `com.gat.pacedive`.
3. **Chave**: em "Assinatura de apps", escolher **usar a sua própria chave**
   e enviar a `mobile/credentials/pacedive-release.keystore` (alias
   `pacedive`). Com a mesma chave, o login com Google continua funcionando e
   o app que já está no seu celular atualiza pela loja.
4. **Gerar o pacote da loja (AAB)** — a Play não aceita APK:

       cd C:\Users\Gastao\WorkingOnProjetos\PaceDive\mobile
       npx expo prebuild --platform android --clean
       cd android
       .\gradlew bundleRelease

   Sai em `mobile\android\app\build\outputs\bundle\release\app-release.aab`.
   Cada envio pra loja precisa de um `versionCode` maior (`mobile/app.json`;
   peça pro Claude subir).
5. **Ficha da loja**: ícone 512×512, imagem de destaque 1024×500, 2+ prints
   do celular, descrição curta e completa.
6. **Conteúdo do app** (formulários):
   - Política de privacidade: `<endereço da API>/privacidade`
   - Exclusão de conta: `<endereço da API>/excluir-conta`
   - Segurança dos dados: conta (nome, e-mail), dados financeiros,
     localização, fotos, mensagens; criptografado em trânsito; pode apagar;
     nada vendido nem compartilhado pra propaganda.
   - Localização em segundo plano: justificar (Contador fecha a medição na
     chegada) e mandar um vídeo curto mostrando o aviso e o uso.
   - Recursos financeiros: "gerenciamento de finanças pessoais", sem
     empréstimo. Apps de saúde: "fitness/treino".
   - Classificação etária, público-alvo (13+), anúncios: não.

## Usuários de teste (~2 min)

    cd C:\Users\Gastao\WorkingOnProjetos\PaceDive\api
    npm run usuarios-teste

Cria Ana Teste, Bruno Teste e Carla Teste com dados falsos e testa o app com
várias pessoas. No fim mostra o nome e a senha de cada um. Pra apagar:
`npm run usuarios-teste -- --apagar`.

## Já no banco? (SQL no Neon — pelo celular mesmo)

Não precisa de PC: Neon → SQL Editor. O Claude manda o comando pronto
quando tem tabela nova; hoje falta o das tabelas do relógio (se ainda não
rodou).

## Mais pra frente

- **Health Connect** (o treino do relógio contar sozinho no app, e aparecer
  no Samsung Health): vai precisar de um APK novo do celular — `npm run apk`
  de novo, quando o Claude avisar.
