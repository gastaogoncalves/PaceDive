const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

// O `expo prebuild` regenera android/ do zero a partir do template, então
// qualquer edição manual no build.gradle some — já perdi a assinatura de
// release duas vezes assim. Este plugin reaplica tudo a cada prebuild.
//
// O keystore mora em mobile/credentials/ (fora de android/, que é apagado) e
// é copiado pra dentro na hora do build.

const KEYSTORE = 'pacedive-release.keystore';
// A senha vem do ambiente quando existe (o build no GitHub a recebe do cofre
// de segredos). Sem ela, a senha de sempre, pro build no PC continuar igual.
const SENHA = process.env.ANDROID_KEYSTORE_PASSWORD || 'rotina2026';

const withCopiaKeystore = (config) =>
  withDangerousMod(config, [
    'android',
    (cfg) => {
      const origem = path.join(cfg.modRequest.projectRoot, 'credentials', KEYSTORE);
      const destino = path.join(cfg.modRequest.platformProjectRoot, 'app', KEYSTORE);
      if (fs.existsSync(origem)) fs.copyFileSync(origem, destino);
      else console.warn(`[withReleaseSigning] keystore nao encontrado em ${origem}`);
      return cfg;
    },
  ]);

const withGradle = (config) =>
  withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;

    if (!src.includes("storeFile file('" + KEYSTORE + "')")) {
      src = src.replace(
        /signingConfigs \{\s*\n(\s*)debug \{/,
        `signingConfigs {\n$1release {\n$1    storeFile file('${KEYSTORE}')\n$1    storePassword '${SENHA}'\n$1    keyAlias 'pacedive'\n$1    keyPassword '${SENHA}'\n$1}\n$1debug {`,
      );
    }

    // Trocar dentro de buildTypes, NÃO no arquivo inteiro: o primeiro
    // "release {" do build.gradle é o de signingConfigs, então um regex solto
    // acerta o bloco errado e acaba assinando o debug com a chave de release
    // e o release com a de debug — exatamente o que aconteceu duas vezes.
    const i = src.indexOf('buildTypes {');
    if (i !== -1) {
      const antes = src.slice(0, i);
      const depois = src
        .slice(i)
        .replace(
          /(release \{[^}]*?)signingConfig signingConfigs\.debug/,
          '$1signingConfig signingConfigs.release',
        );
      src = antes + depois;
    }

    cfg.modResults.contents = src;
    return cfg;
  });

module.exports = (config) => withGradle(withCopiaKeystore(config));
