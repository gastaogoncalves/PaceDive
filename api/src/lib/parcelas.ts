// Compra parcelada vira N gastos, um por vencimento.
//
// A alternativa seria guardar UM gasto com um campo "parcelas" e espalhar na
// hora de exibir — e seria pior. O mês de novembro precisa saber que tem
// R$ 155,69 a pagar, e isso é um lançamento com data, não uma projeção. Com
// linhas de verdade, o gráfico de evolução, o saldo do mês e a soma de gastos
// fixos funcionam sem nenhum caso especial.
//
// O custo é ter N linhas pra uma compra só. Por isso a descrição carrega
// "(2/4)": você olha a lista de novembro e entende de onde aquilo veio.

export type PeriodoParcela = 'mensal' | 'quinzenal' | 'semanal';

export interface ParcelaGerada {
  desc: string;
  date: string;
  numero: number;
}

const soma = (iso: string, dias: number): string => {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(a, m - 1, d + dias);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
};

/**
 * Soma meses preservando o dia — e encolhendo quando o mês não tem aquele dia.
 *
 * Parcela do dia 31 caindo em fevereiro é o caso clássico: `new Date(2026, 1,
 * 31)` viraria 3 de março, e a parcela pularia de mês. Aqui ela vai pro último
 * dia de fevereiro, que é o que a fatura faz.
 */
const somaMeses = (iso: string, meses: number): string => {
  const [a, m, d] = iso.split('-').map(Number);
  const alvo = new Date(a, m - 1 + meses, 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d, ultimoDia));
  return `${alvo.getFullYear()}-${String(alvo.getMonth() + 1).padStart(2, '0')}-${String(alvo.getDate()).padStart(2, '0')}`;
};

/**
 * As parcelas que ainda vão acontecer, a partir da que está sendo lançada.
 *
 * Quem diz "parcela 2 de 6" já pagou a primeira; criar as seis lançaria de
 * novo algo que já passou. Então a geração começa em `atual` e vai até o fim.
 */
export function gerarParcelas(
  descricao: string,
  total: number,
  atual: number,
  periodo: PeriodoParcela,
  primeiraData: string,
): ParcelaGerada[] {
  const parcelas: ParcelaGerada[] = [];

  for (let n = atual; n <= total; n++) {
    const passos = n - atual;
    const date =
      periodo === 'mensal'
        ? somaMeses(primeiraData, passos)
        : soma(primeiraData, passos * (periodo === 'quinzenal' ? 15 : 7));

    parcelas.push({ desc: `${descricao} (${n}/${total})`, date, numero: n });
  }

  return parcelas;
}
