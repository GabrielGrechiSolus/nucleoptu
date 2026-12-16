'use client';

import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { cabecalhoBm } from './bmChave';
import { VALIDADE_LISTA_MS } from './chamadosDados';
import { criaConsultaSalva } from './dadosSalvos';
import { listaIncremental } from './listaIncremental';
import { gravaLocais, juntaMaisNovos, lerLocais } from './consultasLocais';
import type { BmCartao, BmResumoLista } from './bm';
import { bmJaImportadoEConcluido, COLECAO_BM, montaRegistro, precisaAtualizar, semIndefinidos, soDigitos, type RegistroBm } from './bmRegistro';
import type { Chamado } from './parse';

// Os tipos do Firebase neste projeto são simplificados (types/firebase.d.ts): getIdToken existe em tempo de execução.
const idToken = async () => (await (auth.currentUser as unknown as { getIdToken(): Promise<string> } | null)?.getIdToken()) ?? '';

async function post<T>(url: string, corpo: unknown): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await idToken()}`, ...cabecalhoBm() }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro ?? `Erro ${r.status}`), { status: r.status });
  return j as T;
}

const registrosSalvos = criaConsultaSalva<Record<string, RegistroBm>>({ nome: 'chamados-bm', validade: () => VALIDADE_LISTA_MS });

export const invalidaRegistrosBm = () => registrosSalvos.invalida();

export async function lerRegistrosBm(atualizar = false): Promise<Record<string, RegistroBm>> {
  return { ...(await registrosSalvos.obtem('todos', carregaRegistrosBm, atualizar)) };
}

const registrosDe = (docs: { data: () => unknown }[]) => docs.map((d) => d.data() as RegistroBm).filter((r) => r?.chamado);

async function carregaRegistrosBm(): Promise<Record<string, RegistroBm>> {
  const lista = await listaIncremental<RegistroBm>({
    nome: 'chamados-bm',
    idDe: (r) => r.chamado,
    marcaDe: (r) => Date.parse(r.sincronizadoEm ?? ''),
    leTudo: async () => registrosDe((await getDocs(collection(db, COLECAO_BM))).docs),
    leDesde: async (marca) => registrosDe((await getDocs(query(collection(db, COLECAO_BM), where('sincronizadoEm', '>', new Date(marca).toISOString())))).docs),
  });
  const juntos = juntaMaisNovos(lista, await lerLocais<RegistroBm>(COLECAO_BM), (r) => r.chamado, (r) => Date.parse(r.sincronizadoEm ?? ''));
  return Object.fromEntries(juntos.map((r) => [r.chamado, r]));
}

export interface ResultadoSync {
  atualizados: number;
  iguais: number;
  ignoradosConcluidos: number;
  semCartao: number;
  erros: number;
  parado: boolean;
  aviso: string;
}

// Lê no BM só o que mudou e guarda só neste navegador. Primeiro uma consulta em lote (barata) para saber a data de atualização
// de cada cartão; o detalhe (campos, comentários, subtarefas) só é lido dos cartões que mudaram ou que ainda não foram gravados.
export async function sincronizaBm(opc: {
  chamados: Chamado[];
  registros: Record<string, RegistroBm>;
  por: string;
  forcar?: boolean;
  onProgresso: (feito: number, total: number, parcial: Record<string, RegistroBm>) => void;
  deveParar: () => boolean;
}): Promise<ResultadoSync> {
  const res: ResultadoSync = { atualizados: 0, iguais: 0, ignoradosConcluidos: 0, semCartao: 0, erros: 0, parado: false, aviso: '' };
  const registros = { ...opc.registros };
  const elegiveis = opc.chamados.filter((c) => soDigitos(c.numero).length >= 5);
  const lista = elegiveis.filter((c) => opc.forcar || !bmJaImportadoEConcluido(c, registros[soDigitos(c.numero)]));
  res.ignoradosConcluidos = elegiveis.length - lista.length;
  if (!lista.length) {
    opc.onProgresso(elegiveis.length, elegiveis.length, registros);
    return res;
  }
  const resumos: Record<string, BmResumoLista> = {};
  try {
    const numeros = [...new Set(lista.map((c) => soDigitos(c.numero)))];
    for (let i = 0; i < numeros.length; i += 40) {
      const j = await post<{ cartoes: Record<string, BmResumoLista> }>('/api/bm/chamados', { chamados: numeros.slice(i, i + 40), fresco: true });
      Object.assign(resumos, j.cartoes);
    }
  } catch (e) {
    res.aviso = (e as Error).message;
    return res;
  }

  let feito = res.ignoradosConcluidos;
  for (const c of lista) {
    if (opc.deveParar()) {
      res.parado = true;
      break;
    }
    const n = soDigitos(c.numero);
    const resumo = resumos[n];
    const agora = new Date();
    try {
      if (!precisaAtualizar(registros[n], resumo, agora.getTime(), opc.forcar)) {
        res.iguais++;
      } else {
        let cartao: BmCartao | null = null;
        if (resumo) cartao = (await post<{ cartao: BmCartao }>('/api/bm/cartao', { cardId: resumo.cardId, chamado: n, temPr: c.temPr, temEvidencia: c.temEvidencia, fresco: true })).cartao;
        const reg = montaRegistro(n, resumo, cartao, opc.por, agora.toISOString());
        await gravaLocais(COLECAO_BM, { [n]: semIndefinidos(reg) });
        invalidaRegistrosBm();
        registros[n] = reg;
        if (resumo) res.atualizados++;
        else res.semCartao++;
      }
    } catch (e) {
      res.erros++;
      const status = (e as { status?: number }).status;
      // chave inválida, perfil sem permissão ou limite do BM: não adianta continuar
      if (status === 401 || status === 403 || status === 429) {
        res.aviso = (e as Error).message;
        res.parado = true;
        break;
      }
      if (!res.aviso) res.aviso = (e as Error).message;
    }
    feito++;
    opc.onProgresso(feito, elegiveis.length, registros);
  }
  opc.onProgresso(feito, elegiveis.length, registros);
  return res;
}
