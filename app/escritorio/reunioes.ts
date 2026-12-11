import { arrayUnion, collection, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';

import { urlSegura } from './url';

export { urlSegura };

export const COLECAO_REGISTROS = 'office_meeting_records';
export const LIMITE_ATA = 4000;

export interface Participante {
  uid: string;
  nome: string;
}

export interface RegistroReuniao {
  id: string;
  nome: string;
  dia: string;
  inicio: string;
  fim: string;
  link: string;
  gravacao: string;
  ata: string;
  participantes: Participante[];
  atualizadoPor: string;
}

export function diaDaSala(salaId: string, hoje: Date): string {
  return salaId.match(/(\d{4}-\d{2}-\d{2})$/)?.[1] ?? hoje.toLocaleDateString('en-CA');
}

export function leRegistro(id: string, d: Record<string, unknown>): RegistroReuniao {
  const texto = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    id,
    nome: texto(d.nome) || 'Reunião',
    dia: texto(d.dia),
    inicio: texto(d.inicio),
    fim: texto(d.fim),
    link: urlSegura(d.link),
    gravacao: urlSegura(d.gravacao),
    ata: texto(d.ata).slice(0, LIMITE_ATA),
    participantes: (Array.isArray(d.participantes) ? d.participantes : []).filter((p): p is Participante => !!p && typeof (p as Participante).uid === 'string').map((p) => ({ uid: p.uid, nome: texto(p.nome) })),
    atualizadoPor: texto(d.atualizadoPor),
  };
}

export const dataBrDoDia = (dia: string) => (/^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia.split('-').reverse().join('/') : dia);

export interface DadosEntrada {
  salaId: string;
  nome: string;
  inicio?: string;
  fim?: string;
  link?: string;
  gravacao?: string;
}

export async function registraParticipacao(pessoa: Participante, d: DadosEntrada, hoje = new Date()): Promise<void> {
  await setDoc(doc(db, COLECAO_REGISTROS, d.salaId), {
    nome: d.nome || 'Reunião da equipe',
    dia: diaDaSala(d.salaId, hoje),
    inicio: d.inicio ?? '',
    fim: d.fim ?? '',
    ...(urlSegura(d.link) ? { link: urlSegura(d.link) } : {}),
    ...(urlSegura(d.gravacao) ? { gravacao: urlSegura(d.gravacao) } : {}),
    participantes: arrayUnion(pessoa),
    em: serverTimestamp(),
  }, { merge: true });
}

export async function lerRegistros(quantidade = 40): Promise<RegistroReuniao[]> {
  const snap = await getDocs(query(collection(db, COLECAO_REGISTROS), orderBy('em', 'desc'), limit(quantidade)));
  return snap.docs.map((d) => leRegistro(d.id, d.data()));
}

export async function salvaRegistro(id: string, campos: { gravacao?: string; ata?: string; link?: string }, por: string): Promise<void> {
  const dados: Record<string, string> = { atualizadoPor: por };
  if (campos.gravacao !== undefined) dados.gravacao = urlSegura(campos.gravacao);
  if (campos.link !== undefined) dados.link = urlSegura(campos.link);
  if (campos.ata !== undefined) dados.ata = campos.ata.slice(0, LIMITE_ATA);
  await updateDoc(doc(db, COLECAO_REGISTROS, id), dados);
}
