import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
const COLECAO_VINCULOS = 'vinculos';
import type { PlanoVinculo } from './vinculoBugs';

export interface QuemGrava {
  uid: string;
  nome: string;
  email: string;
}

export async function gravaVinculosDosBugs(planos: PlanoVinculo[], quem: QuemGrava): Promise<number> {
  let criados = 0;
  for (const p of planos) {
    const ref = doc(db, COLECAO_VINCULOS, p.id);
    if ((await getDoc(ref)).exists()) continue;
    const agora = new Date().toISOString();
    await setDoc(ref, {
      contextoId: p.contexto.id,
      contextoNumero: p.contexto.numero,
      contextoAssunto: p.contexto.assunto,
      prs: p.contexto.prs.map((x) => `${x.repo ?? 'banco'}#${x.numero}`),
      donoLogins: p.contexto.autoresLogin ?? [],
      donoNomes: p.contexto.autores ?? [],
      chamadoNumero: p.chamadoNumero,
      cliente: p.cliente,
      assunto: p.assunto,
      observacao: p.observacao,
      criadoPorUid: quem.uid,
      criadoPorNome: quem.nome,
      criadoPorEmail: quem.email,
      criadoEm: agora,
      atualizadoEm: agora,
      aplicacao: p.status,
      origem: p.tipo === 'bugfix' ? 'relatus-bugfix' : 'relatus-bug-origem',
      historico: [{ em: agora, por: 'Automático (Relatus)', de: '', para: p.status, nota: p.nota }],
    });
    criados++;
  }
  return criados;
}
