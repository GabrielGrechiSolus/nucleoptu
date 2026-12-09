import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../../firebase';
import { criaConsultaSalva } from '../chamados/dadosSalvos';

export const VALIDADE_AVISOS_MS = 10 * 60_000;
export const VALIDADE_PERFIL_MS = 60 * 60_000;

export const avisosSalvos = criaConsultaSalva<unknown[]>({ nome: 'mural-avisos', validade: () => VALIDADE_AVISOS_MS, persiste: true, maximo: 1 });
export const tipoDoUsuarioSalvo = criaConsultaSalva<string>({ nome: 'mural-tipo-usuario', validade: () => VALIDADE_PERFIL_MS, persiste: true, maximo: 5 });

export interface AvisoMural {
  id: string;
  title: string;
  description?: string;
  link?: string;
  type?: 'texto' | 'pdf' | 'word' | 'excel' | 'site';
  createdAt: number;
  creatorEmail: string;
  readBy?: string[];
  importance?: 'low' | 'medium' | 'high';
  active?: boolean;
  target?: 'todos' | 'analise' | 'desenvolvimento' | 'lideranca' | 'sustentacao';
}

const LIMITE_AVISOS = 500;

export const leAvisos = async (atualizar = false) => (await avisosSalvos.obtem('todos', async () => {
  const snap = await getDocs(query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(LIMITE_AVISOS)));
  return snap.docs.map((d) => ({
    id: d.id,
    title: d.data().title,
    description: d.data().description || '',
    link: d.data().link || '',
    type: d.data().type || 'texto',
    importance: d.data().importance || 'medium',
    createdAt: d.data().createdAt || Date.now(),
    creatorEmail: d.data().creatorEmail,
    readBy: d.data().readBy || [],
    active: d.data().active !== false,
    target: d.data().target || 'todos',
  }));
}, atualizar)) as AvisoMural[];

export const leTipoDoUsuario = (uid: string) => tipoDoUsuarioSalvo.obtem(uid, async () => {
  const perfil = await getDoc(doc(db, 'profiles', uid));
  return perfil.exists() ? perfil.data().noticeType || 'todos' : '';
});

export const avisosImportantes = (avisos: AvisoMural[], email: string, tipo: string) =>
  avisos.filter((a) => a.active !== false && a.importance === 'high' && !(a.readBy ?? []).includes(email) && (!a.target || a.target === 'todos' || a.target === tipo));
