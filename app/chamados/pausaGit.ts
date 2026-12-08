const PAUSA_MS = 30 * 60_000;
let ate = 0;

export const gitEmPausa = () => Date.now() < ate;

export function registraRespostaGit(status: number): void {
  if (status === 429 || status === 503) ate = Date.now() + PAUSA_MS;
}

export const retomaGit = () => {
  ate = 0;
};
