// Ajuste do app.json que só vale pra versão web.
//
// O site é servido em `/app`, dentro do mesmo servidor da API, e o Expo
// precisa saber disso ao exportar — senão o HTML procura o JavaScript em
// `/_expo/...`, na raiz, onde ele não está. Quem liga isto é o
// `api/scripts/publicarWeb.ts`, pela variável abaixo.
//
// Fora dela a config sai idêntica ao app.json: APK e OTA não mudam em nada.
module.exports = ({ config }) => {
  const base = process.env.PACEDIVE_WEB_BASE;
  if (!base) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl: base } };
};
