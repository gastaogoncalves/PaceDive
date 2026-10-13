import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { PALETA_CLARA as P } from '../theme/paletas';
import { comAlfa } from '../theme/tonal';
import { linhaDoResto, type DiaDoWidget } from '../lib/widgetAgenda';

// Os widgets da tela inicial (aprovados pelo dono na prévia
// previas/proximos-passos.html, parte 2). Fundo de "vidro claro" (escolha do
// dono, 13/10): branco 30% com filete branco e texto escuro — o Android não
// deixa widget desfocar o papel de parede. Desenhados pelo Android a partir
// desta árvore — sem animação, sem sombra. Tocar abre a Agenda
// (pacedive://agenda).

type Cor = `#${string}` | `rgba(${number}, ${number}, ${number}, ${number})`;
const cor = (c: string) => c as Cor;

const FUNDO = cor(comAlfa(P.surface, 0.3));
const FILETE = cor(comAlfa(P.surface, 0.55));
const TEXTO = cor(P.onSurface);
const APAGADO = cor(comAlfa(P.onSurface, 0.72));
const MARCA = cor(P.primary);
const DIVISOR = cor(comAlfa(P.onSurface, 0.18));
const SELO = cor(comAlfa(P.surface, 0.45));
const VIDRO = { backgroundColor: FUNDO, borderRadius: 22, borderWidth: 1, borderColor: FILETE } as const;
const ABRIR = { clickAction: 'OPEN_URI', clickActionData: { uri: 'pacedive://agenda' } } as const;

const SORA = 'Sora_700Bold';
const TEXTO_FORTE = 'Manrope_700Bold';
const TEXTO_NORMAL = 'Manrope_500Medium';

function Vazio({ altura }: { altura: number }) {
  return (
    <FlexWidget
      {...ABRIR}
      style={{ height: 'match_parent', width: 'match_parent', ...VIDRO, justifyContent: 'center', alignItems: 'center', padding: altura > 100 ? 16 : 10 }}
    >
      <TextWidget text="Nada marcado" style={{ fontSize: 14, color: APAGADO, fontFamily: TEXTO_NORMAL }} />
    </FlexWidget>
  );
}

/** 4×1: número do dia em laranja, os 2 próximos (hora · nome) e "+N". */
export function WidgetAgendaCurta({ dia }: { dia: DiaDoWidget | null }) {
  if (!dia) return <Vazio altura={60} />;
  return (
    <FlexWidget
      {...ABRIR}
      style={{ height: 'match_parent', width: 'match_parent', ...VIDRO, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8 }}
    >
      <FlexWidget style={{ width: 46, alignItems: 'center' }}>
        <TextWidget text={String(dia.numero)} style={{ fontSize: 22, color: MARCA, fontFamily: SORA }} />
        <TextWidget text={dia.sigla} style={{ fontSize: 11, color: APAGADO, fontFamily: TEXTO_FORTE }} />
      </FlexWidget>
      <FlexWidget style={{ width: 1, height: 34, backgroundColor: DIVISOR, marginHorizontal: 12 }} />
      <FlexWidget style={{ flex: 1, flexGap: 4 }}>
        {dia.itens.map((c, i) => (
          <FlexWidget key={i} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
            <FlexWidget style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: cor(c.cor), marginRight: 8 }} />
            <TextWidget text={c.time ?? 'Dia todo'} style={{ fontSize: 12.5, color: TEXTO, fontFamily: TEXTO_FORTE, marginRight: 6 }} />
            <TextWidget text={c.title} maxLines={1} truncate="END" style={{ fontSize: 13, color: TEXTO, fontFamily: TEXTO_NORMAL }} />
          </FlexWidget>
        ))}
      </FlexWidget>
      {dia.resto.length > 0 && (
        <TextWidget
          text={`+${dia.resto.length}`}
          style={{ fontSize: 12, color: APAGADO, fontFamily: TEXTO_FORTE, backgroundColor: SELO, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, marginLeft: 8 }}
        />
      )}
    </FlexWidget>
  );
}

/** 4×2: "Amanhã" + data (e o total, com 3+), os 2 próximos com hora · tipo, e o resto embaixo. */
export function WidgetAgendaGrande({ dia }: { dia: DiaDoWidget | null }) {
  if (!dia) return <Vazio altura={150} />;
  const total = dia.resto.length > 0 ? ` · ${dia.total} compromissos` : '';
  return (
    <FlexWidget
      {...ABRIR}
      style={{ height: 'match_parent', width: 'match_parent', ...VIDRO, paddingHorizontal: 16, paddingVertical: 12 }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', marginBottom: 10 }}>
        <TextWidget text={dia.titulo} style={{ fontSize: 15, color: TEXTO, fontFamily: SORA }} />
        <FlexWidget style={{ flex: 1 }} />
        <TextWidget text={`${dia.dataCurta}${total}`} maxLines={1} style={{ fontSize: 12, color: APAGADO, fontFamily: TEXTO_NORMAL }} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent', flexGap: 8 }}>
        {dia.itens.map((c, i) => (
          <FlexWidget key={i} style={{ flexDirection: 'row', width: 'match_parent' }}>
            <FlexWidget style={{ width: 4, height: 34, borderRadius: 2, backgroundColor: cor(c.cor), marginRight: 10 }} />
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget text={c.title} maxLines={1} truncate="END" style={{ fontSize: 14, color: TEXTO, fontFamily: TEXTO_FORTE }} />
              <TextWidget text={`${c.time ?? 'Dia todo'} · ${c.tipo}`} maxLines={1} style={{ fontSize: 12, color: APAGADO, fontFamily: TEXTO_NORMAL }} />
            </FlexWidget>
          </FlexWidget>
        ))}
      </FlexWidget>
      {dia.resto.length > 0 && (
        <TextWidget text={linhaDoResto(dia.resto)} maxLines={1} truncate="END" style={{ fontSize: 12, color: APAGADO, fontFamily: TEXTO_FORTE }} />
      )}
    </FlexWidget>
  );
}
