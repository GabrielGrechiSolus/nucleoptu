const TITULAR = 'gabriel.grechi@solus.inf.br';
const DOMINIO = '@solus.inf.br';

const normaliza = (email: string | null | undefined) => (email ?? '').trim().toLowerCase();

const naLista = (email: string, lista: string) => lista.split(',').some((e) => normaliza(e) === email);

export function podeVerRelatus(email: string | null | undefined, lista: string | undefined = process.env.NEXT_PUBLIC_RELATUS_USUARIOS): boolean {
  const alvo = normaliza(email);
  if (!alvo) return false;
  return lista?.trim() ? naLista(alvo, lista) : alvo.endsWith(DOMINIO);
}

export function podeVerCronograma(email: string | null | undefined): boolean {
  const alvo = normaliza(email);
  return Boolean(alvo) && naLista(alvo, process.env.NEXT_PUBLIC_CRONOGRAMA_USUARIOS?.trim() || TITULAR);
}

export const ehTitularRelatus = (email: string | null | undefined): boolean => normaliza(email) === TITULAR;
