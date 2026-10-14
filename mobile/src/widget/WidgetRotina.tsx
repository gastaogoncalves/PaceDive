import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { PALETA_CLARA as P } from '../theme/paletas';
import { comAlfa } from '../theme/tonal';
import type { LinhaDaRotina, RotinaDeHoje } from '../lib/rotinaDoDia';

// O widget "Rotina de hoje" (2.66.0, pedido do dono): o que repete todo dia,
// em duas colunas — Manhã | Tarde — com um quadradinho pra marcar. Tocar no
// item marca/desmarca ali mesmo, sem abrir o app (`MARCAR`, tratado em
// atualizarWidget.tsx). Mesmo vidro claro do widget da Agenda.

type Cor = `#${string}` | `rgba(${number}, ${number}, ${number}, ${number})`;
const cor = (c: string) => c as Cor;

const FUNDO = cor(comAlfa(P.surface, 0.3));
const FILETE = cor(comAlfa(P.surface, 0.55));
const TEXTO = cor(P.onSurface);
const APAGADO = cor(comAlfa(P.onSurface, 0.72));
const CONTORNO = cor(comAlfa(P.onSurface, 0.45));
const FEITO = cor(P.success);
const MARCA = cor(P.primary);
const DIVISOR = cor(comAlfa(P.onSurface, 0.18));

const SORA = 'Sora_700Bold';
const TEXTO_FORTE = 'Manrope_700Bold';
const TEXTO_NORMAL = 'Manrope_500Medium';

/** Quantas linhas cabem em cada coluna do 4×2; o resto vira "+N". */
const LINHAS = 3;

const VISTO = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function Linha({ item, hoje }: { item: LinhaDaRotina; hoje: string }) {
  return (
    <FlexWidget
      clickAction="MARCAR"
      clickActionData={{ eventId: item.eventId, date: hoje }}
      style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', height: 30 }}
    >
      <FlexWidget
        style={{
          width: 18,
          height: 18,
          borderRadius: 5,
          borderWidth: item.feito ? 0 : 1.5,
          borderColor: CONTORNO,
          backgroundColor: item.feito ? FEITO : cor('rgba(255, 255, 255, 0.35)'),
          justifyContent: 'center',
          alignItems: 'center',
          marginRight: 8,
        }}
      >
        {item.feito ? <SvgWidget svg={VISTO} style={{ width: 13, height: 13 }} /> : <TextWidget text=" " style={{ fontSize: 1 }} />}
      </FlexWidget>
      <TextWidget
        text={item.titulo}
        maxLines={1}
        truncate="END"
        style={{ fontSize: 13, color: item.feito ? APAGADO : TEXTO, fontFamily: item.feito ? TEXTO_NORMAL : TEXTO_FORTE }}
      />
    </FlexWidget>
  );
}

function Coluna({ titulo, itens, hoje }: { titulo: string; itens: LinhaDaRotina[]; hoje: string }) {
  const vistos = itens.slice(0, LINHAS);
  const resto = itens.length - vistos.length;
  return (
    <FlexWidget style={{ flex: 1, height: 'match_parent' }}>
      <TextWidget text={titulo} style={{ fontSize: 10.5, color: APAGADO, fontFamily: TEXTO_FORTE, letterSpacing: 0.08, marginBottom: 2 }} />
      {vistos.length === 0 ? (
        <TextWidget text="—" style={{ fontSize: 13, color: APAGADO, fontFamily: TEXTO_NORMAL, marginTop: 6 }} />
      ) : (
        vistos.map((i) => <Linha key={i.eventId} item={i} hoje={hoje} />)
      )}
      {resto > 0 && (
        <TextWidget
          text={`+${resto}`}
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'pacedive://agenda' }}
          style={{ fontSize: 12, color: APAGADO, fontFamily: TEXTO_FORTE }}
        />
      )}
    </FlexWidget>
  );
}

export function WidgetRotina({ rotina, hoje }: { rotina: RotinaDeHoje; hoje: string }) {
  const tudo = rotina.total > 0 && rotina.feitos === rotina.total;
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: FUNDO,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: FILETE,
        paddingHorizontal: 16,
        paddingVertical: 12,
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'pacedive://agenda' }}
        style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', marginBottom: 8 }}
      >
        <TextWidget text="Rotina de hoje" style={{ fontSize: 15, color: TEXTO, fontFamily: SORA }} />
        <FlexWidget style={{ flex: 1 }} />
        {rotina.total > 0 && (
          <TextWidget
            text={`${rotina.feitos} de ${rotina.total}`}
            style={{ fontSize: 12, color: tudo ? FEITO : MARCA, fontFamily: TEXTO_FORTE }}
          />
        )}
      </FlexWidget>
      {rotina.total === 0 ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'pacedive://agenda' }}
          style={{ flex: 1, width: 'match_parent', justifyContent: 'center', alignItems: 'center' }}
        >
          <TextWidget text="Nada que repete todo dia" style={{ fontSize: 13, color: APAGADO, fontFamily: TEXTO_NORMAL }} />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flex: 1, flexDirection: 'row', width: 'match_parent' }}>
          <Coluna titulo="MANHÃ" itens={rotina.manha} hoje={hoje} />
          <FlexWidget style={{ width: 1, height: 'match_parent', backgroundColor: DIVISOR, marginHorizontal: 12 }} />
          <Coluna titulo="TARDE" itens={rotina.tarde} hoje={hoje} />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
