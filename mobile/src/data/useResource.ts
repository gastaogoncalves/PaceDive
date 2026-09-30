import { useCallback, useEffect, useRef, useState } from 'react';
import { textoDoErro } from '../lib/mensagemDeErro';
import { limparCache } from './api';

interface Resource<T> {
  data: T;
  setData: (next: T) => void;
  loading: boolean;
  /**
   * Só a PRIMEIRA carga, quando ainda não há nada pra mostrar.
   *
   * `loading` volta a ser true em todo refetch — inclusive quando só mudou um
   * filtro, tipo o mês do Financeiro. Trocar a tela inteira por um spinner
   * nessa hora é o que fazia a troca de mês parecer travada: o conteúdo antigo
   * sumia pra depois voltar quase igual.
   */
  primeiraCarga: boolean;
  refreshing: boolean;
  error: string | null;
  clearError: () => void;
  reload: () => void;
  /** Aplica a mudança na tela na hora e desfaz se a API recusar. */
  mutate: (optimistic: (prev: T) => T, commit: () => Promise<unknown>) => Promise<void>;
}

// Toda tela repetia o mesmo useEffect + useState(loading) e engolia os erros.
// Aqui isso vive num lugar só, e a falha sempre vira uma mensagem visível.
export function useResource<T>(fetcher: () => Promise<T>, initial: T): Resource<T> {
  const [data, setDataState] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [jaCarregou, setJaCarregou] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Espelho síncrono do estado. O updater passado pro setState só roda no
  // próximo render, então capturar o snapshot lá dentro não serve pra desfazer:
  // na hora do rollback ele ainda poderia estar vazio.
  const latest = useRef<T>(initial);
  const setData = useCallback((next: T) => {
    latest.current = next;
    setDataState(next);
  }, []);

  // Só a busca mais recente pode escrever na tela.
  //
  // Sem isso, duas buscas em voo disputam: a antiga chega depois e sobrescreve
  // a nova (mostrando o mês errado), ou falha ao ser descartada e pinta um erro
  // que não é erro nenhum — foi assim que apareceu um "Fetch request has been
  // canceled" no Financeiro só por trocar de mês rápido.
  const corrida = useRef(0);

  const run = useCallback(
    async (isRefresh: boolean) => {
      const meu = ++corrida.current;
      isRefresh ? setRefreshing(true) : setLoading(true);
      try {
        const fresh = await fetcher();
        if (meu !== corrida.current) return; // já tem busca mais nova
        latest.current = fresh;
        setDataState(fresh);
        setError(null);
      } catch (e) {
        if (meu !== corrida.current) return; // falha de busca abandonada: não é erro do usuário
        setError(textoDoErro(e, 'Não consegui carregar os dados.'));
      } finally {
        if (meu === corrida.current) {
          isRefresh ? setRefreshing(false) : setLoading(false);
          setJaCarregou(true);
        }
      }
    },
    [fetcher],
  );

  useEffect(() => {
    run(false);
  }, [run]);

  const mutate = useCallback(
    async (optimistic: (prev: T) => T, commit: () => Promise<unknown>) => {
      const snapshot = latest.current;
      setData(optimistic(snapshot));
      try {
        await commit();
        setError(null);
      } catch (e) {
        setData(snapshot); // desfaz
        setError(textoDoErro(e, 'Não consegui salvar. Tente de novo.'));
      }
    },
    [setData],
  );

  // Identidade ESTÁVEL. Enquanto `reload` era recriado a cada render, qualquer
  // efeito que dependesse dele (um useFocusEffect, por exemplo) rodava de novo
  // em todo render e disparava outra busca — laço infinito, com o indicador de
  // carregamento girando pra sempre.
  // Puxar pra atualizar SEMPRE vai na rede. Ler do cache aqui seria o pior dos
  // mundos: o gesto existe justamente pra desconfiar do que está na tela.
  const reload = useCallback(() => {
    limparCache();
    return run(true);
  }, [run]);
  const clearError = useCallback(() => setError(null), []);

  return {
    data,
    setData,
    loading,
    primeiraCarga: loading && !jaCarregou,
    refreshing,
    error,
    clearError,
    reload,
    mutate,
  };
}
