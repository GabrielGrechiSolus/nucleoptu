import { concluido, ehReport, type CartaoQuadro } from '../bmQuadro';
import type { ItemFila } from './classifica';

export const LIMITE_FILA = 130;
export const DIAS_ANTIGO = [15, 30, 60, 90];

export type Bomba = 'estourado' | 'antigo' | 'fechado-bm';

export const ROTULO_BOMBA: Record<Bomba, string> = { estourado: 'SLA estourado', antigo: 'Aberto há muito tempo', 'fechado-bm': 'Fechado no BM' };

const digitos = (v: string) => v.replace(/\D/g, '');

function porChamado(cartoes: CartaoQuadro[]): Map<string, CartaoQuadro[]> {
  const mapa = new Map<string, CartaoQuadro[]>();
  for (const c of cartoes) {
    const numero = digitos(c.numero ?? '');
    if (numero && !ehReport(c)) mapa.set(numero, [...(mapa.get(numero) ?? []), c]);
  }
  return mapa;
}

export function fechadosNoBm(cartoes: CartaoQuadro[]): Set<string> {
  return new Set([...porChamado(cartoes)].filter(([, lista]) => lista.every(concluido)).map(([numero]) => numero));
}

export function soNoBm(cartoes: CartaoQuadro[], itens: ItemFila[]): CartaoQuadro[] {
  const naFila = new Set(itens.map((i) => i.numero));
  return [...porChamado(cartoes)]
    .filter(([numero, lista]) => !naFila.has(numero) && lista.some((c) => !concluido(c)))
    .map(([, lista]) => lista.find((c) => !concluido(c))!)
    .sort((a, b) => b.numero.localeCompare(a.numero));
}

export function bombasDe(item: ItemFila, diasAntigo: number, fechados: Set<string>): Bomba[] {
  return [
    ...(item.faixa === 'vencido' ? ['estourado' as const] : []),
    ...(item.dias !== null && item.dias > diasAntigo ? ['antigo' as const] : []),
    ...(fechados.has(item.numero) ? ['fechado-bm' as const] : []),
  ];
}
