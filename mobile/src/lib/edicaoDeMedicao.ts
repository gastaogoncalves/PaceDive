// Editar uma medição do Contador (nome, tempo, meio e cada trecho). Usado na
// tela da rota (histórico) e nos "Outros tempos" do Contador.

import type { CampoEdicao } from '../components/EditarValor';
import {
  MEIOS,
  duracaoEmMs,
  ehMeio,
  formatarRelogio,
  lerDuracao,
  meioPrincipal,
  pontasDoRotulo,
  type Meio,
  type Registro,
  type Trecho,
} from './contador';

const OPCOES_DE_MEIO = MEIOS.map((m) => ({ valor: m.valor, rotulo: m.rotulo }));

export function camposDaMedicao(r: Registro): CampoEdicao[] {
  const campos: CampoEdicao[] = [{ chave: 'nome', rotulo: 'Nome', valor: r.label }];
  const partes = r.segments ?? [];
  if (partes.length > 1) {
    const { destino } = pontasDoRotulo(r.label);
    partes.forEach((t, i) => {
      const ate = t.ate ?? destino;
      campos.push({ chave: `t${i}`, rotulo: `Tempo até ${ate}`, valor: formatarRelogio(t.ms), placeholder: '00:12:30 ou 12 (minutos)' });
      campos.push({ chave: `m${i}`, rotulo: `Como foi até ${ate}`, valor: t.meio ?? '', opcoes: OPCOES_DE_MEIO, opcional: true });
    });
  } else {
    campos.push({ chave: 'tempo', rotulo: 'Tempo', valor: formatarRelogio(duracaoEmMs(r)), placeholder: '00:25:10 ou 25 (minutos)' });
    campos.push({ chave: 'meio', rotulo: 'Como foi', valor: r.mode ?? '', opcoes: OPCOES_DE_MEIO, opcional: true });
  }
  return campos;
}

export interface MudancaDaMedicao {
  label: string;
  millis?: number;
  mode: Meio | null;
  segments?: Trecho[];
}

/** O que mudou, a partir dos campos. Tempo que não dá pra ler = erro com frase. */
export function mudancaDaMedicao(r: Registro, v: Record<string, string>): MudancaDaMedicao {
  const partes = r.segments ?? [];
  if (partes.length > 1) {
    const novas: Trecho[] = partes.map((t, i) => {
      const ms = lerDuracao(v[`t${i}`] ?? '');
      if (ms === null) throw new Error(`Não entendi o tempo até ${t.ate ?? 'a chegada'}. Use 00:12:30 ou só os minutos.`);
      const m = v[`m${i}`];
      return { ate: t.ate, ms, meio: ehMeio(m) ? m : null };
    });
    return { label: v.nome.trim(), segments: novas, mode: meioPrincipal(novas) };
  }
  const ms = lerDuracao(v.tempo ?? '');
  if (ms === null) throw new Error('Não entendi o tempo. Use 00:25:10 ou só os minutos.');
  return { label: v.nome.trim(), millis: ms, mode: ehMeio(v.meio) ? v.meio : null };
}
