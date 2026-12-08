const BANCO = 'nucleoptu';
const LOJA = 'listas';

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

async function executa<T>(modo: IDBTransactionMode, acao: (loja: IDBObjectStore) => IDBRequest): Promise<T | null> {
  const banco = await abre();
  if (!banco) return null;
  return new Promise((resolve) => {
    try {
      const transacao = banco.transaction(LOJA, modo);
      const pedido = acao(transacao.objectStore(LOJA));
      transacao.oncomplete = () => { banco.close(); resolve((pedido.result as T) ?? null); };
      transacao.onerror = transacao.onabort = () => { banco.close(); resolve(null); };
    } catch {
      banco.close();
      resolve(null);
    }
  });
}

export const leCache = <T>(chave: string) => executa<T>('readonly', (loja) => loja.get(chave));
export const gravaCache = async (chave: string, valor: unknown) => { await executa('readwrite', (loja) => loja.put(valor, chave)); };
export const limpaCacheLocal = async () => { await executa('readwrite', (loja) => loja.clear()); };
