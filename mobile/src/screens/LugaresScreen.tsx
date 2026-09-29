import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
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
  Screen,
  SectionLabel,
  Txt,
  avisar,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { apagarLugar, atualizarLugar, criarLugar, getLugares } from '../data/api';
import { localizacaoExiste, ondeEstou } from '../data/localizacao';
import { RAIO_PADRAO, type Lugar } from '../lib/lugares';
import { spacing, touch, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

// Seus lugares (Casa, Trabalho, Faculdade…): cada um guarda onde fica e a
// distância que conta como "cheguei". Com eles, o Contador fecha a medição
// sozinho ao chegar e junta as rotas em ida e volta.
//
// A posição sai do GPS ("estou aqui agora") — por isso salvar um lugar pede
// estar nele. Sem GPS (APK antigo), a tela diz o que falta.

const SUGESTOES = ['Casa', 'Trabalho', 'Faculdade', 'Academia', 'Estação'];
const RAIOS = [
  { valor: '100', rotulo: '100 m' },
  { valor: '150', rotulo: '150 m' },
  { valor: '300', rotulo: '300 m' },
  { valor: '500', rotulo: '500 m' },
];

export function LugaresScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { data: lugares, setData, primeiraCarga, error, clearError, reload } = useResource<Lugar[]>(getLugares, []);
  const [nome, setNome] = useState('');
  const [raio, setRaio] = useState(String(RAIO_PADRAO));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<Lugar | null>(null);

  async function salvarAqui() {
    setErro(null);
    if (!nome.trim()) return setErro('Dê um nome pro lugar.');
    setSalvando(true);
    try {
      const p = await ondeEstou();
      if (!p) throw new Error('Não consegui sua localização. Libere a localização pro PaceDive e tente de novo.');
      const novo = await criarLugar({ nome: nome.trim(), lat: p.lat, lng: p.lng, raio: Number(raio) });
      setData([...lugares, novo]);
      setNome('');
      avisar(`${novo.nome} salvo`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setSalvando(false);
    }
  }

  async function moverPraCa(l: Lugar) {
    try {
      const p = await ondeEstou();
      if (!p) throw new Error('Não consegui sua localização.');
      const novo = await atualizarLugar(l.id, { lat: p.lat, lng: p.lng });
      setData(lugares.map((x) => (x.id === l.id ? novo : x)));
      avisar(`${l.nome} agora é aqui`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui mudar.');
    }
  }

  const campos = (l: Lugar): CampoEdicao[] => [
    { chave: 'nome', rotulo: 'Nome', valor: l.nome },
    { chave: 'raio', rotulo: 'Chegou quando estiver a menos de', valor: String(l.raio), opcoes: RAIOS },
  ];

  async function salvarEdicao(v: Record<string, string>) {
    if (!editando) return;
    const novo = await atualizarLugar(editando.id, { nome: v.nome.trim(), raio: Number(v.raio) });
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

  const usados = new Set(lugares.map((l) => l.nome.trim().toLowerCase()));

  return (
    <>
      <Screen onRefresh={reload}>
        {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}
        {!localizacaoExiste && (
          <Banner
            tone="warning"
            message={
              Platform.OS === 'android'
                ? 'Pra salvar lugares e o Contador fechar sozinho, instale o APK novo (ele traz o GPS).'
                : 'Este navegador não deu acesso à localização.'
            }
          />
        )}
        {erro && <Banner tone="danger" message={erro} onDismiss={() => setErro(null)} />}

        <Card>
          <Txt variant="subheading">Salvar onde estou agora</Txt>
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            Esteja no lugar ao salvar: a posição sai do GPS.
          </Txt>
          <View style={{ height: spacing.md }} />
          <Input label="Nome" placeholder="Ex.: Casa" value={nome} onChangeText={setNome} maxLength={40} />
          <View style={styles.chips}>
            {SUGESTOES.filter((s) => !usados.has(s.toLowerCase())).map((s) => (
              <Chip key={s} label={s} selected={nome === s} onPress={() => setNome(s)} />
            ))}
          </View>
          <Txt variant="caption" color={colors.onSurfaceVariant} style={{ marginTop: spacing.md }}>
            Conta como "cheguei" a menos de
          </Txt>
          <View style={styles.chips}>
            {RAIOS.map((r) => (
              <Chip key={r.valor} label={r.rotulo} selected={raio === r.valor} onPress={() => setRaio(r.valor)} />
            ))}
          </View>
          <View style={{ height: spacing.lg }} />
          <Button
            label="Salvar aqui"
            icon="location-outline"
            full
            loading={salvando}
            disabled={!localizacaoExiste}
            onPress={salvarAqui}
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
            {lugares.map((l, i) => (
              <View key={l.id} style={[styles.linha, i > 0 && styles.divisor]}>
                <Pressable
                  style={styles.flex}
                  onPress={() => setEditando(l)}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${l.nome}`}
                >
                  <Txt variant="body">{l.nome}</Txt>
                  <Txt variant="caption" color={colors.onSurfaceMuted}>
                    chega a menos de {l.raio} m
                  </Txt>
                </Pressable>
                <Pressable
                  onPress={() => moverPraCa(l)}
                  style={styles.acao}
                  accessibilityRole="button"
                  accessibilityLabel={`${l.nome} é onde estou agora`}
                  disabled={!localizacaoExiste}
                >
                  <Ionicons name="locate-outline" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
              </View>
            ))}
          </Card>
        )}
        {lugares.length > 0 && (
          <Txt variant="caption" color={colors.onSurfaceMuted}>
            Toque num lugar pra renomear ou mudar a distância. O alvo atualiza a posição pra onde você está.
          </Txt>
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
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    linha: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, minHeight: touch.min + spacing.md },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
    acao: { width: touch.min + 8, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  });
