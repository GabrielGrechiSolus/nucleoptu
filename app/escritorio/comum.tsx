import { PRESENCA_VALIDA_MS } from '../presenca';

export type Status = 'online' | 'ocupado' | 'ausente' | 'nao-perturbe' | 'ferias' | 'folga' | 'pausa';
export type Trabalho = { titulo: string; tipo: string; url: string };
export type Pessoa = { uid: string; name: string; email?: string; avatar?: string; gitUser?: string; homeOfficeDays?: number[]; mesaId?: string; assentoId?: string; status?: Status; lastSeenAt?: { toMillis?: () => number }; workingOn?: Trabalho | null };

export const STATUS: { value: Status; label: string; color: string }[] = [
  { value: 'online', label: 'Disponível', color: '#16a34a' }, { value: 'ocupado', label: 'Ocupado', color: '#d97706' },
  { value: 'ausente', label: 'Ausente', color: '#64748b' }, { value: 'nao-perturbe', label: 'Modo foco', color: '#dc2626' },
  { value: 'ferias', label: 'Férias', color: '#0891b2' }, { value: 'folga', label: 'Folga', color: '#64748b' },
  { value: 'pausa', label: 'Na copa', color: '#a16207' },
];

export const ativo = (p: Pessoa) => !!p.status && !!p.lastSeenAt?.toMillis && Date.now() - p.lastSeenAt.toMillis() < PRESENCA_VALIDA_MS;
export const corDe = (p: Pessoa) => (ativo(p) ? STATUS.find((s) => s.value === p.status)?.color || '#16a34a' : '#9ca3af');
export const rotuloDe = (p: Pessoa) => (ativo(p) ? STATUS.find((s) => s.value === p.status)?.label || 'Disponível' : 'Offline');
export const nomeDe = (p: Pessoa) => p.name || p.email || 'Usuário';

const iniciais = (p: Pessoa) => nomeDe(p).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join('') || '?';

export function Rosto({ pessoa }: { pessoa: Pessoa }) {
  if (pessoa.avatar) return <img src={pessoa.avatar} alt="" className="h-full w-full object-cover" />;
  return <span aria-hidden="true" className="text-[0.7em] font-bold">{iniciais(pessoa)}</span>;
}

export function Avatar({ pessoa, tamanho = 'h-9 w-9' }: { pessoa: Pessoa; tamanho?: string }) {
  return (
    <span className={`relative inline-grid ${tamanho} shrink-0 place-items-center overflow-hidden rounded-full border-2 bg-[var(--rel-primary-soft)] text-[var(--rel-primary)] shadow-sm ${ativo(pessoa) ? '' : 'opacity-50 grayscale'}`} style={{ borderColor: corDe(pessoa) }} title={`${nomeDe(pessoa)} · ${rotuloDe(pessoa)}`}>
      <Rosto pessoa={pessoa} />
    </span>
  );
}

export function chamadoRelatus(p: Pessoa): Trabalho | null {
  return ativo(p) && p.workingOn?.tipo === 'Relatus' ? p.workingOn : null;
}
