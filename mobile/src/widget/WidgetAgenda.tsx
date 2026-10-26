import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { PALETA_CLARA as P } from '../theme/paletas';
import { comAlfa } from '../theme/tonal';
import type { DiaDoWidget, MesDoWidget } from '../lib/widgetAgenda';

// Os widgets da tela inicial (aprovados pelo dono na prévia
// previas/proximos-passos.html, parte 2). Fundo de "vidro claro" (escolha do
// dono, 13/10): branco 30% com filete branco e texto escuro — o Android não
// deixa widget desfocar o papel de parede. Desenhados pelo Android a partir
// desta árvore — sem animação, sem sombra. Tocar abre a Agenda
// (pacedive://agenda).

type Cor = `#${string}` | `rgba(${number}, ${number}, ${number}, ${number})`;
const cor = (c: string) => c as Cor;

const TEXTO = cor(P.onSurface);
const APAGADO = cor(comAlfa(P.onSurface, 0.72));
const MARCA = cor(P.primary);
const DIVISOR = cor(comAlfa(P.onSurface, 0.18));
const SELO = cor(comAlfa(P.surface, 0.45));
/** O fundo, do quanto a pessoa escolheu (Personalização → Fundo dos widgets). */
export const vidro = (opacidade: number) =>
  ({
    backgroundColor: cor(comAlfa(P.surface, opacidade)),
    borderRadius: 22,
    borderWidth: 1,
    borderColor: cor(comAlfa(P.surface, Math.max(0.55, opacidade))),
  }) as const;
const ABRIR = { clickAction: 'OPEN_URI', clickActionData: { uri: 'pacedive://agenda' } } as const;

const SORA = 'Sora_700Bold';
const TEXTO_FORTE = 'Manrope_700Bold';
const TEXTO_NORMAL = 'Manrope_500Medium';
// O calendário grande usa a Space Grotesk (2.66.8, escolhida pelo dono entre
// várias; antes Outfit e Lexend). Fonte de widget vem dentro do APK: sem ela,
// o Android usa a dele.
const LETRA_FORTE = 'SpaceGrotesk_600SemiBold';
const LETRA = 'SpaceGrotesk_400Regular';
/** Largura de cada dia na grade: estreita, os números perto (como a referência). */
const CASA = 24;

function Vazio({ altura, fundo }: { altura: number; fundo: number }) {
  return (
    <FlexWidget
      {...ABRIR}
      style={{ height: 'match_parent', width: 'match_parent', ...vidro(fundo), justifyContent: 'center', alignItems: 'center', padding: altura > 100 ? 16 : 10 }}
    >
      <TextWidget text="Nada marcado" style={{ fontSize: 14, color: APAGADO, fontFamily: TEXTO_NORMAL }} />
    </FlexWidget>
  );
}

/** 4×1: número do dia em laranja, os 2 próximos (hora · nome) e "+N". */
export function WidgetAgendaCurta({ dia, fundo }: { dia: DiaDoWidget | null; fundo: number }) {
  if (!dia) return <Vazio altura={60} fundo={fundo} />;
  return (
    <FlexWidget
      {...ABRIR}
      style={{ height: 'match_parent', width: 'match_parent', ...vidro(fundo), flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8 }}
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

/**
 * 4×2 no formato do calendário que o dono mandou (2.66.4): mês e dia grandes
 * à esquerda, a grade do mês à direita, o dia da semana embaixo. Tudo em
 * escuro, sem laranja nem a cor do compromisso (2.66.5, dono: "vai ficar no
 * wallpaper da pessoa, que talvez não seja laranja"): hoje = bolinha escura
 * com o número branco; dia com compromisso = tracinho escuro embaixo.
 */
export function WidgetAgendaGrande({ mes, fundo }: { mes: MesDoWidget; fundo: number }) {
  return (
    <FlexWidget
      {...ABRIR}
      style={{ height: 'match_parent', width: 'match_parent', ...vidro(fundo), paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' }}
    >
      <TextWidget text="Agenda" style={{ fontSize: 12, color: TEXTO, fontFamily: LETRA }} />
      <FlexWidget style={{ flex: 1, flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1, height: 'match_parent', justifyContent: 'center', alignItems: 'center' }}>
          <TextWidget text={mes.mes} style={{ fontSize: 38, color: TEXTO, fontFamily: LETRA_FORTE, letterSpacing: 0.02 }} />
          <TextWidget text={String(mes.numero)} style={{ fontSize: 50, color: TEXTO, fontFamily: LETRA_FORTE }} />
        </FlexWidget>
        <FlexWidget style={{ width: CASA * 7, height: 'match_parent', paddingVertical: 2, marginRight: 6 }}>
          {mes.semanas.map((semana, i) => (
            <FlexWidget key={i} style={{ flex: 1, flexDirection: 'row' }}>
              {semana.map((d, j) => (
                <FlexWidget key={j} style={{ width: CASA, height: 'match_parent', justifyContent: 'center', alignItems: 'center' }}>
                  {d && (
                    <FlexWidget style={{ alignItems: 'center' }}>
                      <FlexWidget
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: d.hoje ? TEXTO : cor('rgba(0, 0, 0, 0)'),
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                      >
                        <TextWidget
                          text={String(d.numero)}
                          style={{ fontSize: 12, color: d.hoje ? cor('#FFFFFF') : TEXTO, fontFamily: d.hoje ? LETRA_FORTE : LETRA }}
                        />
                      </FlexWidget>
                      <FlexWidget style={{ width: 8, height: 2, borderRadius: 1, marginTop: 1, backgroundColor: d.cor ? TEXTO : cor('rgba(0, 0, 0, 0)') }} />
                    </FlexWidget>
                  )}
                </FlexWidget>
              ))}
            </FlexWidget>
          ))}
        </FlexWidget>
      </FlexWidget>
      <TextWidget text={mes.semana} style={{ fontSize: 12, color: TEXTO, fontFamily: LETRA }} />
    </FlexWidget>
  );
}
