import { INTERVALO_SINCRONIZACAO } from '../ritmoSincronizacao';
import type { Fonte } from './executaConsultas';

export const INTERVALO_TENTATIVA_MS = 5 * 60_000;
export const TEMPO_TRAVA_MS = 20 * 60_000;

export interface MarcaAutomatica {
  tentativaEm: number;
  sucessoEm: number;
}

export function estaNaHora(marca: Partial<MarcaAutomatica> | null, agora: number): boolean {
  const sucesso = marca?.sucessoEm ?? 0;
  const tentativa = marca?.tentativaEm ?? 0;
  return agora - sucesso >= INTERVALO_SINCRONIZACAO && agora - tentativa >= INTERVALO_TENTATIVA_MS;
}

export function travaAtiva(trava: number, agora: number): boolean {
  return trava > 0 && agora - trava < TEMPO_TRAVA_MS;
}

export interface Pre {
  chaveBm: boolean;
  podeRelatus: boolean;
  gitUser: string;
  semGit: boolean;
}

export function fontesDisponiveis({ chaveBm, podeRelatus, gitUser, semGit }: Pre): Fonte[] {
  const git = !!gitUser && !semGit;
  return [...(chaveBm ? ['bm' as const] : []), ...(podeRelatus ? ['relatus' as const] : []), ...(git ? ['pr' as const, 'revision' as const] : [])];
}
