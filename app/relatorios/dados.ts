import { criaConsultaSalva } from '../chamados/dadosSalvos';
import { consultaRelatus } from '../chamados/relatusApi';
import type { ItemFila } from '../chamados/verificacao/classifica';
import type { Analise } from './analise';

export type PeriodoRelatorio = { tipo: 'meses'; meses: 1 | 2 | 3 | 6 } | { tipo: 'livre'; inicio: string; fim: string };

const analises = criaConsultaSalva<Analise>({ nome: 'relatorios-analise', validade: () => 10 * 60_000, persiste: true, maximo: 8 });
const filas = criaConsultaSalva<{ itens: ItemFila[]; lidoEm: string; sla: boolean }>({ nome: 'relatorios-fila', validade: () => 10 * 60_000, maximo: 1 });

export const chaveDoPeriodo = (p: PeriodoRelatorio) => (p.tipo === 'meses' ? `m${p.meses}` : `l${p.inicio}_${p.fim}`);
const parametros = (p: PeriodoRelatorio): Record<string, string> => (p.tipo === 'meses' ? { meses: String(p.meses) } : { inicio: p.inicio, fim: p.fim });

export const analiseSalva = (p: PeriodoRelatorio) => analises.ultimo(chaveDoPeriodo(p));
export const lerAnalise = (p: PeriodoRelatorio, atualizar = false) => analises.obtem(chaveDoPeriodo(p), () => consultaRelatus<Analise>('analise', parametros(p)), atualizar);
export const filaSalva = () => filas.ultimo('fila');
export const lerFila = (atualizar = false) => filas.obtem('fila', () => consultaRelatus<{ itens: ItemFila[]; lidoEm: string; sla: boolean }>('fila', {}), atualizar);
