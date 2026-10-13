import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { Txt } from './Txt';
import { spacing, useCores } from '../theme';
import { comAlfa } from '../theme/tonal';
import type { Paleta } from '../theme/paletas';
import type { Anel } from '../lib/aneisDaHome';

// Os quatro anéis da Home, do mesmo tamanho e na mesma linha: só ícone e
// número (sem rótulo — pedido do dono: menos texto). Tocar abre a aba.

const TAMANHO = 58;
const TRACO = 5;

const ICONE: Record<Anel['chave'], keyof typeof Ionicons.glyphMap> = {
  tarefas: 'checkbox-outline',
  treino: 'barbell-outline',
  agenda: 'calendar-outline',
  financeiro: 'wallet-outline',
};

const NOME: Record<Anel['chave'], string> = {
  tarefas: 'Tarefas de hoje',
  treino: 'Treinos da semana',
  agenda: 'Compromissos de hoje',
  financeiro: 'Gasto do que entrou no mês',
};

function corDoAnel(colors: Paleta, a: Anel): string {
  if (a.cor === 'gasto') return colors.gasto;
  if (a.cor === 'feito') return colors.success;
  return colors.primary;
}

export function AneisDaHome({ aneis, aoTocar }: { aneis: Anel[]; aoTocar: (a: Anel) => void }) {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(), []);
  const r = (TAMANHO - TRACO) / 2;
  const volta = 2 * Math.PI * r;

  return (
    <View style={styles.linha}>
      {aneis.map((a) => {
        const cor = corDoAnel(colors, a);
        return (
          <Pressable
            key={a.chave}
            onPress={() => aoTocar(a)}
            style={styles.anel}
            accessibilityRole="button"
            accessibilityLabel={`${NOME[a.chave]}: ${a.texto === '—' ? 'nada ainda' : a.texto}`}
          >
            <View style={styles.circulo}>
              <Svg width={TAMANHO} height={TAMANHO} style={styles.svg}>
                <Circle cx={TAMANHO / 2} cy={TAMANHO / 2} r={r} stroke={comAlfa(cor, 0.16)} strokeWidth={TRACO} fill="none" />
                {a.fracao > 0 && (
                  <Circle
                    cx={TAMANHO / 2}
                    cy={TAMANHO / 2}
                    r={r}
                    stroke={cor}
                    strokeWidth={TRACO}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${volta * a.fracao} ${volta}`}
                    transform={`rotate(-90 ${TAMANHO / 2} ${TAMANHO / 2})`}
                  />
                )}
              </Svg>
              <Ionicons name={ICONE[a.chave]} size={20} color={colors.onSurfaceVariant} />
            </View>
            <Txt variant="subheading" numberOfLines={1}>
              {a.texto}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const criarEstilos = () =>
  StyleSheet.create({
    linha: { flexDirection: 'row' },
    anel: { flex: 1, alignItems: 'center', gap: spacing.xs + 2, minHeight: 48 },
    circulo: { width: TAMANHO, height: TAMANHO, alignItems: 'center', justifyContent: 'center' },
    svg: { position: 'absolute', top: 0, left: 0 },
  });
