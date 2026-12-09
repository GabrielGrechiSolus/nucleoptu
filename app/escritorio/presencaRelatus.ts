import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase';

let chamadoAnunciado = '';

export async function anunciarChamadoRelatus(numero: string, titulo: string) {
  const user = auth.currentUser;
  if (!user || !numero || numero === chamadoAnunciado) return;
  chamadoAnunciado = numero;
  let status = 'online';
  try { status = localStorage.getItem(`nucleoptu.presenca.${user.uid}`) || 'online'; } catch { /* opcional */ }
  const workingOn = { tipo: 'Relatus', titulo: [numero, titulo].filter(Boolean).join(' · '), url: `https://relatus.solus.inf.br/atendimentos/numero/${numero}` };
  try {
    await setDoc(doc(db, 'user_presence', user.uid), { uid: user.uid, name: user.displayName || user.email || 'Usuário', email: user.email || '', status, lastSeenAt: serverTimestamp(), workingOn }, { merge: true });
  } catch (e) {
    chamadoAnunciado = '';
    console.warn('Não foi possível mostrar o chamado no escritório.', e);
  }
}
