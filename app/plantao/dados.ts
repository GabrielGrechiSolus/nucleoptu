import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, setDoc, updateDoc, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { consultaRelatus } from '../chamados/relatusApi';
import type { Atualizacao, Plantao } from './modelo';
import type { Atendimento } from './relatorio';

const VALIDADE_MS = 6 * 3_600_000;

export interface Escala {
  plantoes: Plantao[];
  atualizadaEm: string;
  aviso: string;
}

async function lerCopia(ano: number): Promise<Omit<Escala, 'aviso'> | null> {
  try {
    const copia = (await getDoc(doc(db, 'plantao_escala', String(ano)))) as unknown as { data: () => { plantoes?: Plantao[]; atualizadaEm?: string } | undefined };
    const dados = copia.data();
    return dados?.plantoes ? { plantoes: dados.plantoes, atualizadaEm: dados.atualizadaEm ?? '' } : null;
  } catch {
    return null;
  }
}

export async function lerEscala(ano: number, forcar = false): Promise<Escala> {
  const copia = await lerCopia(ano);
  if (copia && !forcar && Date.now() - Date.parse(copia.atualizadaEm) < VALIDADE_MS) return { ...copia, aviso: '' };
  try {
    const { plantoes } = await consultaRelatus<{ plantoes: Plantao[] }>('plantao', { ano: String(ano) });
    const atualizadaEm = new Date().toISOString();
    await setDoc(doc(db, 'plantao_escala', String(ano)), { plantoes, atualizadaEm }).catch(() => undefined);
    return { plantoes, atualizadaEm, aviso: '' };
  } catch (e) {
    const aviso = (e as Error).message || 'Não foi possível ler a escala no Relatus.';
    return copia ? { ...copia, aviso } : { plantoes: [], atualizadaEm: '', aviso };
  }
}

const COLECAO = 'plantao_atualizacoes';

export function observaAgenda(recebe: (lista: Atualizacao[]) => void, falha: () => void): () => void {
  return onSnapshot(
    query(collection(db, COLECAO), orderBy('inicio', 'desc'), limit(100)),
    (snap) => {
      const docs = (snap as unknown as { docs: { id: string; data: () => Omit<Atualizacao, 'id'> }[] }).docs;
      recebe(docs.map((d) => ({ ...d.data(), id: d.id })));
    },
    falha,
  );
}

export async function criaAtualizacao(dados: Omit<Atualizacao, 'id'>, uid: string): Promise<void> {
  await addDoc(collection(db, COLECAO), { ...dados, criadoPor: uid, criadoEm: new Date().toISOString() });
}

export async function mudaSituacao(id: string, status: Atualizacao['status'], uid: string): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), { status, situacaoPor: uid, situacaoEm: new Date().toISOString() });
}

const ATENDIMENTOS = 'plantao_atendimentos';

export function observaAtendimentos(recebe: (lista: Atendimento[]) => void, falha: () => void): () => void {
  return onSnapshot(
    query(collection(db, ATENDIMENTOS), orderBy('data', 'desc'), limit(200)),
    (snap) => {
      const docs = (snap as unknown as { docs: { id: string; data: () => Omit<Atendimento, 'id'> }[] }).docs;
      recebe(docs.map((d) => ({ ...d.data(), id: d.id })));
    },
    falha,
  );
}

export async function gravaAtendimento(id: string, dados: Omit<Atendimento, 'id'>): Promise<void> {
  if (id) await updateDoc(doc(db, ATENDIMENTOS, id), { ...dados, atualizadoEm: new Date().toISOString() });
  else await addDoc(collection(db, ATENDIMENTOS), { ...dados, criadoEm: new Date().toISOString() });
}

export async function excluiAtualizacao(id: string): Promise<void> {
  await deleteDoc(doc(db, COLECAO, id));
}

export async function excluiAtendimento(id: string): Promise<void> {
  await deleteDoc(doc(db, ATENDIMENTOS, id));
}
