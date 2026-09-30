import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SubAbas } from '../components';
import { lerCronometro } from '../data/cronometroSalvo';
import type { FinanceiroStackParamList, RotinaStackParamList, TarefasStackParamList } from '../navigation/types';
import { RotinaScreen } from './RotinaScreen';
import { TreinoScreen } from './TreinoScreen';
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
        { valor: 'academia', rotulo: 'Academia', conteudo: () => <TreinoScreen /> },
        { valor: 'contador', rotulo: 'Contador', ponto: contando, conteudo: () => <ContadorScreen /> },
      ]}
    />
  );
}

export function TarefasAbas({ route }: NativeStackScreenProps<TarefasStackParamList, 'TarefasHome'>) {
  return (
    <SubAbas
      pedida={route.params?.aba}
      abas={[
        { valor: 'tarefas', rotulo: 'Tarefas', conteudo: () => <TarefasScreen /> },
        { valor: 'calendario', rotulo: 'Calendário', conteudo: () => <CalendarioScreen /> },
      ]}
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
