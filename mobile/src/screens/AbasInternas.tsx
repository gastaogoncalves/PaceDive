import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Segmentado, SubAbas } from '../components';
import { TelaEmbutida } from '../components/Screen';
import { View } from 'react-native';
import { NotasScreen } from './NotasScreen';
import { lerCronometro } from '../data/cronometroSalvo';
import type { FinanceiroStackParamList, RotinaStackParamList, TarefasStackParamList } from '../navigation/types';
import { RotinaScreen } from './RotinaScreen';
import { ContadorScreen } from './ContadorScreen';
import { TarefasScreen } from './TarefasScreen';
import { CalendarioScreen } from './CalendarioScreen';
import { FinanceiroScreen } from './FinanceiroScreen';
import { MercadoScreen } from './MercadoScreen';

// A raiz de cada aba com subabas (pedido do dono: "tudo no seu devido lugar").
// Coisas diferentes não dividem tela nem ícone: Academia não é Contador,
// Calendário não é a lista de Tarefas.

export function RotinaAbas({ route }: NativeStackScreenProps<RotinaStackParamList, 'RotinaHome'>) {
  // Contador rodando = bolinha laranja no nome dele (fácil esquecer ligado).
  const [contando, setContando] = useState(false);
  useFocusEffect(
    useCallback(() => {
      lerCronometro().then((c) => setContando(!!c && c.rodandoDesde !== null));
    }, []),
  );
  return (
    <SubAbas
      pedida={route.params?.aba}
      abas={[
        { valor: 'habitos', rotulo: 'Hábitos', conteudo: () => <RotinaScreen /> },
        { valor: 'contador', rotulo: 'Contador', ponto: contando, conteudo: () => <ContadorScreen /> },
      ]}
    />
  );
}

// A Agenda (pedido do dono, 07/10, escolhida na prévia previas/agenda-nova.html):
// sem subabas. O calendário de 2 semanas em cima (abre pro mês), o dia
// tocado, e embaixo Tarefas | Notas — uma lista de cada vez. As duas montam
// na 1ª visita e ficam (trocar não recarrega).
export function TarefasAbas({ route }: NativeStackScreenProps<TarefasStackParamList, 'TarefasHome'>) {
  const [lista, setLista] = useState<'tarefas' | 'notas'>(route.params?.aba === 'notas' ? 'notas' : 'tarefas');
  const [visitadas, setVisitadas] = useState(() => new Set([lista]));
  const trocar = (v: 'tarefas' | 'notas') => {
    setVisitadas((s) => (s.has(v) ? s : new Set([...s, v])));
    setLista(v);
  };
  // O "Novo" único da Agenda: troca pra lista certa e abre o formulário dela.
  const [pedidoTarefa, setPedidoTarefa] = useState(0);
  const [pedidoNota, setPedidoNota] = useState(0);
  const aoNovo = (tipo: 'tarefa' | 'nota') => {
    if (tipo === 'tarefa') {
      trocar('tarefas');
      setPedidoTarefa((n) => n + 1);
    } else {
      trocar('notas');
      setPedidoNota((n) => n + 1);
    }
  };
  useEffect(() => {
    const pedida = route.params?.aba;
    if (pedida === 'tarefas' || pedida === 'notas') trocar(pedida);
  }, [route.params?.aba]);
  return (
    <CalendarioScreen
      aoNovo={aoNovo}
      embaixo={
        <TelaEmbutida.Provider value>
          <Segmentado
            opcoes={[
              { valor: 'tarefas', rotulo: 'Tarefas' },
              { valor: 'notas', rotulo: 'Notas' },
            ]}
            valor={lista}
            aoMudar={(v) => trocar(v as 'tarefas' | 'notas')}
          />
          {visitadas.has('tarefas') && (
            <View style={{ display: lista === 'tarefas' ? 'flex' : 'none' }}>
              <TarefasScreen pedidoNovo={pedidoTarefa} />
            </View>
          )}
          {visitadas.has('notas') && (
            <View style={{ display: lista === 'notas' ? 'flex' : 'none' }}>
              <NotasScreen pedidoNovo={pedidoNota} />
            </View>
          )}
        </TelaEmbutida.Provider>
      }
    />
  );
}

export function FinanceiroAbas({ route }: NativeStackScreenProps<FinanceiroStackParamList, 'FinanceiroHome'>) {
  return (
    <SubAbas
      pedida={route.params?.aba}
      abas={[
        { valor: 'mes', rotulo: 'Mês', conteudo: () => <FinanceiroScreen secao="mes" /> },
        { valor: 'investimentos', rotulo: 'Investimentos', conteudo: () => <FinanceiroScreen secao="investimentos" /> },
        { valor: 'compras', rotulo: 'Compras', conteudo: () => <MercadoScreen /> },
      ]}
    />
  );
}
