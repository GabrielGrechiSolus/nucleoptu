import type { Chamado } from '../chamados/parse';
import { ativo, rotuloDe, type Pessoa } from './comum';
import type { MesaPlanta } from './planta';

export const MESAS_POR_NUCLEO = 3;

export interface Nucleo {
  id: string;
  numero: number;
  nome: string;
  mesas: MesaPlanta[];
}

export function agrupaNucleos(mesas: MesaPlanta[], nomes: Record<string, string> = {}, porNucleo = MESAS_POR_NUCLEO): Nucleo[] {
  const nucleos: Nucleo[] = [];
  for (let i = 0; i < mesas.length; i += porNucleo) {
    const numero = nucleos.length + 1;
    nucleos.push({ id: `nucleo-${numero}`, numero, nome: nomes[`nucleo-${numero}`] || `Núcleo ${String(numero).padStart(2, '0')}`, mesas: mesas.slice(i, i + porNucleo) });
  }
  return nucleos;
}

export const dataBr = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

export function resolvidosHoje(chamados: Pick<Chamado, 'situacao' | 'atualizadoEm' | 'autoresLogin'>[], gitUser: string | undefined, hoje: Date): number {
  const login = (gitUser ?? '').trim().toLowerCase();
  if (!login) return 0;
  const dia = dataBr(hoje);
  return chamados.filter((c) => (c.situacao === 'corrigido' || c.situacao === 'encerrado') && c.atualizadoEm === dia && c.autoresLogin.some((a) => a.toLowerCase() === login)).length;
}

export interface SituacaoPessoa {
  rotulo: string;
  tipo: 'offline' | 'reuniao' | 'copa' | 'livre';
  local: string;
}

export function situacaoDaPessoa(p: Pessoa, emReuniao: boolean, hoje: Date): SituacaoPessoa {
  const local = p.homeOfficeDays?.includes(hoje.getDay()) ? 'Home office hoje' : 'No escritório hoje';
  if (!ativo(p)) return { rotulo: 'Offline', tipo: 'offline', local };
  if (emReuniao) return { rotulo: 'Em reunião', tipo: 'reuniao', local };
  if (p.status === 'pausa') return { rotulo: 'Na copa (café)', tipo: 'copa', local };
  return { rotulo: rotuloDe(p), tipo: 'livre', local };
}
