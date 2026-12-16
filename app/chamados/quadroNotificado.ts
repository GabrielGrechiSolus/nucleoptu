import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import type { CartaoQuadro } from './bmQuadro';
import { DOC_META_QUADRO, EVENTO_QUADRO_LOCAL, lerQuadroBm } from './bmQuadroSync';

const chaveDaMarca = (uid: string) => `nucleoptu.bm.snapshotEm.${uid}`;

// Assiste só o documento de controle do quadro (1 leitura) e relê os cartões apenas quando há sincronização nova.
export function acompanhaQuadroBm(uid: string, aoMudar: (cartoes: CartaoQuadro[]) => void): () => void {
  let lendo = '';
  const local = () => void lerQuadroBm(true).then(({ cartoes }) => aoMudar(cartoes)).catch(() => undefined);
  window.addEventListener(EVENTO_QUADRO_LOCAL, local);
  const para = onSnapshot(doc(db, DOC_META_QUADRO, 'atual'), (recebido) => {
    const snap = recebido as unknown as { exists(): boolean; data(): { sincronizadoEm?: string } };
    const quando = snap.exists() ? String(snap.data().sincronizadoEm ?? '') : '';
    let anterior = '';
    try {
      anterior = window.localStorage.getItem(chaveDaMarca(uid)) ?? '';
    } catch {}
    if (!quando || quando === anterior || quando === lendo) return;
    lendo = quando;
    void lerQuadroBm(true)
      .then(({ cartoes }) => {
        aoMudar(cartoes);
        try {
          window.localStorage.setItem(chaveDaMarca(uid), quando);
        } catch {}
      })
      .catch(() => {
        lendo = '';
      });
  });
  return () => {
    window.removeEventListener(EVENTO_QUADRO_LOCAL, local);
    para();
  };
}
