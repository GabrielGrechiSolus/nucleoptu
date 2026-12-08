import { gravaCache, leCache } from './cacheLocal';

const RECARGA_COMPLETA_MS = 24 * 60 * 60_000;
const FOLGA_MS = 5 * 60_000;

interface Guardada<T> {
  itens: Record<string, T>;
  marca: number;
  completaEm: number;
}

interface Opcoes<T> {
  nome: string;
  idDe: (item: T) => string;
  marcaDe: (item: T) => number;
  leTudo: () => Promise<T[]>;
  leDesde: (marca: number) => Promise<T[]>;
  folgaMs?: number;
}

export async function listaIncremental<T>({ nome, idDe, marcaDe, leTudo, leDesde, folgaMs = FOLGA_MS }: Opcoes<T>): Promise<T[]> {
  const salva = await leCache<Guardada<T>>(nome);
  const completa = !salva?.marca || Date.now() - salva.completaEm >= RECARGA_COMPLETA_MS;
  const lidos = completa ? await leTudo() : await leDesde(salva.marca - folgaMs);
  const itens = completa ? {} : { ...salva.itens };
  for (const item of lidos) itens[idDe(item)] = item;
  const marca = lidos.reduce((maior, item) => Math.max(maior, marcaDe(item) || 0), completa ? 0 : salva.marca);
  await gravaCache(nome, { itens, marca, completaEm: completa ? Date.now() : salva.completaEm });
  return Object.values(itens);
}
