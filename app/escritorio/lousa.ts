import { avaliaMeta, mesDe } from './meta';

export type Escopo = 'semana' | 'mes' | 'ano';

export const ROTULO_ESCOPO: Record<Escopo, string> = { semana: 'Semana', mes: 'Mês', ano: 'Ano' };

export interface RegistroLousa {
  id: string;
  tipo: string;
  titulo?: string;
  texto?: string;
  escopo?: Escopo;
  periodo?: string;
  semana?: string;
  concluida?: boolean;
  participanteUid?: string;
  participanteNome?: string;
  data?: string;
  mes?: string;
  metaChamados?: number;
  chamadosAbertos?: number;
  salgadoPago?: boolean;
  criadoPor?: string;
  criadoPorNome?: string;
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const dataLocal = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;

export function semanaDe(data: Date): string {
  const segunda = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  segunda.setDate(segunda.getDate() - ((segunda.getDay() + 6) % 7));
  return dataLocal(segunda);
}

export const periodoDe = (escopo: Escopo, data: Date) => (escopo === 'semana' ? semanaDe(data) : escopo === 'mes' ? mesDe(data) : String(data.getFullYear()));

export function rotuloPeriodo(escopo: Escopo, periodo: string): string {
  if (escopo === 'ano') return periodo;
  if (escopo === 'mes') return periodo.split('-').reverse().join('/');
  const [, m, d] = periodo.split('-');
  return `semana de ${d}/${m}`;
}

export const metasDaSemana = (registros: RegistroLousa[], agora: Date) => registros.filter((r) => r.tipo === 'meta-semana' && r.semana === semanaDe(agora));

export const observacoesAtuais = (registros: RegistroLousa[], escopo: Escopo, agora: Date) =>
  registros.filter((r) => r.tipo === 'observacao' && r.escopo === escopo && r.periodo === periodoDe(escopo, agora));

export function salgadinhosPendentes(registros: RegistroLousa[], agora: Date): RegistroLousa[] {
  return registros.filter((r) => {
    if (r.salgadoPago !== false) return false;
    if (r.tipo === 'meta') return avaliaMeta(r.metaChamados, r.chamadosAbertos, r.mes, mesDe(agora)).situacao === 'batida';
    return r.tipo === 'salgadinho' || r.tipo === 'ferias' || r.tipo === 'experiencia';
  });
}

export function motivoSalgadinho(r: RegistroLousa): string {
  if (r.tipo === 'salgadinho') return r.texto || r.titulo || 'Salgadinho';
  if (r.tipo === 'meta') return `Meta batida · ${r.mes}`;
  return [r.titulo, r.data?.split('-').reverse().join('/')].filter(Boolean).join(' · ');
}
