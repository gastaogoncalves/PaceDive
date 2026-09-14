import { Ionicons } from '@expo/vector-icons';
import type { AssetKind } from '../data/types';

// Cada tipo de bem tem campos que só fazem sentido pra ele: imóvel tem
// endereço e IPTU, moto tem placa e quilometragem. Isso vive aqui, e a tela
// monta o formulário a partir desta definição — acrescentar um tipo novo é
// acrescentar uma entrada aqui, sem mexer em tela nem em banco.

export interface CampoDef {
  chave: string;
  rotulo: string;
  placeholder?: string;
  /** 'numero' abre o teclado numérico; 'texto' é o padrão. */
  teclado?: 'texto' | 'numero';
}

export const CAMPOS_POR_TIPO: Record<AssetKind, CampoDef[]> = {
  imovel: [
    { chave: 'endereco', rotulo: 'Endereço', placeholder: 'Rua, número' },
    { chave: 'cidade', rotulo: 'Cidade', placeholder: 'São Paulo' },
    { chave: 'area', rotulo: 'Área (m²)', placeholder: '70', teclado: 'numero' },
    { chave: 'quartos', rotulo: 'Quartos', placeholder: '2', teclado: 'numero' },
    { chave: 'iptu', rotulo: 'IPTU anual (R$)', placeholder: '1200,00', teclado: 'numero' },
    { chave: 'matricula', rotulo: 'Matrícula', placeholder: 'nº do registro' },
  ],
  veiculo: [
    { chave: 'marca', rotulo: 'Marca e modelo', placeholder: 'Honda CB 300' },
    { chave: 'ano', rotulo: 'Ano', placeholder: '2024', teclado: 'numero' },
    { chave: 'placa', rotulo: 'Placa', placeholder: 'ABC1D23' },
    { chave: 'km', rotulo: 'Quilometragem', placeholder: '12000', teclado: 'numero' },
    { chave: 'ipva', rotulo: 'IPVA anual (R$)', placeholder: '600,00', teclado: 'numero' },
    { chave: 'seguro', rotulo: 'Seguro mensal (R$)', placeholder: '150,00', teclado: 'numero' },
  ],
  outro: [
    { chave: 'descricao', rotulo: 'Descrição', placeholder: 'O que é' },
    { chave: 'local', rotulo: 'Onde está', placeholder: 'opcional' },
  ],
};

export const ICONE_POR_TIPO: Record<AssetKind, keyof typeof Ionicons.glyphMap> = {
  imovel: 'home',
  veiculo: 'bicycle',
  outro: 'cube',
};

/** Linha de resumo exibida no card, montada com o que o tipo tem de mais útil. */
export function resumoDoBem(kind: AssetKind, details: Record<string, string>): string {
  const d = (k: string) => details[k]?.trim();

  if (kind === 'imovel') {
    return [d('cidade'), d('area') && `${d('area')} m²`, d('quartos') && `${d('quartos')} quartos`]
      .filter(Boolean)
      .join(' · ');
  }
  if (kind === 'veiculo') {
    return [d('marca'), d('ano'), d('placa')].filter(Boolean).join(' · ');
  }
  return [d('descricao'), d('local')].filter(Boolean).join(' · ');
}
