import type { ItemFila } from '../chamados/verificacao/classifica';
import { normaliza } from '../busca/motor';

export type OrdemFila = 'tempo' | 'prioridade' | 'dias';

const ORDEM_FAIXA = ['vencido', 'ate8', 'ate24', 'mais24', 'pausado', 'sem'];

export function pesoPrioridade(p = ''): number {
  const t = normaliza(p);
  if (/critic|urgent|emergenc/.test(t)) return 0;
  if (/alta/.test(t)) return 1;
  if (/media|normal/.test(t)) return 2;
  if (/baixa/.test(t)) return 3;
  return 4;
}

const porTempo = (a: ItemFila, b: ItemFila) => ORDEM_FAIXA.indexOf(a.faixa) - ORDEM_FAIXA.indexOf(b.faixa) || (a.horas ?? Infinity) - (b.horas ?? Infinity);
const porDias = (a: ItemFila, b: ItemFila) => (b.dias ?? -1) - (a.dias ?? -1);

export function ordenaMinhaFila(itens: ItemFila[], ordem: OrdemFila): ItemFila[] {
  const criterios = { tempo: [porTempo, porDias], prioridade: [(a: ItemFila, b: ItemFila) => pesoPrioridade(a.prioridade) - pesoPrioridade(b.prioridade), porTempo, porDias], dias: [porDias, porTempo] }[ordem];
  return [...itens].sort((a, b) => criterios.reduce((r, c) => r || c(a, b), 0));
}
