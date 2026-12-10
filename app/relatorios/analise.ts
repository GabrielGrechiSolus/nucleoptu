import { classificaLinha, type LinhaRelatusFila } from '../chamados/verificacao/classifica';

export const PERIODOS = [
  { meses: 1, rotulo: 'Mensal' },
  { meses: 2, rotulo: 'Bimestral' },
  { meses: 3, rotulo: 'Trimestral' },
  { meses: 6, rotulo: 'Semestral' },
] as const;

export type Meses = (typeof PERIODOS)[number]['meses'];

export const mesesValidos = (v: unknown): Meses | null => PERIODOS.find((p) => String(p.meses) === String(v))?.meses ?? null;

export interface Contagem {
  nome: string;
  quantidade: number;
}

export interface Analise {
  restrito?: boolean;
  perfil: string;
  inicio: string;
  fim: string;
  lidoEm: string;
  avisos: string[];
  abertos: LinhaRelatusFila[];
  doPeriodo: LinhaRelatusFila[];
  fechadosPorAnalista: Contagem[] | null;
  padrinhos?: Padrinho[] | null;
  fechadosNoPeriodo: number | null;
  anterior: { abertos: number | null; fechados: number | null };
}

const dia = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export function periodoDe(meses: number, agora: Date): { inicio: string; fim: string; inicioAnterior: string; fimAnterior: string } {
  const [ano, mes] = dia(agora).split('-').map(Number);
  const primeiro = (deslocamento: number) => dia(new Date(Date.UTC(ano, mes - 1 + deslocamento, 1, 12)));
  const ultimo = (deslocamento: number) => dia(new Date(Date.UTC(ano, mes - 1 + deslocamento, 0, 12)));
  return { inicio: primeiro(1 - meses), fim: dia(agora), inicioAnterior: primeiro(1 - 2 * meses), fimAnterior: ultimo(1 - meses) };
}

const numero = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function fechadosPorAnalistaDe(linhas: unknown): Contagem[] {
  return (Array.isArray(linhas) ? linhas : [])
    .map((l: Record<string, unknown>) => ({ nome: String(l.analista ?? '').trim(), quantidade: numero(l.qtdFechados) }))
    .filter((c) => c.nome && c.quantidade > 0)
    .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface Padrinho {
  nome: string;
  diasSolus: number;
  fechados: number;
  coeficiente: string;
  estourados: number;
  tma: string;
  encaminhados: number;
  devolvidos: number;
  pendenteCliente: string;
}

const textoDe = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

export function padrinhosDe(linhas: unknown): Padrinho[] {
  return (Array.isArray(linhas) ? linhas : [])
    .map((l: Record<string, unknown>) => ({
      nome: textoDe(l.analista),
      diasSolus: numero(l.diasSolus),
      fechados: numero(l.qtdFechados),
      coeficiente: textoDe(l.coeficiente),
      estourados: numero(l.totalEstouro),
      tma: textoDe(l.tma),
      encaminhados: numero(l.totalEncaminhados),
      devolvidos: numero(l.totalDevolucao),
      pendenteCliente: textoDe(l.percPendenteCliente),
    }))
    .filter((p) => p.nome)
    .sort((a, b) => b.fechados - a.fechados || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function totalFechadoDe(linhas: unknown): number | null {
  return Array.isArray(linhas) ? linhas.reduce((n: number, l: Record<string, unknown>) => n + numero(l.fechado), 0) : null;
}

export const semAnalista = (l: LinhaRelatusFila) => classificaLinha(l, new Map(), 0).local !== 'mesa';

export function conta(linhas: LinhaRelatusFila[], chave: (l: LinhaRelatusFila) => string): Contagem[] {
  const mapa = new Map<string, number>();
  for (const l of linhas) mapa.set(chave(l), (mapa.get(chave(l)) ?? 0) + 1);
  return [...mapa].map(([nome, quantidade]) => ({ nome, quantidade })).sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface Resumo {
  pendentes: number;
  semAnalista: number;
  abertosNoPeriodo: number;
  fechadosNoPeriodo: number;
  aindaAbertosDoPeriodo: number;
  fechadosPorAnalista: Contagem[];
  fechadosPorAnalistaEstimado: boolean;
  semAnalistaPorFila: Contagem[];
  porCliente: { nome: string; pendentes: number; doPeriodo: number }[];
  porModalidade: { nome: string; pendentes: number; doPeriodo: number }[];
}

function cruza(abertos: LinhaRelatusFila[], doPeriodo: LinhaRelatusFila[], chave: (l: LinhaRelatusFila) => string) {
  const pendentes = new Map(conta(abertos, chave).map((c) => [c.nome, c.quantidade]));
  const periodo = new Map(conta(doPeriodo, chave).map((c) => [c.nome, c.quantidade]));
  return [...new Set([...pendentes.keys(), ...periodo.keys()])]
    .map((nome) => ({ nome, pendentes: pendentes.get(nome) ?? 0, doPeriodo: periodo.get(nome) ?? 0 }))
    .sort((a, b) => b.pendentes + b.doPeriodo - (a.pendentes + a.doPeriodo) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function resume(a: Analise): Resumo {
  const abertos = new Set(a.abertos.map((l) => String(l.numero)));
  const fechadosDoPeriodo = a.doPeriodo.filter((l) => !abertos.has(String(l.numero)));
  const sem = a.abertos.filter(semAnalista);
  const estimado = a.fechadosPorAnalista === null;
  return {
    pendentes: a.abertos.length,
    semAnalista: sem.length,
    abertosNoPeriodo: a.doPeriodo.length,
    fechadosNoPeriodo: a.fechadosNoPeriodo ?? fechadosDoPeriodo.length,
    aindaAbertosDoPeriodo: a.doPeriodo.length - fechadosDoPeriodo.length,
    fechadosPorAnalista: a.fechadosPorAnalista ?? conta(fechadosDoPeriodo, (l) => l.operador || 'Sem operador'),
    fechadosPorAnalistaEstimado: estimado,
    semAnalistaPorFila: conta(sem, (l) => l.operador || 'Sem operador'),
    porCliente: cruza(a.abertos, a.doPeriodo, (l) => l.cliente || 'Sem cliente'),
    porModalidade: cruza(a.abertos, a.doPeriodo, (l) => l.modalidade || 'Sem modalidade'),
  };
}
