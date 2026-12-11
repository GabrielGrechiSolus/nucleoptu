import type { ReuniaoProgramada } from '../escritorio/planta';
import { urlSegura } from '../escritorio/url';

export interface SalaResolvida {
  nome: string;
  link: string;
  gravacoes: string;
  ata: string;
  encerrada: boolean;
  anfitriaoUid: string;
  anfitriaoNome: string;
  programada: boolean;
}

const PADRAO_PROGRAMADA = /^reuniao-(.+)-\d{4}-\d{2}-\d{2}$/;

export const reuniaoDaSala = (salaId: string, reunioes: ReuniaoProgramada[]) => {
  const id = salaId.match(PADRAO_PROGRAMADA)?.[1];
  return id ? reunioes.find((r) => r.id === id) : undefined;
};

export function resolveSala(salaId: string, dados: Record<string, unknown> | undefined, reunioes: ReuniaoProgramada[]): SalaResolvida {
  const programada = reuniaoDaSala(salaId, reunioes);
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const anfitriaoNome = texto(dados?.anfitriaoNome);
  return {
    nome: texto(dados?.nome) || programada?.nome || (anfitriaoNome ? `Reunião de ${anfitriaoNome}` : 'Reunião'),
    link: urlSegura(dados?.link) || programada?.link || '',
    gravacoes: urlSegura(dados?.gravacoes) || programada?.gravacoes || '',
    ata: texto(dados?.ata),
    encerrada: dados?.status === 'encerrada',
    anfitriaoUid: texto(dados?.anfitriaoUid),
    anfitriaoNome,
    programada: !!programada || PADRAO_PROGRAMADA.test(salaId),
  };
}
