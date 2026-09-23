import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
  const [metodo, setMetodo] = useState('digital');

  useEffect(() => {
    comoSeChama().then(setMetodo);
    tentar();
    // roda uma vez, ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function tentar() {
    setTentando(true);
    setErro(null);
    const r = await destrancar();
    setTentando(false);
    if (!r.ok) {
      setFalhou(true);
      // Cancelar é decisão sua, não erro — só o que deu errado vira mensagem.
      setErro(r.erro);
    }
  }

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

      <Button
        label={`Desbloquear com ${metodo}`}
        icon="finger-print"
        full
        loading={tentando}
        onPress={tentar}
      />
      <Button label="Entrar com senha" variant="secondary" full onPress={sair} />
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
