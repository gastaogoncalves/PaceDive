import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner,
  Button,
  Card,
  Chip,
  EditarValor,
  EmptyState,
  Input,
  Loading,
  MapaDeTrajetos,
  Screen,
  SectionLabel,
  Txt,
  avisar,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { apagarLugar, atualizarLugar, buscarEndereco, criarLugar, getLugares, type EnderecoAchado } from '../data/api';
import { localizacaoExiste, ondeEstou } from '../data/localizacao';
import { RAIO_PADRAO, SEM_SETOR, SETORES, agruparPorSetor, simples, type Lugar } from '../lib/lugares';
import { radius, spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Seus lugares (Casa, Trabalho, Faculdade…): cada um guarda onde fica e a
// distância que conta como "cheguei". Com eles, o Contador fecha a medição
// sozinho ao chegar e junta as rotas em ida e volta.
//
// Onde fica: DIGITANDO o endereço ("fatec mogi das cruzes" — a busca sai do
// OpenStreetMap pelo servidor, `/api/lugares/buscar`) ou "onde estou agora"
// (GPS). O ponto escolhido aparece num mapinha antes de salvar.

// Exemplo de nome pra cada setor (o dono: "Minha casa", "Casa da namorada"…).
const EXEMPLO: Record<string, string> = {
  Casa: 'Ex.: Minha casa, Casa da namorada',
  Trabalho: 'Ex.: Fábrica, Escritório',
  Faculdade: 'Ex.: Fatec Mogi',
  Academia: 'Ex.: Smart Fit Poá',
  Estação: 'Ex.: Estação Estudantes',
};
const RAIOS = [
  { valor: '100', rotulo: '100 m' },
  { valor: '150', rotulo: '150 m' },
  { valor: '300', rotulo: '300 m' },
  { valor: '500', rotulo: '500 m' },
];

// `marcado`: a pessoa tocou no mapa (o ponto é dela, não do buscador);
// `aproximado`: o buscador só achou a rua, não o número.
type Escolhido = { lat: number; lng: number; endereco: string | null; rotulo: string; aproximado?: boolean; marcado?: boolean };

const comoTexto = (e: EnderecoAchado) => [e.nome, e.detalhe].filter(Boolean).join(' · ').slice(0, 200);

export function LugaresScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: lugares, setData, primeiraCarga, error, clearError, reload } = useResource<Lugar[]>(getLugares, []);
  const [nome, setNome] = useState('');
  const [setor, setSetor] = useState('');
  const [setorProprio, setSetorProprio] = useState(false);
  const [raio, setRaio] = useState(String(RAIO_PADRAO));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<Lugar | null>(null);
  // Mudando o endereço de um lugar que já existe (em vez de criar um).
  const [movendo, setMovendo] = useState<Lugar | null>(null);

  // ------------------------------------------------ busca de endereço
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<EnderecoAchado[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [escolhido, setEscolhido] = useState<Escolhido | null>(null);
  const [localizando, setLocalizando] = useState(false);
  const [perto, setPerto] = useState<{ lat: number; lng: number } | null>(null);
  const pedido = useRef(0);
  const pediuPerto = useRef(false);

  // Sem GPS ainda, puxa a busca pra perto dos lugares que já existem.
  const foco = perto ?? (lugares[0] ? { lat: lugares[0].lat, lng: lugares[0].lng } : null);

  useEffect(() => {
    const q = busca.trim();
    if (q.length < 3 || (escolhido && escolhido.rotulo === q)) {
      setResultados([]);
      setBuscando(false);
      return;
    }
    // Espera a pessoa parar de digitar (e não pede a cada letra).
    const meu = ++pedido.current;
    setBuscando(true);
    const t = setTimeout(() => {
      buscarEndereco(q, foco)
        .then((r) => meu === pedido.current && setResultados(r))
        .catch(() => meu === pedido.current && setResultados([]))
        .finally(() => meu === pedido.current && setBuscando(false));
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  function aoFocarBusca() {
    // Uma vez: onde você está, pra "fatec" achar a daqui e não a de outra cidade.
    if (pediuPerto.current || !localizacaoExiste) return;
    pediuPerto.current = true;
    ondeEstou()
      .then((p) => p && setPerto({ lat: p.lat, lng: p.lng }))
      .catch(() => {});
  }

  function escolher(e: EnderecoAchado) {
    setEscolhido({ lat: e.lat, lng: e.lng, endereco: comoTexto(e), rotulo: e.nome, aproximado: e.aproximado });
    setBusca(e.nome);
    setResultados([]);
    if (!nome.trim() && !movendo) setNome(e.nome.slice(0, 40));
  }

  async function usarOndeEstou() {
    setErro(null);
    setLocalizando(true);
    try {
      const p = await ondeEstou();
      if (!p) throw new Error('Não consegui sua localização. Libere a localização pro PaceDive e tente de novo.');
      setPerto({ lat: p.lat, lng: p.lng });
      setEscolhido({ lat: p.lat, lng: p.lng, endereco: null, rotulo: 'Onde você está agora' });
      setBusca('');
      setResultados([]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui sua localização.');
    } finally {
      setLocalizando(false);
    }
  }

  function limpar() {
    setNome('');
    setSetor('');
    setSetorProprio(false);
    setBusca('');
    setResultados([]);
    setEscolhido(null);
    setMovendo(null);
  }

  async function salvar() {
    setErro(null);
    if (!escolhido) return setErro('Escolha onde fica: digite o endereço ou use onde você está.');
    // Sem nome, o primeiro lugar do setor leva o nome dele ("Casa").
    const nomeFinal = nome.trim() || (setor.trim() && !lugares.some((l) => simples(l.nome) === simples(setor)) ? setor.trim() : '');
    if (!movendo && !nomeFinal) return setErro('Dê um nome pro lugar (ex.: Minha casa).');
    setSalvando(true);
    try {
      const onde = { lat: escolhido.lat, lng: escolhido.lng, endereco: escolhido.endereco };
      if (movendo) {
        const novo = await atualizarLugar(movendo.id, onde);
        setData(lugares.map((x) => (x.id === movendo.id ? novo : x)));
        avisar(`${movendo.nome} mudou de lugar`);
      } else {
        const novo = await criarLugar({ nome: nomeFinal, raio: Number(raio), setor: setor.trim() || null, ...onde });
        setData([...lugares, novo]);
        avisar(`${novo.nome} salvo`);
      }
      limpar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setSalvando(false);
    }
  }

  const campos = (l: Lugar): CampoEdicao[] => [
    { chave: 'nome', rotulo: 'Nome', valor: l.nome },
    {
      chave: 'setor',
      rotulo: 'Setor',
      valor: grupos.find((g) => g.lugares.some((x) => x.id === l.id))?.setor ?? '',
      opcoes: setoresConhecidos.map((x) => ({ valor: x, rotulo: x })),
      opcional: true,
    },
    { chave: 'raio', rotulo: 'Chegou quando estiver a menos de', valor: String(l.raio), opcoes: RAIOS },
  ];

  async function salvarEdicao(v: Record<string, string>) {
    if (!editando) return;
    const novo = await atualizarLugar(editando.id, { nome: v.nome.trim(), raio: Number(v.raio), setor: v.setor || null });
    setData(lugares.map((x) => (x.id === editando.id ? novo : x)));
    setEditando(null);
  }

  if (primeiraCarga) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const grupos = agruparPorSetor(lugares);
  // Os de sempre + os que você criou (Outros não é escolha: é "sem setor").
  const setoresConhecidos = [
    ...SETORES,
    ...grupos.map((g) => g.setor).filter((x) => x !== SEM_SETOR && !SETORES.some((y) => simples(y) === simples(x))),
  ];

  return (
    <>
      <Screen onRefresh={reload}>
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}
        {erro && <Banner tone="danger" message={erro} onDismiss={() => setErro(null)} />}

        <Card>
          <View style={styles.cabecalho}>
            <Txt variant="subheading" style={styles.flexSo}>
              {movendo ? `Onde fica ${movendo.nome}` : 'Novo lugar'}
            </Txt>
            {movendo && (
              <Pressable onPress={limpar} hitSlop={8} accessibilityRole="button">
                <Txt variant="callout" color={colors.primaryText}>
                  Cancelar
                </Txt>
              </Pressable>
            )}
          </View>

          {!movendo && (
            <>
              {/* Primeiro o SETOR (Casa, Trabalho…), depois qual é (Minha casa). */}
              <Txt variant="caption" color={colors.onSurfaceVariant} style={{ marginTop: spacing.md }}>
                Setor
              </Txt>
              <View style={styles.chips}>
                {setoresConhecidos.map((x) => (
                  <Chip
                    key={x}
                    label={x}
                    selected={!setorProprio && simples(setor) === simples(x)}
                    onPress={() => {
                      setSetorProprio(false);
                      setSetor(simples(setor) === simples(x) ? '' : x);
                    }}
                  />
                ))}
                <Chip
                  label="Outro…"
                  selected={setorProprio}
                  onPress={() => {
                    setSetorProprio(!setorProprio);
                    setSetor('');
                  }}
                />
              </View>
              {setorProprio && (
                <>
                  <View style={{ height: spacing.sm }} />
                  <Input label="Nome do setor" placeholder="Ex.: Mercado, Igreja" value={setor} onChangeText={setSetor} maxLength={24} />
                </>
              )}
              <View style={{ height: spacing.md }} />
              <Input
                label={setor ? `Qual ${setor.toLowerCase()}?` : 'Nome'}
                placeholder={EXEMPLO[setor] ?? 'Ex.: Padaria do bairro'}
                value={nome}
                onChangeText={setNome}
                maxLength={40}
              />
            </>
          )}

          <View style={{ height: spacing.md }} />
          <Input
            label="Onde fica"
            placeholder="Digite o endereço ou o nome (ex.: Fatec Mogi das Cruzes)"
            value={busca}
            onChangeText={(t) => {
              setBusca(t);
              if (escolhido && t !== escolhido.rotulo) setEscolhido(null);
            }}
            onFocus={aoFocarBusca}
            maxLength={100}
            autoCorrect={false}
            returnKeyType="search"
          />

          {/* Os endereços que batem com o que foi digitado. */}
          {(buscando || resultados.length > 0 || (busca.trim().length >= 3 && !escolhido)) && (
            <View style={styles.resultados}>
              {buscando && resultados.length === 0 ? (
                <View style={styles.resultado}>
                  <ActivityIndicator size="small" color={colors.onSurfaceMuted} />
                  <Txt variant="callout" color={colors.onSurfaceMuted}>
                    Procurando…
                  </Txt>
                </View>
              ) : resultados.length === 0 ? (
                <View style={styles.resultado}>
                  <Txt variant="callout" color={colors.onSurfaceMuted}>
                    Não achei. Tente com a cidade (ex.: "rua tal, 100, mogi").
                  </Txt>
                </View>
              ) : (
                resultados.map((r, i) => (
                  <Pressable
                    key={`${r.lat},${r.lng},${i}`}
                    onPress={() => escolher(r)}
                    style={({ pressed }) => [styles.resultado, i > 0 && styles.divisor, pressed && { backgroundColor: colors.surfaceHigh }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.nome}, ${r.detalhe}`}
                  >
                    <Ionicons name="location-outline" size={18} color={colors.onSurfaceVariant} />
                    <View style={styles.flexSo}>
                      <Txt variant="body" numberOfLines={1}>
                        {r.nome}
                      </Txt>
                      {!!r.detalhe && (
                        <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={2}>
                          {r.detalhe}
                        </Txt>
                      )}
                    </View>
                  </Pressable>
                ))
              )}
            </View>
          )}

          {localizacaoExiste && !escolhido && (
            <Button
              label="Usar onde estou agora"
              icon="navigate-outline"
              variant="ghost"
              full
              loading={localizando}
              onPress={usarOndeEstou}
            />
          )}

          {/* O ponto escolhido, num mapa de verdade, pra conferir antes de salvar. */}
          {escolhido && (
            <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
              {/* Tocar no mapa acerta o ponto (a rua inteira não diz qual é a
                  casa — dono, 04/10). Escolher outro endereço reenquadra. */}
              <MapaDeTrajetos
                key={`${escolhido.rotulo}|${escolhido.endereco ?? ''}`}
                trajetos={[]}
                marcadores={[{ ponto: [escolhido.lat, escolhido.lng], nome: escolhido.rotulo }]}
                altura={escolhido.aproximado || escolhido.marcado ? 220 : 170}
                aoTocar={([lat, lng]) => setEscolhido((x) => x && { ...x, lat, lng, aproximado: false, marcado: true })}
              />
              <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={2}>
                {escolhido.endereco ?? escolhido.rotulo}
              </Txt>
              {(escolhido.aproximado || escolhido.marcado) && (
                <View style={styles.dicaDoMapa}>
                  <Ionicons
                    name={escolhido.marcado ? 'checkmark-circle' : 'hand-left-outline'}
                    size={16}
                    color={escolhido.marcado ? colors.success : colors.onSurfaceVariant}
                  />
                  <Txt variant="caption" color={colors.onSurfaceVariant} style={styles.flexSo}>
                    {escolhido.marcado ? 'Ponto marcado por você' : 'O mapa só achou a rua: toque na casa certa'}
                  </Txt>
                </View>
              )}
            </View>
          )}

          {!movendo && (
            <>
              <Txt variant="caption" color={colors.onSurfaceVariant} style={{ marginTop: spacing.md }}>
                Conta como "cheguei" a menos de
              </Txt>
              <View style={styles.chips}>
                {RAIOS.map((r) => (
                  <Chip key={r.valor} label={r.rotulo} selected={raio === r.valor} onPress={() => setRaio(r.valor)} />
                ))}
              </View>
            </>
          )}
          <View style={{ height: spacing.lg }} />
          <Button
            label={movendo ? 'Mudar pra cá' : 'Salvar lugar'}
            icon="checkmark"
            full
            loading={salvando}
            disabled={!escolhido || (!movendo && !nome.trim() && !setor.trim())}
            onPress={salvar}
          />
        </Card>

        <SectionLabel>Seus lugares</SectionLabel>
        {lugares.length === 0 ? (
          <Card>
            <EmptyState
              icon="location-outline"
              title="Nenhum lugar ainda"
              body="Salve sua casa, o trabalho e a faculdade. Aí o Contador para sozinho quando você chega."
            />
          </Card>
        ) : (
          <Card padded={false}>
            {grupos.map((g, gi) => (
              <View key={g.setor} style={gi > 0 && styles.divisor}>
                <Txt variant="overline" color={colors.onSurfaceMuted} style={styles.setor} accessibilityRole="header">
                  {g.setor}
                </Txt>
                {g.lugares.map((l) => (
                  <View key={l.id} style={styles.linha}>
                    <Pressable
                      style={styles.flex}
                      onPress={() => setEditando(l)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${l.nome}`}
                    >
                      <Txt variant="body">{l.nome}</Txt>
                      <Txt variant="caption" color={colors.onSurfaceMuted} numberOfLines={2}>
                        {l.endereco ? `${l.endereco} · ` : ''}chega a menos de {l.raio} m
                      </Txt>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setMovendo(l);
                        setEscolhido(null);
                        setBusca('');
                      }}
                      style={styles.acao}
                      accessibilityRole="button"
                      accessibilityLabel={`Mudar onde fica ${l.nome}`}
                    >
                      <Ionicons name="map-outline" size={20} color={colors.onSurfaceVariant} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ))}
          </Card>
        )}
      </Screen>

      <EditarValor
        key={editando ? `l${editando.id}` : 'fechado'}
        titulo="Editar lugar"
        campos={editando ? campos(editando) : null}
        onFechar={() => setEditando(null)}
        onSalvar={salvarEdicao}
        onExcluir={
          editando
            ? async () => {
                await apagarLugar(editando.id);
                setData(lugares.filter((x) => x.id !== editando.id));
                setEditando(null);
              }
            : undefined
        }
        rotuloExcluir="Apagar lugar"
      />
    </>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    flex: { flex: 1, paddingVertical: spacing.md },
    flexSo: { flex: 1 },
    dicaDoMapa: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    cabecalho: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    resultados: { marginTop: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceLow, overflow: 'hidden' },
    resultado: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: touch.min },
    linha: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, minHeight: touch.min + spacing.md },
    setor: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    acao: { width: touch.min + 8, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  });
