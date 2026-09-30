import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from './Txt';
import { spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';
import { MOLA, SAIDA } from '../lib/movimento';
import { explicarProblema, problemaDaSenha } from '../lib/senha';

// Força da senha (criar perfil e trocar senha), aprovada na prévia do dono:
// 4 regras, cada uma cumprida acende 1 segmento da esquerda pra direita
// (360 ms, saída). Cor da barra pela pontuação: vermelho, laranja,
// verde-claro, verde — SEM amarelo (âmbar já foi recusado). A lista das
// regras ganha uma bolinha que fica verde com um "pop" (0,75 → 1, mola).
//
// Só informa: quem decide o mínimo é o servidor (8 caracteres). O que
// IMPEDE a senha (fácil demais, tem o seu nome) aparece numa linha vermelha
// enquanto você digita — antes só vinha depois, como "Erro 400 da API".

export const REGRAS_DA_SENHA: { rotulo: string; ok: (s: string) => boolean }[] = [
  { rotulo: '8 ou mais caracteres', ok: (s) => s.length >= 8 },
  { rotulo: 'Uma letra maiúscula', ok: (s) => /[A-ZÀ-Ý]/.test(s) },
  { rotulo: 'Um número', ok: (s) => /\d/.test(s) },
  { rotulo: 'Um símbolo', ok: (s) => /[^A-Za-zÀ-ÿ0-9\s]/.test(s) },
];
const NOMES = ['', 'Senha fraca', 'Senha razoável', 'Senha boa', 'Senha forte'];

/**
 * `espaco`: distância do campo de senha até a barra — o dono pediu o MESMO
 * espaço que fica entre a barra e o que vem embaixo (cada tela passa o seu).
 */
export function ForcaDaSenha({ senha, nome, espaco = spacing.md }: { senha: string; nome?: string | null; espaco?: number }) {
  const colors = useCores();
  const s = useMemo(() => criarEstilos(colors), [colors]);
  const cumpridas = REGRAS_DA_SENHA.map((r) => r.ok(senha));
  const pontos = cumpridas.filter(Boolean).length;
  // "Curta" já é a primeira regra da lista; aqui só o que ela não mostra.
  const problema = problemaDaSenha(senha, nome);
  const bloqueio = problema && problema !== 'curta' ? explicarProblema(problema, nome) : null;
  // Barra (forma, ≥ 3:1) e texto (≥ 4,5:1) — por isso o texto usa o tom de
  // texto de cada cor.
  // Bloqueada (tem o seu nome, óbvia): forte ou não, não serve — a barra
  // fica vermelha e o rótulo diz isso, em vez de "Senha forte" + erro.
  const corBarra = bloqueio ? colors.danger : [colors.outline, colors.danger, colors.primary, colors.verdeClaro, colors.success][pontos];
  const corTexto = bloqueio ? colors.danger : [colors.onSurfaceMuted, colors.danger, colors.primaryText, colors.success, colors.success][pontos];

  const segmentos = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const bolinhas = useRef([0, 1, 2, 3].map(() => new Animated.Value(1))).current;
  const antes = useRef(cumpridas);

  useEffect(() => {
    segmentos.forEach((v, i) =>
      Animated.timing(v, { toValue: i < pontos ? 1 : 0, duration: 360, easing: SAIDA, useNativeDriver: true }).start(),
    );
  }, [pontos, segmentos]);

  useEffect(() => {
    cumpridas.forEach((ok, i) => {
      if (ok && !antes.current[i]) {
        bolinhas[i].setValue(0.75);
        Animated.timing(bolinhas[i], { toValue: 1, duration: 320, easing: MOLA, useNativeDriver: true }).start();
      }
    });
    antes.current = cumpridas;
  });

  return (
    <View style={[s.caixa, { marginTop: espaco }]}>
      <View style={s.barra}>
        {segmentos.map((v, i) => (
          <View key={i} style={s.trilho}>
            <Animated.View
              style={[s.cheio, { backgroundColor: corBarra, transformOrigin: 'left', transform: [{ scaleX: v }] }]}
            />
          </View>
        ))}
      </View>
      {pontos > 0 && (
        <Txt variant="caption" color={corTexto} accessibilityLiveRegion="polite">
          {bloqueio ? 'Essa senha não pode ser usada' : NOMES[pontos]}
        </Txt>
      )}
      <View style={s.regras}>
        {REGRAS_DA_SENHA.map((r, i) => (
          <View key={r.rotulo} style={s.regra}>
            <Animated.View
              style={[
                s.bolinha,
                { backgroundColor: cumpridas[i] ? colors.success : colors.surfaceHighest, transform: [{ scale: bolinhas[i] }] },
              ]}
            />
            <Txt variant="caption" color={cumpridas[i] ? colors.onSurface : colors.onSurfaceMuted}>
              {r.rotulo}
            </Txt>
          </View>
        ))}
      </View>
      {bloqueio && (
        <View style={s.bloqueio} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Ionicons name="close-circle" size={16} color={colors.danger} />
          <Txt variant="caption" color={colors.danger} style={{ flex: 1 }}>
            {bloqueio}
          </Txt>
        </View>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    caixa: { gap: spacing.sm },
    barra: { flexDirection: 'row', gap: 6 },
    trilho: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.surfaceHighest, overflow: 'hidden' },
    cheio: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 3 },
    regras: { gap: 4 },
    regra: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    bloqueio: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
    bolinha: { width: 10, height: 10, borderRadius: 5 },
  });
