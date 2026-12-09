import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { criaConsultaSalva } from '../chamados/dadosSalvos';
import { consultaRelatus } from '../chamados/relatusApi';
import type { ItemFila } from '../chamados/verificacao/classifica';
import { resume, type Analise } from './analise';
import { METAS_VAZIAS, mesesRecentes, metasDe, type Metas, type PontoMensal } from './metas';

export type PeriodoRelatorio = { tipo: 'meses'; meses: 1 | 2 | 3 | 6 } | { tipo: 'livre'; inicio: string; fim: string };

const analises = criaConsultaSalva<Analise>({ nome: 'relatorios-analise', validade: () => 10 * 60_000, persiste: true, maximo: 8 });
const filas = criaConsultaSalva<{ itens: ItemFila[]; lidoEm: string; sla: boolean }>({ nome: 'relatorios-fila', validade: () => 10 * 60_000, maximo: 1 });

export const chaveDoPeriodo = (p: PeriodoRelatorio) => (p.tipo === 'meses' ? `m${p.meses}` : `l${p.inicio}_${p.fim}`);
const parametros = (p: PeriodoRelatorio): Record<string, string> => (p.tipo === 'meses' ? { meses: String(p.meses) } : { inicio: p.inicio, fim: p.fim });

export const analiseSalva = (p: PeriodoRelatorio) => analises.ultimo(chaveDoPeriodo(p));
export const lerAnalise = (p: PeriodoRelatorio, atualizar = false) => analises.obtem(chaveDoPeriodo(p), () => consultaRelatus<Analise>('analise', parametros(p)), atualizar);
export const filaSalva = () => filas.ultimo('fila');
export const lerFila = (atualizar = false) => filas.obtem('fila', () => consultaRelatus<{ itens: ItemFila[]; lidoEm: string; sla: boolean }>('fila', {}), atualizar);

const metasSalvas = criaConsultaSalva<Metas>({ nome: 'relatorios-metas', validade: () => 30 * 60_000, persiste: true, maximo: 1 });

export const lerMetas = (atualizar = false) =>
  metasSalvas.obtem('atual', async () => {
    const snap = await getDoc(doc(db, 'metas_relatorios', 'atual'));
    return snap.exists() ? metasDe(snap.data()) : METAS_VAZIAS;
  }, atualizar);

export async function gravaMetas(metas: Metas, por: string): Promise<void> {
  const limpas = metasDe(metas);
  await setDoc(doc(db, 'metas_relatorios', 'atual'), { ...limpas, atualizadoPor: por, atualizadoEm: new Date().toISOString() });
  metasSalvas.define('atual', limpas);
}

export async function lerHistorico(hoje: string, quantidade = 6, aoAvancar: (feito: number, total: number) => void = () => undefined): Promise<PontoMensal[]> {
  const meses = mesesRecentes(quantidade, hoje);
  const pontos: PontoMensal[] = [];
  for (const m of meses) {
    const a = await lerAnalise({ tipo: 'livre', inicio: m.inicio, fim: m.fim });
    const r = resume(a);
    pontos.push({ mes: m.mes, abertos: r.abertosNoPeriodo, fechados: r.fechadosNoPeriodo });
    aoAvancar(pontos.length, meses.length);
  }
  return pontos;
}
