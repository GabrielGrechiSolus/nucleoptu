import { addDoc, collection, doc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '../../firebase';

export const COLECAO_COPA = 'office_copa_registros';
export const LIMITE_COPA_MIN = 15;
export const MARGEM_COPA_MIN = 5;

export type SituacaoCopa = 'no-tempo' | 'na-margem' | 'passou';

export const minutosDesde = (inicio: number, agora: number) => Math.max(0, Math.floor((agora - inicio) / 60_000));

export function situacaoCopa(minutos: number): SituacaoCopa {
  if (minutos <= LIMITE_COPA_MIN) return 'no-tempo';
  return minutos <= LIMITE_COPA_MIN + MARGEM_COPA_MIN ? 'na-margem' : 'passou';
}

export const passouDoTempo = (minutos: number) => situacaoCopa(minutos) === 'passou';

export async function abreCopa(uid: string, nome: string): Promise<void> {
  const abertos = await getDocs(query(collection(db, COLECAO_COPA), where('uid', '==', uid), where('fim', '==', null)));
  if (!abertos.empty) return;
  await addDoc(collection(db, COLECAO_COPA), { uid, nome, inicio: serverTimestamp(), inicioMs: Date.now(), fim: null, dia: new Date().toLocaleDateString('en-CA') });
}

export async function fechaCopa(uid: string): Promise<void> {
  const abertos = await getDocs(query(collection(db, COLECAO_COPA), where('uid', '==', uid), where('fim', '==', null)));
  const agora = Date.now();
  await Promise.all(abertos.docs.map((d) => {
    const minutos = minutosDesde(Number(d.data().inicioMs) || agora, agora);
    return updateDoc(doc(db, COLECAO_COPA, d.id), { fim: serverTimestamp(), fimMs: agora, minutos, excedeu: passouDoTempo(minutos), excesso: Math.max(0, minutos - LIMITE_COPA_MIN) });
  }));
}
