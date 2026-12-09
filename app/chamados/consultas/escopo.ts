import type { Chamado } from '../parse';

export type Escopo = { tipo: 'um'; numero: string } | { tipo: 'todos' } | { tipo: 'periodo'; de: string; ate: string };

const DIA_MS = 86_400_000;

export const soDigitos = (valor: string) => valor.replace(/\D/g, '');

export function dataDoChamado(c: Pick<Chamado, 'atualizadoEm' | 'publicadoEm'>): string {
  const br = c.atualizadoEm?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return (c.publicadoEm ?? '').slice(0, 10);
}

export function erroDoEscopo(escopo: Escopo): string {
  if (escopo.tipo === 'um') return /^\d{5,12}$/.test(soDigitos(escopo.numero)) ? '' : 'Digite um número de chamado válido, com 5 a 12 dígitos.';
  if (escopo.tipo === 'periodo') {
    if (!escopo.de || !escopo.ate) return 'Informe a data inicial e a final do período.';
    if (escopo.de > escopo.ate) return 'A data inicial não pode ser depois da final.';
  }
  return '';
}

export function chamadosDoEscopo(chamados: Chamado[], escopo: Escopo): Chamado[] {
  if (escopo.tipo === 'todos') return chamados;
  if (escopo.tipo === 'um') {
    const alvo = soDigitos(escopo.numero);
    return chamados.filter((c) => soDigitos(c.numero) === alvo);
  }
  return chamados.filter((c) => {
    const data = dataDoChamado(c);
    return data !== '' && data >= escopo.de && data <= escopo.ate;
  });
}

export function numerosDoEscopo(chamados: Chamado[], escopo: Escopo): string[] {
  const numeros = escopo.tipo === 'um' ? [soDigitos(escopo.numero)] : chamadosDoEscopo(chamados, escopo).map((c) => soDigitos(c.numero));
  return [...new Set(numeros.filter((n) => n.length >= 5))];
}

export function diasDoGit(escopo: Escopo, agora: number = Date.now()): number {
  if (escopo.tipo === 'todos') return 180;
  if (escopo.tipo === 'um') return 180;
  const inicio = Date.parse(`${escopo.de}T00:00:00`);
  return Math.min(3650, Math.max(1, Math.ceil((agora - inicio) / DIA_MS)));
}
