import { assuntoDe, type ItemFila, type LinhaRelatusFila } from '../chamados/verificacao/classifica';
import { semAnalista, type Analise, type Contagem } from './analise';

const DIA_MS = 86_400_000;

export function periodoLivre(inicio: string, fim: string): { inicio: string; fim: string; inicioAnterior: string; fimAnterior: string } | null {
  const a = Date.parse(`${inicio}T12:00:00Z`);
  const b = Date.parse(`${fim}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) return null;
  const dias = Math.round((b - a) / DIA_MS) + 1;
  if (dias > 400) return null;
  const dia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { inicio, fim, inicioAnterior: dia(a - dias * DIA_MS), fimAnterior: dia(a - DIA_MS) };
}

export interface DesempenhoPessoa {
  nome: string;
  emCarteira: number;
  abertosNoPeriodo: number;
  fechados: number;
  saldo: number;
}

const chaveDoNome = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

export function desempenhoPorPessoa(a: Analise): { linhas: DesempenhoPessoa[]; fechadosEstimado: boolean; fechadosForaDoRelatorio: number } {
  const pessoas = new Map<string, DesempenhoPessoa>();
  const pessoa = (nome: string) => {
    const chave = chaveDoNome(nome);
    if (!pessoas.has(chave)) pessoas.set(chave, { nome: nome.trim(), emCarteira: 0, abertosNoPeriodo: 0, fechados: 0, saldo: 0 });
    return pessoas.get(chave) as DesempenhoPessoa;
  };
  for (const l of a.abertos) if (!semAnalista(l)) pessoa(l.operador).emCarteira++;
  for (const l of a.doPeriodo) if (l.operador && !/^\./.test(l.operador)) pessoa(l.operador).abertosNoPeriodo++;
  const abertos = new Set(a.abertos.map((l) => String(l.numero)));
  const estimado = a.fechadosPorAnalista === null;
  const fechados: Contagem[] = a.fechadosPorAnalista ?? contaPor(a.doPeriodo.filter((l) => !abertos.has(String(l.numero)) && l.operador && !/^\./.test(l.operador)), (l) => l.operador);
  for (const f of fechados) pessoa(f.nome).fechados += f.quantidade;
  const linhas = [...pessoas.values()].map((p) => ({ ...p, saldo: p.fechados - p.abertosNoPeriodo }));
  const somados = linhas.reduce((n, l) => n + l.fechados, 0);
  const fechadosForaDoRelatorio = !estimado && !a.restrito && typeof a.fechadosNoPeriodo === 'number' ? Math.max(0, a.fechadosNoPeriodo - somados) : 0;
  return { linhas: linhas.sort((x, y) => y.fechados - x.fechados || x.nome.localeCompare(y.nome, 'pt-BR')), fechadosEstimado: estimado, fechadosForaDoRelatorio };
}

export interface TempoESla {
  tmaDias: number | null;
  medidos: number;
  comRelogio: number;
  vencidos: number;
  noPrazo: number | null;
}

export function tempoESlaPorPessoa(a: Analise, itens: ItemFila[]): Map<string, TempoESla> {
  const mapa = new Map<string, TempoESla & { soma: number }>();
  const de = (nome: string) => {
    if (!mapa.has(nome)) mapa.set(nome, { tmaDias: null, medidos: 0, comRelogio: 0, vencidos: 0, noPrazo: null, soma: 0 });
    return mapa.get(nome) as TempoESla & { soma: number };
  };
  const abertos = new Set(a.abertos.map((l) => String(l.numero)));
  for (const l of a.doPeriodo) {
    const inicio = Date.parse(l.dataAbertura);
    const fim = Date.parse(l.dataConclusao ?? '');
    if (abertos.has(String(l.numero)) || !l.operador || /^\./.test(l.operador) || !Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) continue;
    const p = de(l.operador);
    p.soma += (fim - inicio) / DIA_MS;
    p.medidos++;
  }
  for (const i of itens) {
    if (i.local !== 'mesa' || i.faixa === 'sem' || i.faixa === 'pausado') continue;
    const p = de(i.operador);
    p.comRelogio++;
    if (i.faixa === 'vencido') p.vencidos++;
  }
  return new Map([...mapa].map(([nome, { soma, ...p }]) => [nome, {
    ...p,
    tmaDias: p.medidos ? Math.round((soma / p.medidos) * 10) / 10 : null,
    noPrazo: p.comRelogio ? Math.round(((p.comRelogio - p.vencidos) / p.comRelogio) * 100) : null,
  }]));
}

function contaPor(linhas: LinhaRelatusFila[], chave: (l: LinhaRelatusFila) => string): Contagem[] {
  const mapa = new Map<string, number>();
  for (const l of linhas) mapa.set(chave(l), (mapa.get(chave(l)) ?? 0) + 1);
  return [...mapa].map(([nome, quantidade]) => ({ nome, quantidade }));
}

export type Gravidade = 'investigar' | 'atencao' | 'normal';

export interface AssuntoRepetido {
  assunto: string;
  total: number;
  porPessoa: Contagem[];
  porCliente: Contagem[];
  gravidade: Gravidade;
}

export const LIMITE_ATENCAO = 3;
export const LIMITE_INVESTIGAR = 6;

export const gravidadeDe = (quantidade: number): Gravidade => (quantidade >= LIMITE_INVESTIGAR ? 'investigar' : quantidade >= LIMITE_ATENCAO ? 'atencao' : 'normal');

export function assuntosRepetidos(a: Analise, minimo = LIMITE_ATENCAO): AssuntoRepetido[] {
  const unicos = new Map<string, LinhaRelatusFila>();
  for (const l of [...a.doPeriodo, ...a.abertos]) unicos.set(String(l.numero), l);
  const porAssunto = new Map<string, LinhaRelatusFila[]>();
  for (const l of unicos.values()) {
    const assunto = assuntoDe(l.titulo);
    if (assunto) porAssunto.set(assunto, [...(porAssunto.get(assunto) ?? []), l]);
  }
  const ordena = (c: Contagem[]) => c.sort((x, y) => y.quantidade - x.quantidade || x.nome.localeCompare(y.nome, 'pt-BR'));
  return [...porAssunto]
    .map(([assunto, linhas]) => {
      const porPessoa = ordena(contaPor(linhas.filter((l) => l.operador && !/^\./.test(l.operador)), (l) => l.operador));
      const maior = Math.max(porPessoa[0]?.quantidade ?? 0, 0);
      return { assunto, total: linhas.length, porPessoa, porCliente: ordena(contaPor(linhas, (l) => l.cliente || 'Sem cliente')), gravidade: gravidadeDe(Math.max(maior, linhas.length >= minimo ? minimo : 0)) };
    })
    .filter((r) => r.total >= minimo)
    .sort((x, y) => y.total - x.total || x.assunto.localeCompare(y.assunto, 'pt-BR'));
}

export interface ResumoSla {
  comRelogio: number;
  vencidos: number;
  ate8: number;
  ate24: number;
  mais24: number;
  pausados: number;
  semRelogio: number;
  noPrazo: number | null;
  antigos: number;
  vencidosPorPessoa: Contagem[];
}

export function resumoSla(itens: ItemFila[], diasAntigo = 30): ResumoSla {
  const conta = (faixa: ItemFila['faixa']) => itens.filter((i) => i.faixa === faixa).length;
  const vencidos = conta('vencido');
  const comRelogio = vencidos + conta('ate8') + conta('ate24') + conta('mais24');
  return {
    comRelogio,
    vencidos,
    ate8: conta('ate8'),
    ate24: conta('ate24'),
    mais24: conta('mais24'),
    pausados: conta('pausado'),
    semRelogio: conta('sem'),
    noPrazo: comRelogio ? Math.round(((comRelogio - vencidos) / comRelogio) * 100) : null,
    antigos: itens.filter((i) => (i.dias ?? 0) > diasAntigo).length,
    vencidosPorPessoa: contaPor(itens.filter((i) => i.faixa === 'vencido' && i.local === 'mesa').map((i) => ({ operador: i.operador }) as LinhaRelatusFila), (l) => l.operador).sort((x, y) => y.quantidade - x.quantidade),
  };
}

export interface EntradaLeituras {
  abertosNoPeriodo: number;
  fechadosNoPeriodo: number;
  abertosAnterior: number | null;
  fechadosAnterior: number | null;
  semAnalista: number;
  sla: ResumoSla | null;
}

export function leituras(e: EntradaLeituras): string[] {
  const texto: string[] = [];
  const saldo = e.fechadosNoPeriodo - e.abertosNoPeriodo;
  if (saldo < 0) texto.push(`Entraram ${e.abertosNoPeriodo} chamados e saíram ${e.fechadosNoPeriodo}: a fila cresceu em ${-saldo}.`);
  else if (saldo > 0) texto.push(`Saíram ${e.fechadosNoPeriodo} chamados e entraram ${e.abertosNoPeriodo}: a fila diminuiu em ${saldo}.`);
  else texto.push(`Entraram e saíram ${e.abertosNoPeriodo} chamados: a fila ficou estável.`);
  if (e.fechadosAnterior !== null && e.fechadosAnterior > 0 && e.fechadosNoPeriodo < e.fechadosAnterior * 0.8) texto.push(`Os fechamentos caíram ${Math.round((1 - e.fechadosNoPeriodo / e.fechadosAnterior) * 100)}% em relação ao período anterior (${e.fechadosAnterior}).`);
  if (e.abertosAnterior !== null && e.abertosAnterior > 0 && e.abertosNoPeriodo > e.abertosAnterior * 1.2) texto.push(`A entrada de chamados subiu ${Math.round((e.abertosNoPeriodo / e.abertosAnterior - 1) * 100)}% em relação ao período anterior (${e.abertosAnterior}).`);
  if (e.semAnalista > 0) texto.push(`${e.semAnalista} chamado(s) pendente(s) estão sem analista.`);
  if (e.sla && e.sla.vencidos > 0) texto.push(`${e.sla.vencidos} chamado(s) estão com o SLA vencido; ${e.sla.noPrazo ?? 0}% dos que têm relógio seguem no prazo.`);
  if (e.sla && e.sla.antigos > 0) texto.push(`${e.sla.antigos} chamado(s) abertos há mais de 30 dias.`);
  return texto;
}
