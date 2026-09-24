const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

// A tela de abertura: a marca, e não o rabisco do Expo.
//
// O projeto nunca instalou `expo-splash-screen`, então o que estava na tela de
// abertura era o desenho de exemplo do template — um grid com círculos — sobre
// fundo BRANCO, num app de fundo escuro. Ou seja: um flash branco com um
// rabisco, toda vez que o app abria.
//
// Isto é um plugin, e não uma troca de arquivo na mão, porque `expo prebuild`
// regenera android/ do zero a partir do template: a correção manual voltaria a
// ser o rabisco no próximo build. (Mesma lição do withReleaseSigning, que
// existe porque a assinatura se perdeu duas vezes assim.)
//
// As imagens já vêm prontas em cada densidade, de `assets/splash/`, porque
// redimensionar aqui exigiria uma biblioteca de imagem no Node só pra isso.

const DENSIDADES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];

// O fundo do tema claro, que é o padrão do app (inclusive no login): a
// abertura tem que parecer a primeira tela, não um piscar antes dela. Era o
// fundo escuro, de quando o app abria no tema escuro.
const FUNDO = '#F9F9FB';

const withArteDeAbertura = (config) =>
  withDangerousMod(config, [
    'android',
    (cfg) => {
      const raiz = cfg.modRequest.projectRoot;
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');

      for (const densidade of DENSIDADES) {
        const origem = path.join(raiz, 'assets/splash', `splashscreen_logo-${densidade}.png`);
        const pasta = path.join(res, `drawable-${densidade}`);
        if (!fs.existsSync(origem)) {
          console.warn(`[withArteDeAbertura] faltou ${origem}`);
          continue;
        }
        fs.mkdirSync(pasta, { recursive: true });
        fs.copyFileSync(origem, path.join(pasta, 'splashscreen_logo.png'));
      }

      const cores = path.join(res, 'values/colors.xml');
      if (fs.existsSync(cores)) {
        const texto = fs
          .readFileSync(cores, 'utf8')
          .replace(
            /<color name="splashscreen_background">[^<]*<\/color>/,
            `<color name="splashscreen_background">${FUNDO}</color>`,
          );
        fs.writeFileSync(cores, texto);
      }

      return cfg;
    },
  ]);

module.exports = withArteDeAbertura;
