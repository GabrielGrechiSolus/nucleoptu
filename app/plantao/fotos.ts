import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { fotoDoGit } from '../components/fotoGit';

export function useFotos(uids: string[]): Record<string, string> {
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const chave = [...new Set(uids.filter(Boolean))].sort().join(',');

  useEffect(() => {
    let ativo = true;
    for (const uid of chave ? chave.split(',') : []) {
      getDoc(doc(db, 'profiles', uid))
        .then((snap) => {
          const d = snap.data();
          const foto = d?.gitUser ? fotoDoGit(d.gitUser, 200) : d?.avatar;
          if (ativo && foto) setFotos((f) => ({ ...f, [uid]: foto }));
        })
        .catch(() => undefined);
    }
    return () => {
      ativo = false;
    };
  }, [chave]);

  return fotos;
}
