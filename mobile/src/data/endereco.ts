// Onde a API mora e como o aplicativo se apresenta a ela — versão do APK.
//
// Existe em arquivo próprio porque a web precisa de respostas diferentes (veja
// `endereco.web.ts`), e o Metro escolhe o arquivo pela plataforma na hora de
// empacotar: o que um pacote não importa, ele não carrega.

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

// A chave identifica o APLICATIVO instalado, não a pessoa — quem diz quem você
// é continua sendo o token de sessão.
export const API_KEY: string | undefined = process.env.EXPO_PUBLIC_API_KEY;

// Sem endereço, tudo cai num store em memória com dados de exemplo.
export const apiIsConfigured = Boolean(API_URL);
