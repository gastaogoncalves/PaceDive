// O que a tela mostra quando a API recusa algo. Antes saía cru — "Erro 400 da
// API: {"error":"a senha não pode conter o nome do perfil"}" — e o dono pediu
// frases de gente. Aqui: o recado do servidor vira frase (maiúscula, ponto),
// os poucos recados técnicos ganham tradução, e status sem recado ganha uma
// frase pelo tipo. Número de erro e JSON nunca chegam na tela.

/** Recados do servidor que não são frases pra mostrar. */
const TRADUCOES: Record<string, string> = {
  'not found': 'Não encontrei isso. Talvez já tenha sido apagado.',
  'erro interno': 'O servidor teve um problema. Tente de novo em instantes.',
  'json inválido no corpo da requisição': 'O app mandou algo que o servidor não entendeu. Atualize o app e tente de novo.',
  'o corpo da requisição precisa ser um objeto json': 'O app mandou algo que o servidor não entendeu. Atualize o app e tente de novo.',
  'nada pra mudar': 'Nada mudou, então não tinha o que salvar.',
};

// Os validadores do servidor citam o campo pelo nome de código ("amount é
// obrigatório"). Na tela, o nome de gente; campo desconhecido vira "Um campo".
const CAMPOS: Record<string, string> = {
  accentColor: 'A cor', app: 'O app', appliedAt: 'A data', atual: 'A senha atual', avatarUri: 'A foto',
  bought: 'O comprado', brand: 'A marca', category: 'A categoria', chave: 'A chave', checked: 'O marcado',
  cnpj: 'O CNPJ', codigo: 'O código', color: 'A cor', data: 'A data', date: 'A data', day: 'O dia',
  desc: 'A descrição', description: 'A descrição', desde: 'A data de início', displayName: 'O nome',
  done: 'O feito', estabelecimento: 'O estabelecimento', exerciseId: 'O exercício', idToken: 'O login do Google',
  institution: 'A instituição', label: 'O nome', name: 'O nome', note: 'A nota', nova: 'A senha nova',
  password: 'A senha', product: 'O produto', rate: 'A taxa', reps: 'As repetições', time: 'O horário',
  title: 'O título', type: 'O tipo', unit: 'A unidade', url: 'O link', amount: 'O valor', value: 'O valor',
};

/** "amount é obrigatório" → "O valor é obrigatório"; "id inválido: 12" → não encontrado. */
function humanizar(recado: string): string {
  if (/^id inválido/i.test(recado)) return 'Não encontrei isso. Talvez já tenha sido apagado.';
  const m = recado.match(/^([A-Za-z_.]+) (é obrigatóri[oa]|precisa .+|inválid[oa].*)$/);
  if (!m) return recado;
  const [, campo, resto] = m;
  // Palavra comum em português ("setor inválido") fica como está.
  if (!CAMPOS[campo] && /^[a-zà-ú]+$/.test(campo) && !/[A-Z_.]/.test(campo) && campo.length > 2 && !/^(id|url)$/.test(campo)) {
    return recado;
  }
  const nome = CAMPOS[campo] ?? 'Um dos campos';
  return `${nome} ${resto}`;
}

const POR_STATUS: Record<number, string> = {
  400: 'Algo no que você preencheu não está certo. Confira e tente de novo.',
  401: 'Faça login para continuar.',
  403: 'Você não tem acesso a isso.',
  404: 'Não encontrei isso. Talvez já tenha sido apagado.',
  409: 'Isso já existe.',
  413: 'Isso ficou grande demais pra enviar.',
  429: 'Muitas tentativas. Espere um pouco e tente de novo.',
  503: 'Essa função ainda não está pronta no servidor.',
};

/** Frase: primeira letra maiúscula e ponto no fim. */
export function comoFrase(texto: string): string {
  const t = texto.trim();
  if (!t) return t;
  const f = t[0].toUpperCase() + t.slice(1);
  return /[.!?…]$/.test(f) ? f : `${f}.`;
}

/** O recado que o servidor escreveu (`{ error: "..." }`), se veio um. */
export function recadoDoServidor(corpo: string): string | null {
  try {
    const erro = (JSON.parse(corpo) as { error?: unknown }).error;
    return typeof erro === 'string' && erro.trim() ? erro.trim() : null;
  } catch {
    return null;
  }
}

/** A frase pra tela a partir da resposta com erro. */
export function mensagemDeErro(status: number, corpo: string): string {
  const recado = recadoDoServidor(corpo);
  if (recado) {
    const traduzido = TRADUCOES[recado.toLowerCase().replace(/\.$/, '')];
    if (traduzido) return traduzido;
    // 5xx com recado técnico não vai pra tela; 4xx é sempre recado pra gente.
    if (status < 500 || status === 503) return comoFrase(humanizar(recado));
  }
  if (POR_STATUS[status]) return POR_STATUS[status];
  if (status >= 500) return 'O servidor teve um problema. Tente de novo em instantes.';
  return 'Não deu certo. Tente de novo.';
}

/**
 * Falha antes de ter resposta (sem internet, Wi-Fi sem rede, servidor fora).
 * Cada lugar escreve de um jeito — o Android mandou "fetch failed:
 * java.net.UnknownHostException: Unable to resolve host …" direto pra tela do
 * dono. Por isso olha o texto, não o tipo do erro.
 */
export function ehFalhaDeRede(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  return /network request failed|failed to fetch|fetch failed|networkerror|unknownhost|unable to resolve host|no address associated|sockettimeout|timed? ?out|econn|enotfound|connection (refused|reset|abort)|java\.net\.|ssl|cleartext|internet/i.test(
    e.message,
  );
}

/** A frase pra QUALQUER erro que chegue na tela (de rede ou não). */
export function textoDoErro(e: unknown, reserva = 'Não deu certo. Tente de novo.'): string {
  if (ehFalhaDeRede(e)) return SEM_CONEXAO;
  if (e instanceof Error && e.message) {
    // Recado técnico cru (inglês, classe Java, JSON) não vai pra tela.
    if (/[{}]|java\.|exception|undefined|null is not|cannot read/i.test(e.message)) return reserva;
    return e.message;
  }
  return reserva;
}

export const SEM_CONEXAO = 'Sem conexão com o servidor. Confira a internet e tente de novo.';
