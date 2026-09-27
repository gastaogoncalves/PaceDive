import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Banner,
  EditarValor,
  EscolherLocal,
  ListaDeAjustes,
  LinhaDeAjuste,
  Loading,
  Screen,
  SectionLabel,
  Txt,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { definirSalarioMensal, getLocal, getSettings, salvarLocal, updateSettings } from '../data/api';
import { TEMAS, TEMA_LABEL, type Local, type Settings } from '../data/types';
import { paraCampo, paraNumero } from '../lib/numero';
import { money } from '../lib/date';
import { radius, spacing, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from '../components';

const EMPTY: Settings = { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'claro' };

// Perfil → Personalização: como o app se comporta pra você — tema, salário
// (a base do Financeiro) e o local (os feriados do calendário).
export function PersonalizacaoScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { trocarTema, settings: doTema } = useTema();
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);

  // `undefined` = o servidor ainda não tem a tabela: a linha some.
  const [local, setLocal] = useState<Local | null | undefined>(undefined);
  const [escolhendoLocal, setEscolhendoLocal] = useState(false);
  useEffect(() => {
    getLocal().then(setLocal).catch(() => setLocal(undefined));
  }, []);

  const [editandoSalario, setEditandoSalario] = useState<CampoEdicao[] | null>(null);

  async function salvarSalario(v: Record<string, string>) {
    const valor = paraNumero(v.salario);
    const next = await updateSettings({ monthlyBudget: valor });
    setData(next);
    setEditandoSalario(null);
    // O salário vai DIRETO pro Financeiro, como entrada mensal.
    // `definirSalarioMensal` é idempotente: atualiza a entrada "Salário" que
    // já existe em vez de somar outra.
    try {
      await definirSalarioMensal(valor);
    } catch (e) {
      // O perfil JÁ foi salvo. Falhar aqui não pode desfazer aquilo nem
      // virar "não consegui salvar", que seria mentira.
      Alert.alert(
        'Salvei o salário, mas não a entrada',
        `Ele não entrou no Financeiro: ${e instanceof Error ? e.message : 'erro desconhecido'}`,
      );
    }
  }

  if (primeiraCarga) return <Screen><Loading /></Screen>;

  return (
    <Screen>
      {error && <Banner tone="danger" message={error} onRetry={reload} onDismiss={clearError} />}

      <SectionLabel>Aparência</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste
          icone={doTema.theme === 'escuro' ? 'moon-outline' : 'sunny-outline'}
          titulo="Tema"
          direita={
            <View style={styles.segmentos}>
              {TEMAS.map((t) => {
                const ativo = doTema.theme === t;
                return (
                  <Pressable
                    key={t}
                    onPress={(e) => trocarTema(t, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    style={[styles.segmento, ativo && styles.segmentoAtivo]}
                  >
                    <Txt variant="caption" color={ativo ? colors.onPrimary : colors.onSurfaceVariant}>
                      {TEMA_LABEL[t]}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          }
        />
      </ListaDeAjustes>

      <SectionLabel>Seus dados</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="cash-outline"
          titulo="Salário mensal"
          legenda="Vai pro Financeiro todo mês"
          detalhe={data.monthlyBudget > 0 ? money(data.monthlyBudget) : 'Definir'}
          onPress={() =>
            setEditandoSalario([
              {
                chave: 'salario',
                rotulo: 'Salário mensal (R$)',
                valor: data.monthlyBudget > 0 ? paraCampo(data.monthlyBudget) : '',
                tipo: 'dinheiro',
                placeholder: '2500,00',
              },
            ])
          }
        />
        {local !== undefined && (
          <LinhaDeAjuste
            icone="location-outline"
            titulo="Local"
            legenda={local ? `${local.cidade}, ${local.uf} · feriados do calendário` : 'Define os feriados do calendário'}
            detalhe={local ? undefined : 'Definir'}
            onPress={() => setEscolhendoLocal(true)}
          />
        )}
      </ListaDeAjustes>

      <EditarValor
        key={editandoSalario ? 'salario' : 'fechado'}
        titulo="Salário mensal"
        campos={editandoSalario}
        onFechar={() => setEditandoSalario(null)}
        onSalvar={salvarSalario}
      />

      <EscolherLocal
        visivel={escolhendoLocal}
        onFechar={() => setEscolhendoLocal(false)}
        onEscolher={async (c) => {
          // Trocar de cidade não mexe na flag do calendário; a primeira vez
          // já liga, porque é pra isso que se escolhe a cidade.
          setLocal(await salvarLocal({ ibge: c.ibge, ...(local ? {} : { feriados: true }) }));
          setEscolhendoLocal(false);
        }}
      />
    </Screen>
  );
}

const criarEstilos = (colors: Paleta) =>
  StyleSheet.create({
    segmentos: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceHigh,
    },
    segmento: {
      paddingHorizontal: spacing.md,
      minHeight: 32,
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
    segmentoAtivo: { backgroundColor: colors.primary },
  });
