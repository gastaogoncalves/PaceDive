import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Txt } from '../components';
import { useAuth } from '../data/AuthContext';
import { comoSeChama } from '../lib/biometria';
import { radius, spacing, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

/**
 * Tela de desbloqueio: a sessão existe, mas os dados só aparecem depois da
 * digital.
 *
 * Pede o dedo sozinha ao abrir, porque um app que exige um toque a mais só pra
 * pedir a digital vira um app que você deixa de trancar. Se você cancelar, o
 * botão fica ali — e "Sair" leva pra senha, que é a saída pra dedo que não
 * funciona ou leitor quebrado.
 */
export function TrancaScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { destrancar, sair, profile } = useAuth();
  const [tentando, setTentando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [metodo, setMetodo] = useState('digital');

  // Espelho do estado num ref: o ouvinte do AppState é registrado uma vez e
  // leria sempre o `tentando` do primeiro render.
  const tentandoRef = useRef(false);
  useEffect(() => {
    tentandoRef.current = tentando;
  }, [tentando]);

  const tentar = useCallback(async () => {
    setTentando(true);
    setErro(null);
    const r = await destrancar();
    setTentando(false);
    if (!r.ok) {
      setFalhou(true);
      // Cancelar é decisão sua, não erro — só o que deu errado vira mensagem.
      setErro(r.erro);
      setCodigo(r.codigo ?? null);
    }
  }, [destrancar]);

  useEffect(() => {
    comoSeChama().then(setMetodo);
    tentar();
    // roda uma vez, ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Volta do segundo plano = pede de novo, sozinha.
  //
  // O caminho comum de falha é o Android derrubar o prompt pedido cedo demais,
  // ou você sair pro cadastro de digital e voltar. Nos dois casos a tela ficava
  // parada esperando um toque que ninguém entende que precisa dar.
  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      if (tentandoRef.current) return;
      tentar();
    });
    return () => assinatura.remove();
  }, [tentar]);


  return (
    <View style={styles.tela}>
      <View style={styles.marca}>
        <Ionicons name="finger-print" size={44} color={colors.primary} />
      </View>

      <Txt variant="display" center>
        {profile?.name ? `Olá, ${profile.name}` : 'PaceDive'}
      </Txt>
      <Txt
        variant="callout"
        color={erro ? colors.danger : colors.onSurfaceVariant}
        center
        style={styles.texto}
      >
        {erro ?? (falhou ? `Toque no botão para tentar com ${metodo}.` : `Use sua ${metodo} para abrir.`)}
      </Txt>

      {/* Depois de falhar, a senha passa a ser o botão principal.
          Insistir na digital que não responde é o que deixava esta tela
          parecendo um beco sem saída — e quem não sabe que "Entrar com senha"
          é a saída fica preso aqui em cada abertura do app. */}
      <Button
        label={`Desbloquear com ${metodo}`}
        icon="finger-print"
        variant={falhou ? 'secondary' : 'primary'}
        full
        loading={tentando}
        onPress={tentar}
      />
      <Button
        label="Entrar com senha"
        variant={falhou ? 'primary' : 'secondary'}
        full
        onPress={sair}
      />

      {falhou && (
        <Txt variant="caption" color={colors.onSurfaceMuted} center>
          {`Se a ${metodo} não estiver funcionando neste aparelho, entre com a senha e desligue a trava em Perfil › Sessão.`}
        </Txt>
      )}

      {/* O código cru do sistema, pequeno, só quando falha. É feio e é o que
          transforma "não aconteceu nada" em algo investigável. */}
      {codigo && (
        <Txt variant="caption" color={colors.onSurfaceMuted} center>
          {`código do sistema: ${codigo}`}
        </Txt>
      )}
    </View>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    tela: {
      flex: 1,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.md,
    },
    marca: {
      width: 92,
      height: 92,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    texto: { marginBottom: spacing.xl },
  });
