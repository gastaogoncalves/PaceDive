import { BadRequest } from './http';

// Validação de um lugar do Contador (nome, coordenadas, raio de chegada).

export function lerLugar(
  body: Record<string, unknown>,
  obrigatorio: boolean,
): { nome?: string; lat?: number; lng?: number; raio?: number; endereco?: string | null; setor?: string | null } {
  const out: { nome?: string; lat?: number; lng?: number; raio?: number; endereco?: string | null; setor?: string | null } = {};
  if (body.nome !== undefined || obrigatorio) {
    const nome = typeof body.nome === 'string' ? body.nome.trim().slice(0, 40) : '';
    if (!nome) throw new BadRequest('dê um nome pro lugar');
    out.nome = nome;
  }
  const num = (v: unknown, min: number, max: number, campo: string) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new BadRequest(`${campo} inválida`);
    return v;
  };
  if (body.lat !== undefined || obrigatorio) out.lat = num(body.lat, -90, 90, 'latitude');
  if (body.lng !== undefined || obrigatorio) out.lng = num(body.lng, -180, 180, 'longitude');
  if (body.raio !== undefined) out.raio = Math.round(num(body.raio, 50, 2000, 'distância de chegada'));
  if (body.endereco !== undefined) {
    if (body.endereco !== null && typeof body.endereco !== 'string') throw new BadRequest('endereço inválido');
    out.endereco = typeof body.endereco === 'string' && body.endereco.trim() ? body.endereco.trim().slice(0, 200) : null;
  }
  if (body.setor !== undefined) {
    if (body.setor !== null && typeof body.setor !== 'string') throw new BadRequest('setor inválido');
    out.setor = typeof body.setor === 'string' && body.setor.trim() ? body.setor.trim().slice(0, 24) : null;
  }
  return out;
}
