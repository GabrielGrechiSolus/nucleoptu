import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { gravaCache } from './cacheLocal';
import { criaConsultaSalva } from './dadosSalvos';
import { listaIncremental } from './listaIncremental';
import { juntaMaisNovos, lerLocais } from './consultasLocais';
import type { Chamado } from './parse';

export const VALIDADE_LISTA_MS = 5 * 60_000;

const consulta = criaConsultaSalva<Chamado[]>({ nome: 'chamados', validade: () => VALIDADE_LISTA_MS });

type Salvo = Chamado & { importadoEm?: { seconds?: number; nanoseconds?: number } };

const comId = (docs: { id: string; data: () => unknown }[]) => docs.map((d) => ({ ...(d.data() as Salvo), id: d.id }));

const marcaDe = (c: Salvo) => (c.importadoEm?.seconds ?? 0) * 1000 + Math.ceil((c.importadoEm?.nanoseconds ?? 0) / 1e6);

const carregaDoBanco = () =>
  listaIncremental<Salvo>({
    nome: 'chamados',
    idDe: (c) => c.id,
    marcaDe,
    folgaMs: 0,
    leTudo: async () => comId((await getDocs(collection(db, 'chamados'))).docs),
    leDesde: async (marca) => comId((await getDocs(query(collection(db, 'chamados'), where('importadoEm', '>', new Date(marca))))).docs),
  });

const carrega = async () => juntaMaisNovos(await carregaDoBanco(), await lerLocais<Salvo>('chamados'), (c) => c.id, marcaDe);

export async function lerChamados(atualizar = false): Promise<Chamado[]> {
  const lista = await consulta.obtem('todos', carrega, atualizar);
  return [...lista];
}

export const invalidaChamados = () => consulta.invalida();

export async function descartaChamadosSalvos(): Promise<void> {
  await gravaCache('chamados', null);
  invalidaChamados();
}
