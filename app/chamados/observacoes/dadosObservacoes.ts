import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../../firebase';
import { criaConsultaSalva } from '../dadosSalvos';
import type { PessoaMencionada } from './modelo';

export interface PessoaCadastro extends PessoaMencionada {
  gitUser: string;
}

const pessoas = criaConsultaSalva<PessoaCadastro[]>({ nome: 'observacoes-pessoas', validade: () => 30 * 60_000, persiste: true, maximo: 1 });

export const lerPessoas = (atualizar = false) =>
  pessoas.obtem(
    'todas',
    async () => {
      const snap = await getDocs(collection(db, 'profiles'));
      return snap.docs
        .filter((d) => (d.data() as { ativo?: boolean }).ativo !== false)
        .map((d) => {
          const p = d.data() as { name?: string; displayName?: string; email?: string; gitUser?: string };
          return { uid: d.id, nome: String(p.name || p.displayName || p.email || '').trim(), email: String(p.email ?? ''), gitUser: String(p.gitUser ?? '') };
        })
        .filter((p) => p.nome)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    },
    atualizar,
  );
