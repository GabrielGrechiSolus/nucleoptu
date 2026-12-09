import type { DesempenhoPessoa } from './indicadores';

export interface Metas {
  fechadosPorPessoa: number;
  fechadosEquipe: number;
  slaMinimo: number;
  porPessoa: Record<string, number>;
}

export const METAS_VAZIAS: Metas = { fechadosPorPessoa: 0, fechadosEquipe: 0, slaMinimo: 0, porPessoa: {} };

const inteiro = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

export function metasDe(bruto: unknown): Metas {
  const b = (bruto ?? {}) as Partial<Metas>;
  const porPessoa = Object.fromEntries(Object.entries(b.porPessoa ?? {}).map(([nome, v]) => [nome, inteiro(v)] as [string, number]).filter(([, v]) => v > 0));
  return { fechadosPorPessoa: inteiro(b.fechadosPorPessoa), fechadosEquipe: inteiro(b.fechadosEquipe), slaMinimo: Math.min(100, inteiro(b.slaMinimo)), porPessoa };
}

export interface ResultadoMeta {
  nome: string;
  fechados: number;
  meta: number;
  percentual: number;
  batida: boolean;
}

export const metaDaPessoa = (m: Metas, nome: string) => m.porPessoa[nome] || m.fechadosPorPessoa;

export function avaliaPessoas(linhas: DesempenhoPessoa[], metas: Metas): ResultadoMeta[] {
  return linhas
    .map((l) => ({ nome: l.nome, fechados: l.fechados, meta: metaDaPessoa(metas, l.nome) }))
    .filter((r) => r.meta > 0)
    .map((r) => ({ ...r, percentual: Math.round((r.fechados / r.meta) * 100), batida: r.fechados >= r.meta }))
    .sort((a, b) => b.percentual - a.percentual || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface ResultadoEquipe {
  fechados: number;
  meta: number;
  batida: boolean;
  noPrazo: number | null;
  slaMinimo: number;
  slaBatido: boolean | null;
}

export function avaliaEquipe(fechados: number, noPrazo: number | null, metas: Metas): ResultadoEquipe {
  return {
    fechados,
    meta: metas.fechadosEquipe,
    batida: metas.fechadosEquipe > 0 && fechados >= metas.fechadosEquipe,
    noPrazo,
    slaMinimo: metas.slaMinimo,
    slaBatido: metas.slaMinimo > 0 && noPrazo !== null ? noPrazo >= metas.slaMinimo : null,
  };
}

export interface PontoMensal {
  mes: string;
  abertos: number;
  fechados: number;
}

export function mesesRecentes(quantidade: number, hoje: string): { mes: string; inicio: string; fim: string }[] {
  const [ano, mes] = hoje.split('-').map(Number);
  return Array.from({ length: quantidade }, (_, i) => {
    const d = new Date(Date.UTC(ano, mes - 1 - (quantidade - 1 - i), 1, 12));
    const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12));
    const iso = (x: Date) => x.toISOString().slice(0, 10);
    const fim = i === quantidade - 1 ? hoje : iso(ultimo);
    return { mes: iso(d).slice(0, 7), inicio: iso(d), fim };
  });
}
