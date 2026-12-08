const K = 'nucleoptu.relatus.sessao';

export interface SessaoRelatus {
  token: string;
  renovacao: string;
  nome: string;
}

export function lerSessaoRelatus(): SessaoRelatus | null {
  try {
    const bruto = localStorage.getItem(K);
    return bruto ? (JSON.parse(bruto) as SessaoRelatus) : null;
  } catch {
    return null;
  }
}

export function gravaSessaoRelatus(sessao: SessaoRelatus | null): void {
  try {
    if (sessao) localStorage.setItem(K, JSON.stringify(sessao));
    else localStorage.removeItem(K);
  } catch {}
}
