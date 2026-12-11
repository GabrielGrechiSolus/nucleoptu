import { urlSegura } from './url';

export { urlSegura };

export const LIMITE_ATA = 4000;

export interface EntradaHistorico {
  id: string;
  nome: string;
  dia: string;
  inicio: string;
  fim: string;
  anfitriao: string;
  status: 'aberta' | 'encerrada';
  link: string;
  gravacoes: string;
  ata: string;
  membros: string[];
  criadaEm: number;
}

export const dataBrDoDia = (dia: string) => (/^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia.split('-').reverse().join('/') : dia);

export const diaDaSala = (salaId: string, hoje: Date) => salaId.match(/(\d{4}-\d{2}-\d{2})$/)?.[1] ?? hoje.toLocaleDateString('en-CA');

export function entradaDoHistorico(id: string, d: Record<string, unknown>, hoje = new Date()): EntradaHistorico | null {
  if (d.status === 'excluida') return null;
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const criada = (d.criadaEm as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
  const anfitriao = texto(d.anfitriaoNome);
  return {
    id,
    nome: texto(d.nome) || (anfitriao ? `Reunião de ${anfitriao}` : 'Reunião'),
    dia: texto(d.dia) || (criada ? diaDaSala(id, new Date(criada)) : diaDaSala(id, hoje)),
    inicio: texto(d.inicio),
    fim: texto(d.fim),
    anfitriao,
    status: d.status === 'encerrada' ? 'encerrada' : 'aberta',
    link: urlSegura(d.link),
    gravacoes: urlSegura(d.gravacoes),
    ata: texto(d.ata).slice(0, LIMITE_ATA),
    membros: (Array.isArray(d.membros) ? d.membros : []).filter((m): m is string => typeof m === 'string'),
    criadaEm: criada,
  };
}
