export type Particula = 'neve' | 'confete' | 'ovo' | 'brasa' | 'folha' | 'fita';

export interface Tema {
  nome: string;
  saudacao: string;
  particula: Particula;
  cores: string[];
  luzes: string[];
}

export const TEMAS = {
  natal: { nome: 'Natal', saudacao: 'Feliz Natal! Que os chamados tirem folga também.', particula: 'neve', cores: ['#4f95d6', '#8cc2ee', '#ffffff'], luzes: ['#e5202e', '#ffc531', '#1faa59', '#2f8fe8'] },
  anonovo: { nome: 'Ano Novo', saudacao: 'Feliz Ano Novo!', particula: 'confete', cores: ['#ffd54a', '#ffffff', '#4da3ff', '#c9a227'], luzes: ['#ffd54a', '#ffffff', '#c9a227'] },
  carnaval: { nome: 'Carnaval', saudacao: 'Bom Carnaval!', particula: 'confete', cores: ['#ff2e88', '#ffd200', '#00c2a8', '#7b2ff7'], luzes: ['#ff2e88', '#ffd200', '#00c2a8', '#7b2ff7'] },
  pascoa: { nome: 'Páscoa', saudacao: 'Feliz Páscoa!', particula: 'ovo', cores: ['#f7a8c4', '#a8d8f7', '#ffe08a', '#b9e6b0'], luzes: ['#f7a8c4', '#a8d8f7', '#ffe08a'] },
  junina: { nome: 'Festa Junina', saudacao: 'Bom arraial!', particula: 'brasa', cores: ['#ff9f1c', '#ffd166', '#ef476f'], luzes: ['#e63946', '#ffb703', '#219ebc', '#2a9d8f'] },
  independencia: { nome: 'Independência', saudacao: 'Feliz 7 de Setembro!', particula: 'confete', cores: ['#009c3b', '#ffdf00', '#002776'], luzes: ['#009c3b', '#ffdf00'] },
  outubrorosa: { nome: 'Outubro Rosa', saudacao: 'Outubro Rosa: cuide-se.', particula: 'fita', cores: ['#e75480', '#f7a1bd'], luzes: ['#e75480', '#f7a1bd', '#ffffff'] },
  novembroazul: { nome: 'Novembro Azul', saudacao: 'Novembro Azul: cuide-se.', particula: 'fita', cores: ['#1e6fd9', '#7fb6f5'], luzes: ['#1e6fd9', '#7fb6f5', '#ffffff'] },
} satisfies Record<string, Tema>;

export type IdTema = keyof typeof TEMAS;

export function pascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const resto = h + l - 7 * m + 114;
  return new Date(ano, Math.floor(resto / 31) - 1, (resto % 31) + 1);
}

export function temaDaData(data: Date): IdTema | null {
  const ano = data.getFullYear();
  const mes = data.getMonth() + 1;
  const dia = data.getDate();
  const hoje = new Date(ano, mes - 1, dia).getTime();
  const daPascoa = Math.round((hoje - pascoa(ano).getTime()) / 86400000);

  if ((mes === 12 && dia >= 27) || (mes === 1 && dia <= 2)) return 'anonovo';
  if (mes === 12) return 'natal';
  if (daPascoa >= -50 && daPascoa <= -47) return 'carnaval';
  if (daPascoa >= -7 && daPascoa <= 0) return 'pascoa';
  if (mes === 6) return 'junina';
  if (mes === 9 && dia <= 7) return 'independencia';
  if (mes === 10) return 'outubrorosa';
  if (mes === 11) return 'novembroazul';
  return null;
}
