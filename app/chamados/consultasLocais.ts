import { auth } from '../../firebase';

const BANCO = 'nucleoptu-consultas';
const LOJA = 'itens';
const memoria = new Map<string, Record<string, unknown>>();
let fila: Promise<unknown> = Promise.resolve();

const chaveDe = (colecao: string) => `${auth?.currentUser?.uid ?? ''}:${colecao}`;

function abre(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const pedido = indexedDB.open(BANCO, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => resolve(null);
      pedido.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function executa(modo: IDBTransactionMode, acao: (loja: IDBObjectStore) => IDBRequest): Promise<unknown> {
  const banco = await abre();
  if (!banco) return undefined;
  return new Promise((resolve) => {
    try {
      const transacao = banco.transaction(LOJA, modo);
      const pedido = acao(transacao.objectStore(LOJA));
      transacao.oncomplete = () => { banco.close(); resolve(pedido.result); };
      transacao.onerror = transacao.onabort = () => { banco.close(); resolve(undefined); };
    } catch {
      banco.close();
      resolve(undefined);
    }
  });
}

export async function lerLocais<T>(colecao: string): Promise<Record<string, T>> {
  const chave = chaveDe(colecao);
  const guardado = await executa('readonly', (loja) => loja.get(chave));
  return { ...((guardado ?? memoria.get(chave) ?? {}) as Record<string, T>) };
}

export function gravaLocais<T>(colecao: string, novos: Record<string, T>): Promise<void> {
  const chave = chaveDe(colecao);
  const pedido = fila.then(async () => {
    const todos = { ...(await lerLocais<T>(colecao)), ...novos };
    memoria.set(chave, todos);
    await executa('readwrite', (loja) => loja.put(todos, chave));
  });
  fila = pedido.catch(() => undefined);
  return pedido;
}

export const limpaLocaisDaMemoria = () => memoria.clear();

export function juntaMaisNovos<T>(base: T[], locais: Record<string, T>, idDe: (item: T) => string, marcaDe: (item: T) => number): T[] {
  const todos = new Map(base.map((item) => [idDe(item), item]));
  for (const item of Object.values(locais)) {
    const atual = todos.get(idDe(item));
    if (!atual || (marcaDe(item) || 0) >= (marcaDe(atual) || 0)) todos.set(idDe(item), item);
  }
  return [...todos.values()];
}
