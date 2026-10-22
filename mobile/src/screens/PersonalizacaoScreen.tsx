import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Segmentado,
  SolLua,
  Txt,
  type CampoEdicao,
} from '../components';
import { useResource } from '../data/useResource';
import { definirSalarioMensal, getLocal, getSettings, salvarLocal, updateSettings } from '../data/api';
import type { Local, Settings } from '../data/types';
import { paraCampo, paraNumero } from '../lib/numero';
import { money } from '../lib/date';
import { radius, spacing, touch, useCores, useTema } from '../theme';
import type { Paleta } from '../theme/paletas';
import { Alerta as Alert } from '../components';
import { FUNDOS, type FundoDoWidget } from '../lib/fundoDoWidget';
import { fundoDosWidgets, trocarFundoDosWidgets } from '../widget/atualizarWidget';
import { temWidget } from '../widget/temWidget';

const EMPTY: Settings = { monthlyBudget: 0, displayName: '', avatarUri: null, accentColor: null, theme: 'claro' };

// Perfil → Personalização: como o app se comporta pra você — tema, salário
// (a base do Financeiro) e o local (os feriados do calendário).
export function PersonalizacaoScreen() {
  const colors = useCores();
  const styles = useMemo(() => criarEstilos(colors), [colors]);
  const { trocarTema, settings: doTema } = useTema();

  // O tema novo se espalha em círculo a partir do botão (theme/TransicaoDeTema).
  const botaoTema = useRef<View>(null);
  const alternarTema = () => {
    const proximo = doTema.theme === 'escuro' ? 'claro' : 'escuro';
    const b = botaoTema.current;
    if (!b) return trocarTema(proximo);
    b.measureInWindow((x, y, largura, altura) =>
      trocarTema(proximo, { x: x + largura / 2, y: y + altura / 2, botao: { x, y, largura, altura } }),
    );
  };
  const { data, primeiraCarga, error, clearError, reload, setData } = useResource(getSettings, EMPTY);

  // `undefined` = o servidor ainda não tem a tabela: a linha some.
  const [local, setLocal] = useState<Local | null | undefined>(undefined);
  const [escolhendoLocal, setEscolhendoLocal] = useState(false);
  useEffect(() => {
    getLocal().then(setLocal).catch(() => setLocal(undefined));
  }, []);

  // Fundo dos widgets (2.66.6): fica no aparelho, o widget lê de lá.
  const [fundo, setFundo] = useState<FundoDoWidget>(() => fundoDosWidgets());
  const escolherFundo = (f: FundoDoWidget) => {
    setFundo(f);
    trocarFundoDosWidgets(f);
  };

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
          icone="contrast-outline"
          titulo="Tema escuro"
          legenda={doTema.theme === 'escuro' ? 'Ligado' : 'Desligado'}
          onPress={alternarTema}
          acessibilidade={{ role: 'switch', checked: doTema.theme === 'escuro' }}
          direita={
            <Pressable
              ref={botaoTema}
              onPress={alternarTema}
              style={styles.botaoTema}
              accessibilityRole="switch"
              accessibilityState={{ checked: doTema.theme === 'escuro' }}
              accessibilityLabel="Tema escuro"
            >
              <SolLua escuro={doTema.theme === 'escuro'} cor={colors.onSurfaceVariant} />
            </Pressable>
          }
        />
        {temWidget && (
          <>
            <LinhaDeAjuste icone="apps-outline" titulo="Fundo dos widgets" />
            <View style={styles.fundo}>
              <Segmentado opcoes={FUNDOS} valor={fundo} aoMudar={escolherFundo} />
            </View>
          </>
        )}
      </ListaDeAjustes>

      <SectionLabel>Seus dados</SectionLabel>
      <ListaDeAjustes>
        <LinhaDeAjuste
          icone="cash-outline"
          titulo="Salário mensal"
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
            detalhe={local ? `${local.cidade}, ${local.uf}` : 'Definir'}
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
    fundo: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
    botaoTema: {
      width: touch.min,
      height: touch.min,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
