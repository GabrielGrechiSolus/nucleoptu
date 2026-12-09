export type NivelRelatorios = 'nenhum' | 'proprio' | 'todos';

export const NIVEIS: { valor: NivelRelatorios; rotulo: string }[] = [
  { valor: 'nenhum', rotulo: 'Sem acesso' },
  { valor: 'proprio', rotulo: 'Só o próprio desempenho' },
  { valor: 'todos', rotulo: 'Todos os relatórios' },
];

export const nivelValido = (valor: unknown): valor is NivelRelatorios => NIVEIS.some((n) => n.valor === valor);

export function nivelDe(atributos: Record<string, unknown> | undefined, admin: boolean): NivelRelatorios {
  if (admin) return 'todos';
  const valor = atributos?.relatorios;
  return nivelValido(valor) ? valor : 'nenhum';
}

const normaliza = (nome: string) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);

export function mesmaPessoa(nomeRelatus: string, nomeSistema: string, email = ''): boolean {
  const a = normaliza(nomeRelatus);
  const b = normaliza(nomeSistema);
  if (!a.length) return false;
  const emailPartes = normaliza(email.split('@')[0] ?? '');
  const alvo = b.length ? b : emailPartes;
  if (!alvo.length) return false;
  if (a.join(' ') === alvo.join(' ')) return true;
  return a[0] === alvo[0] && a[a.length - 1] === alvo[alvo.length - 1];
}
