// Onde a API mora — versão web.
//
// O site é servido pelo MESMO servidor da API (`/app`), então as chamadas vão
// para o próprio endereço, sem domínio na frente. Mesma origem também dispensa
// CORS: nenhum outro site consegue ler as respostas da API pelo navegador.
//
// E aqui NÃO vai a `x-api-key`, de propósito. Tudo que o navegador baixa é
// público — qualquer um lê o JavaScript de um site —, então uma chave
// embutida seria uma senha escrita na porta. A API aceita pedido sem chave
// quando ele traz uma sessão válida (ou é uma das rotas de login), e a sessão
// só sai de senha certa ou de conta Google conferida no servidor. O
// `publicarWeb` ainda confere o pacote pronto e recusa publicar se a chave
// aparecer nele.

export const API_URL = '';

export const API_KEY: string | undefined = undefined;

export const apiIsConfigured = true;
