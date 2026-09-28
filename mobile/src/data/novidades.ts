import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getNovidadesDeAmigos } from './api';
import { chave, gravar, ler } from './cofre';
import { avisarNaBarra } from './avisoNaBarra';

// A bolinha de "tem novidade" nos amigos: pedido de amizade esperando você ou
// mensagem que você ainda não abriu. Sem notificação ainda, é assim que um
// pedido feito do celular de outra pessoa aparece no seu.
//
// Um estado só pro app inteiro (cada avatar do cabeçalho lê o mesmo), que
// pergunta ao servidor de minuto em minuto enquanto o app está aberto, e na
// hora em que ele volta pra frente.

export interface Novidades {
  pedidos: number;
  /** Amigos com mensagem que você não abriu. */
  conversas: number[];
  total: number;
}

const VAZIO: Novidades = { pedidos: 0, conversas: [], total: 0 };
const INTERVALO_MS = 60_000;
const CHAVE_VISTAS = chave('mensagensVistas');

let atual: Novidades = VAZIO;
// null = ainda não perguntou nenhuma vez (a primeira resposta não é "novidade":
// é o que já estava lá quando o app abriu).
let totalAnterior: number | null = null;
let ultimas: { perfilId: number; ultimoId: number }[] = [];
let vistas: Record<string, number> | null = null;
const ouvintes = new Set<(n: Novidades) => void>();

async function carregarVistas(): Promise<Record<string, number>> {
  if (vistas) return vistas;
  try {
    vistas = JSON.parse((await ler(CHAVE_VISTAS)) ?? '{}') as Record<string, number>;
  } catch {
    vistas = {};
  }
  return vistas;
}

function publicar(pedidos: number) {
  const v = vistas ?? {};
  const conversas = ultimas.filter((m) => m.ultimoId > (v[m.perfilId] ?? 0)).map((m) => m.perfilId);
  atual = { pedidos, conversas, total: pedidos + conversas.length };
  // Chegou pedido ou mensagem desde a última olhada: a gota do "+1" sobe da
  // barra em cima da Home (os amigos moram no Perfil, que não é aba).
  if (totalAnterior !== null && atual.total > totalAnterior) avisarNaBarra('Home');
  totalAnterior = atual.total;
  ouvintes.forEach((f) => f(atual));
}

/** Pergunta de novo ao servidor. Falha (sem internet, sem tabela) não acende nada. */
export async function atualizarNovidades(): Promise<void> {
  try {
    const [n] = await Promise.all([getNovidadesDeAmigos(), carregarVistas()]);
    ultimas = n.mensagens;
    publicar(n.pedidos);
  } catch {
    // mantém o que já tinha
  }
}

/** A conversa foi aberta até a mensagem `ultimoId`: apaga a bolinha dela. */
export async function marcarConversaVista(perfilId: number, ultimoId: number): Promise<void> {
  const v = await carregarVistas();
  if ((v[perfilId] ?? 0) >= ultimoId) return;
  v[perfilId] = ultimoId;
  publicar(atual.pedidos);
  await gravar(CHAVE_VISTAS, JSON.stringify(v)).catch(() => {});
}

let relogio: ReturnType<typeof setInterval> | null = null;
let assinatura: { remove: () => void } | null = null;

function ligar() {
  atualizarNovidades();
  relogio = setInterval(atualizarNovidades, INTERVALO_MS);
  assinatura = AppState.addEventListener('change', (estado) => {
    if (estado === 'active') atualizarNovidades();
  });
}

function desligar() {
  if (relogio) clearInterval(relogio);
  assinatura?.remove();
  relogio = null;
  assinatura = null;
}

export function useNovidades(): Novidades {
  const [n, setN] = useState(atual);
  useEffect(() => {
    ouvintes.add(setN);
    if (ouvintes.size === 1) ligar();
    setN(atual);
    return () => {
      ouvintes.delete(setN);
      if (ouvintes.size === 0) desligar();
    };
  }, []);
  return n;
}
