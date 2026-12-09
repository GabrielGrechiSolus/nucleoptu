import type { CSSProperties } from 'react';
import { FaUserAstronaut, FaUserCircle, FaUserGraduate, FaUserNinja, FaUserTie } from 'react-icons/fa';
import { PRESENCA_VALIDA_MS } from '../presenca';

export type Status = 'online' | 'ocupado' | 'ausente' | 'nao-perturbe' | 'ferias' | 'folga' | 'pausa';
export type Trabalho = { titulo: string; tipo: string; url: string };
export type Pessoa = { uid: string; name: string; email?: string; avatar?: string; homeOfficeDays?: number[]; mesaId?: string; assentoId?: string; status?: Status; lastSeenAt?: { toMillis?: () => number }; workingOn?: Trabalho | null };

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

const AVATARES = [FaUserAstronaut, FaUserTie, FaUserGraduate, FaUserNinja, FaUserCircle];
const ROUPAS = ['#2563eb', '#7c3aed', '#0d9488', '#db2777', '#ea580c', '#4f46e5'];
const indice = (p: Pessoa, tamanho: number) => [...(p.uid || p.name || '?')].reduce((t, l) => t + l.charCodeAt(0), 0) % tamanho;

export function Rosto({ pessoa }: { pessoa: Pessoa }) {
  if (pessoa.avatar) return <img src={pessoa.avatar} alt="" />;
  const Avatar = AVATARES[indice(pessoa, AVATARES.length)];
  return <Avatar aria-hidden="true" />;
}

export function Personagem({ pessoa, andando = false, sentado = false }: { pessoa: Pessoa; andando?: boolean; sentado?: boolean }) {
  const estilo = { '--roupa': ROUPAS[indice(pessoa, ROUPAS.length)], '--status': corDe(pessoa) } as CSSProperties;
  return (
    <span className={`personagem ${andando ? 'is-andando' : ''} ${sentado ? 'is-sentado' : ''} ${ativo(pessoa) ? '' : 'is-offline'}`} style={estilo} title={`${nomeDe(pessoa)} · ${rotuloDe(pessoa)}`}>
      <span className="personagem-cabeca"><Rosto pessoa={pessoa} /><i /></span>
      <span className="personagem-corpo" />
      <span className="personagem-pernas"><b /><b /></span>
    </span>
  );
}

export function chamadoRelatus(p: Pessoa): Trabalho | null {
  return ativo(p) && p.workingOn?.tipo === 'Relatus' ? p.workingOn : null;
}
