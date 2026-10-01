import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { radius, spacing, touch, type as tipografia, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { filtrarLugares, simples, type Lugar } from '../lib/lugares';
import type { EnderecoAchado } from '../data/api';

// Campo de lugar do Contador ("De onde?", "Pra onde?"): digita e os lugares
// salvos aparecem logo embaixo, como sugestões (pedido do dono). Sem digitar,
// mostra todos, por setor. Nome que não é lugar salvo também vale.
// Com `buscarEndereco`, a partir de 3 letras também vêm endereços de verdade
// (rua, empresa, faculdade — a mesma busca de "Seus lugares").

const MAXIMO = 7;

/** Endereços já buscados nesta sessão do app (texto simplificado → achados). */
const LEMBRADOS = new Map<string, EnderecoAchado[]>();

export function CampoComSugestoes({
  rotulo,
  valor,
  lugares,
  outros = [],
  aoEscolher,
  aoAbrirLugares,
  buscarEndereco,
  aoEscolherEndereco,
  foco = false,
}: {
  rotulo: string;
  /** O lugar já escolhido ('' = nenhum). */
  valor: string;
  lugares: Lugar[];
  /** Nomes já usados em medições que não são lugares salvos. */
  outros?: string[];
  aoEscolher: (nome: string) => void;
  aoAbrirLugares?: () => void;
  buscarEndereco?: (q: string) => Promise<EnderecoAchado[]>;
  /** Escolheu um endereço: quem chama salva como lugar e devolve o nome. */
  aoEscolherEndereco?: (e: EnderecoAchado) => Promise<string>;
  /** Já abre com o teclado (o passo acabou de aparecer). */
  foco?: boolean;
}) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const ref = useRef<TextInput>(null);
  const [texto, setTexto] = useState(valor);
  const [aberto, setAberto] = useState(false);

  const opcoes = useMemo(() => {
    const salvos = filtrarLugares(lugares, texto).flatMap((g) => g.lugares.map((l) => ({ nome: l.nome, setor: g.setor })));
    const t = simples(texto);
    const soltos = outros
      .filter((n) => !lugares.some((l) => simples(l.nome) === simples(n)) && (!t || simples(n).includes(t)))
      .map((nome) => ({ nome, setor: '' }));
    return [...salvos, ...soltos].slice(0, MAXIMO);
  }, [lugares, outros, texto]);
  const digitado = texto.trim();

  // Endereços (2.51.2, dono: "demora MUITO"):
  // - espera só 250 ms parado;
  // - o que já foi buscado volta na hora (`LEMBRADOS`, vale pro app todo);
  // - resposta de uma busca anterior ainda serve, desde que seja mais nova
  //   que a que está na tela — antes, quem digitava devagar descartava toda
  //   resposta que chegava e nunca via nada;
  // - a lista anterior fica na tela enquanto a nova não chega.
  const [enderecos, setEnderecos] = useState<EnderecoAchado[]>([]);
  // O estado da busca aparece numa linha só (buscando / nada achado / falhou):
  // sem ela, busca vazia e busca quebrada pareciam a mesma coisa.
  const [busca, setBusca] = useState<{ estado: 'parado' | 'buscando' | 'nada' | 'erro'; erro?: string }>({ estado: 'parado' });
  const pedidos = useRef({ ultimo: 0, mostrado: 0 });
  const enderecosNaTela = useRef(false);
  enderecosNaTela.current = enderecos.length > 0;
  useEffect(() => {
    const q = digitado;
    const chave = simples(q);
    if (!buscarEndereco || !aberto || q.length < 3 || chave === simples(valor)) {
      setEnderecos([]);
      setBusca({ estado: 'parado' });
      return;
    }
    const meu = ++pedidos.current.ultimo;
    const mostrar = (r: EnderecoAchado[]) => {
      if (meu < pedidos.current.mostrado) return;
      pedidos.current.mostrado = meu;
      setEnderecos(r.slice(0, 4));
      setBusca({ estado: r.length || meu < pedidos.current.ultimo ? 'parado' : 'nada' });
    };
    const lembrado = LEMBRADOS.get(chave);
    if (lembrado) {
      mostrar(lembrado);
      return;
    }
    setBusca((b) => (b.estado === 'parado' && enderecosNaTela.current ? b : { estado: 'buscando' }));
    const t = setTimeout(() => {
      buscarEndereco(q)
        .then((r) => {
          if (r.length) LEMBRADOS.set(chave, r);
          mostrar(r);
        })
        .catch((e: unknown) => {
          if (meu < pedidos.current.mostrado || meu < pedidos.current.ultimo) return;
          pedidos.current.mostrado = meu;
          setEnderecos([]);
          setBusca({ estado: 'erro', erro: e instanceof Error ? e.message : undefined });
        });
    }, 250);
    return () => clearTimeout(t);
  }, [buscarEndereco, aberto, digitado, valor]);
  // Tocar no campo já "acorda" o servidor (o 1º pedido depois de um tempo
  // parado é o mais lento); a resposta não importa.
  const acordado = useRef(false);
  const acordar = () => {
    if (!buscarEndereco || acordado.current) return;
    acordado.current = true;
    buscarEndereco('').catch(() => {});
  };

  const podeUsar = digitado.length > 0 && !opcoes.some((o) => simples(o.nome) === simples(digitado));

  const escolherEndereco = async (e: EnderecoAchado) => {
    setAberto(false);
    ref.current?.blur();
    setTexto(e.nome);
    const nome = aoEscolherEndereco ? await aoEscolherEndereco(e).catch(() => e.nome) : e.nome;
    setTexto(nome);
    aoEscolher(nome);
  };

  const escolher = (nome: string) => {
    setTexto(nome);
    setAberto(false);
    ref.current?.blur();
    aoEscolher(nome);
  };

  return (
    <View>
      <View style={[s.campo, aberto && s.campoAberto]}>
        <Txt variant="caption" color={colors.onSurfaceMuted}>
          {rotulo}
        </Txt>
        <TextInput
          ref={ref}
          value={texto}
          onChangeText={setTexto}
          onFocus={() => {
            setAberto(true);
            acordar();
            // Tocar num lugar já escolhido: o texto sai pra mostrar todos.
            if (valor && texto === valor) setTexto('');
          }}
          onBlur={() => {
            // Fechar sem escolher volta ao que estava.
            setTimeout(() => setAberto(false), 150);
            if (!texto.trim()) setTexto(valor);
          }}
          onSubmitEditing={() => digitado && escolher(opcoes[0]?.nome ?? digitado)}
          autoFocus={foco}
          placeholder="Casa, trabalho, academia…"
          placeholderTextColor={colors.onSurfaceMuted}
          autoCorrect={false}
          maxLength={40}
          returnKeyType="done"
          style={[s.entrada, { color: colors.onSurface }]}
          accessibilityLabel={rotulo}
        />
      </View>

      {aberto && (
        <View style={s.lista}>
          {opcoes.map((o) => (
            <Pressable
              key={o.nome}
              onPress={() => escolher(o.nome)}
              style={({ pressed }) => [s.opcao, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
            >
              <Ionicons name="location-outline" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="body" style={s.flex} numberOfLines={1}>
                {o.nome}
              </Txt>
              {!!o.setor && simples(o.setor) !== simples(o.nome) && (
                <Txt variant="caption" color={colors.onSurfaceMuted}>
                  {o.setor}
                </Txt>
              )}
            </Pressable>
          ))}
          {enderecos.map((e) => (
            <Pressable
              key={`${e.lat},${e.lng}`}
              onPress={() => escolherEndereco(e)}
              style={({ pressed }) => [s.opcao, s.endereco, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
              accessibilityLabel={`${e.nome}, ${e.detalhe}`}
            >
              <Ionicons name="map-outline" size={18} color={colors.onSurfaceVariant} />
              <View style={s.flex}>
                <Txt variant="body" numberOfLines={1}>
                  {e.nome}
                </Txt>
                {!!e.detalhe && (
                  <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={1}>
                    {e.detalhe}
                  </Txt>
                )}
              </View>
            </Pressable>
          ))}
          {busca.estado !== 'parado' && (
            <View style={[s.opcao, s.endereco]} accessibilityLiveRegion="polite">
              <Ionicons
                name={busca.estado === 'erro' ? 'cloud-offline-outline' : 'map-outline'}
                size={18}
                color={colors.onSurfaceMuted}
              />
              <Txt variant="caption" color={colors.onSurfaceMuted} style={s.flex} numberOfLines={2}>
                {busca.estado === 'buscando'
                  ? 'Buscando endereços…'
                  : busca.estado === 'nada'
                    ? 'Nenhum endereço encontrado'
                    : busca.erro || 'Não consegui buscar endereços'}
              </Txt>
            </View>
          )}
          {podeUsar && (
            <Pressable
              onPress={() => escolher(digitado)}
              style={({ pressed }) => [s.opcao, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
            >
              <Ionicons name="create-outline" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="body" style={s.flex} numberOfLines={1}>
                Usar "{digitado}"
              </Txt>
            </Pressable>
          )}
          {aoAbrirLugares && (
            <Pressable
              onPress={aoAbrirLugares}
              style={({ pressed }) => [s.opcao, s.rodape, pressed && { backgroundColor: colors.surfaceHigh }]}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color={colors.onSurfaceVariant} />
              <Txt variant="body" style={s.flex} color={colors.onSurfaceVariant}>
                Seus lugares
              </Txt>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1 },
    campo: {
      backgroundColor: colors.surfaceHigh,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      minHeight: touch.min + 12,
    },
    campoAberto: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    entrada: { ...tipografia.bodyMedium, paddingVertical: spacing.xs, outlineStyle: 'none' } as object,
    lista: {
      backgroundColor: colors.surfaceHigh,
      borderBottomLeftRadius: radius.md,
      borderBottomRightRadius: radius.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.outlineVariant,
      paddingVertical: spacing.xs,
    },
    opcao: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min,
      paddingHorizontal: spacing.md,
    },
    endereco: { paddingVertical: spacing.xs },
    rodape: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  });
