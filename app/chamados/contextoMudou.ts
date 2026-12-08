import type { Chamado } from './parse';

const SEM_EFEITO = new Set(['atualizadoEm']);
const LINHA_AUTOMATICA = /^Atualizado automaticamente em .*$/m;

function comparavel(v: unknown): unknown {
  if (Array.isArray(v)) return v.length ? v.map(comparavel) : undefined;
  if (v && typeof v === 'object') {
    const pares = Object.entries(v as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, x]) => [k, comparavel(x)])
      .filter(([, x]) => x !== undefined);
    return Object.fromEntries(pares);
  }
  if (typeof v === 'string') return v.replace(LINHA_AUTOMATICA, '') || undefined;
  return v === null ? undefined : v;
}

const assinatura = (c: Chamado, campos: string[]) => JSON.stringify(comparavel(Object.fromEntries(campos.map((k) => [k, (c as unknown as Record<string, unknown>)[k]]))));

// Compara só os campos do contexto recém-montado; datas automáticas e dados da importação não contam.
export function contextoMudou(antigo: Chamado | undefined, novo: Chamado): boolean {
  if (!antigo) return true;
  const campos = Object.keys(novo).filter((k) => !SEM_EFEITO.has(k));
  return assinatura(antigo, campos) !== assinatura(novo, campos);
}
