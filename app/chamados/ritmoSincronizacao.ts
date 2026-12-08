export const INTERVALO_SINCRONIZACAO = 60 * 60_000;

export function quadroSincronizadoHaPouco(meta: { sincronizadoEm?: string } | null, agora: number = Date.now()): boolean {
  const quando = Date.parse(meta?.sincronizadoEm ?? '');
  return Number.isFinite(quando) && agora - quando < INTERVALO_SINCRONIZACAO;
}
