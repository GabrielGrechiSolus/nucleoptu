export interface Inclinacao {
  x: number;
  y: number;
}

export const LIMITE_INCLINACAO = 9;
export const ZOOM_MIN = 0.8;
export const ZOOM_MAX = 1.4;

const limita = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const arredonda = (v: number) => Math.round(v * 100) / 100 + 0;

export function inclinacaoDoPonteiro(px: number, py: number, retangulo: { left: number; top: number; width: number; height: number }): Inclinacao {
  if (retangulo.width <= 0 || retangulo.height <= 0) return { x: 0, y: 0 };
  const dx = limita((px - retangulo.left) / retangulo.width, 0, 1) - 0.5;
  const dy = limita((py - retangulo.top) / retangulo.height, 0, 1) - 0.5;
  return { x: arredonda(-dy * 2 * LIMITE_INCLINACAO), y: arredonda(dx * 2 * LIMITE_INCLINACAO) };
}

export const ajustaZoom = (atual: number, passo: number) => Math.round(limita(atual + passo, ZOOM_MIN, ZOOM_MAX) * 100) / 100;
