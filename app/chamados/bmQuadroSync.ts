'use client';

import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { gravaLocais, juntaMaisNovos, lerLocais } from './consultasLocais';
import { gravaCache, leCache } from './cacheLocal';
import { db } from '../../firebase';
import { cabecalhoBm, gravaEuBm, lerEuBm, type EuBm } from './bmChave';
import { mudou, type CartaoQuadro } from './bmQuadro';
import { semIndefinidos } from './bmRegistro';
import { tokenDoLogin } from './atualizaGit';
import { VALIDADE_LISTA_MS } from './chamadosDados';
import { criaConsultaSalva } from './dadosSalvos';

export const COLECAO_QUADRO = 'bm_quadro';
export const EVENTO_QUADRO_LOCAL = 'nucleoptu-quadro-local';
export const DOC_META_QUADRO = 'bm_quadro_meta';

export interface MetaQuadro {
  sincronizadoEm: string;
  por: string;
  total: number;
  ids: number[];
}

type Quadro = { cartoes: CartaoQuadro[]; meta: MetaQuadro | null };

const quadroSalvo = criaConsultaSalva<Quadro>({ nome: 'bm-quadro', validade: () => VALIDADE_LISTA_MS });

export const invalidaQuadroBm = () => quadroSalvo.invalida();

async function lerMetaDoBanco(): Promise<MetaQuadro | null> {
  const meta = await getDoc(doc(db, DOC_META_QUADRO, 'atual'));
  return meta.exists() ? (meta.data() as MetaQuadro) : null;
}

const maisNova = (a: MetaQuadro | null, b: MetaQuadro | undefined) => (b && (!a || b.sincronizadoEm >= a.sincronizadoEm) ? b : a);

export async function lerMetaQuadroBm(): Promise<MetaQuadro | null> {
  const [doBanco, locais] = await Promise.all([lerMetaDoBanco(), lerLocais<MetaQuadro>(DOC_META_QUADRO)]);
  return maisNova(doBanco, locais.atual);
}

export async function lerQuadroBm(atualizar = false): Promise<Quadro> {
  const { cartoes, meta } = await quadroSalvo.obtem('todos', carregaQuadroBm, atualizar);
  return { cartoes: [...cartoes], meta };
}

const RECARGA_QUADRO_MS = 24 * 60 * 60_000;

interface QuadroGuardado {
  cartoes: Record<string, CartaoQuadro>;
  sincronizadoEm: string;
  completaEm: number;
}

const cartoesDe = (docs: { data: () => unknown }[]) => docs.map((d) => d.data() as CartaoQuadro);

async function carregaQuadroBm(): Promise<Quadro> {
  const [m, salvo] = await Promise.all([lerMetaDoBanco(), leCache<QuadroGuardado>('bm-quadro')]);
  const completa = !salvo || !m || Date.now() - salvo.completaEm >= RECARGA_QUADRO_MS;
  let cartoes = completa ? {} : { ...salvo.cartoes };
  if (completa || salvo.sincronizadoEm !== m.sincronizadoEm) {
    const consulta = completa
      ? collection(db, COLECAO_QUADRO)
      : query(collection(db, COLECAO_QUADRO), where('gravadoEm', '>', new Date(Date.parse(salvo.sincronizadoEm) - 5 * 60_000).toISOString()));
    for (const c of cartoesDe((await getDocs(consulta)).docs)) cartoes[c.cardId] = c;
    await gravaCache('bm-quadro', { cartoes, sincronizadoEm: m?.sincronizadoEm ?? '', completaEm: completa ? Date.now() : salvo.completaEm });
  }
  const [locais, metaLocal] = await Promise.all([lerLocais<CartaoQuadro & { gravadoEm?: string }>(COLECAO_QUADRO), lerLocais<MetaQuadro>(DOC_META_QUADRO)]);
  const meta = maisNova(m, metaLocal.atual);
  const ativos = meta ? new Set(meta.ids) : null;
  const todos = juntaMaisNovos<CartaoQuadro & { gravadoEm?: string }>(Object.values(cartoes), locais, (c) => String(c.cardId), (c) => Date.parse(c.gravadoEm ?? ''));
  return { cartoes: ativos ? todos.filter((c) => ativos.has(c.cardId)) : todos, meta };
}

export async function buscaEuBm(): Promise<EuBm | null> {
  const guardado = lerEuBm();
  if (guardado?.id) return guardado;
  try {
    const r = await fetch('/api/bm/validar', { method: 'POST', headers: { Authorization: `Bearer ${await tokenDoLogin()}`, ...cabecalhoBm() } });
    const j = await r.json();
    if (!r.ok || !j.usuario?.id) return null;
    gravaEuBm(j.usuario);
    return j.usuario as EuBm;
  } catch {
    return null;
  }
}

export interface ResultadoQuadro {
  total: number;
  gravados: number;
  aviso: string;
}

export async function sincronizaQuadroBm(por: string, atuais: CartaoQuadro[]): Promise<ResultadoQuadro> {
  let etapa = 'consultar o quadro no Businessmap';
  let total = 0;
  let gravados = 0;
  try {
    const r = await fetch('/api/bm/quadro', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await tokenDoLogin()}`, ...cabecalhoBm() }, body: '{}' });
    const corpo = await r.text();
    let j: { erro?: string; cartoes?: CartaoQuadro[] };
    try {
      j = JSON.parse(corpo) as { erro?: string; cartoes?: CartaoQuadro[] };
    } catch {
      return { total: 0, gravados: 0, aviso: `A consulta ao Businessmap retornou uma resposta inválida (HTTP ${r.status}).` };
    }
    if (!r.ok) return { total: 0, gravados: 0, aviso: j.erro ?? 'Não foi possível consultar o Businessmap.' };
    if (!Array.isArray(j.cartoes)) return { total: 0, gravados: 0, aviso: 'A consulta ao Businessmap não retornou a lista de cartões esperada.' };
    const novos = j.cartoes;
    total = novos.length;
    const antigos = new Map(atuais.map((c) => [c.cardId, c]));
    const gravadoEm = new Date().toISOString();
    const alterados = novos.filter((c) => mudou(antigos.get(c.cardId), c));
    etapa = 'guardar o quadro neste navegador';
    await gravaLocais(COLECAO_QUADRO, Object.fromEntries(alterados.map((c) => [String(c.cardId), semIndefinidos({ ...c, gravadoEm })])));
    gravados = alterados.length;
    const meta: MetaQuadro = { sincronizadoEm: gravadoEm, por, total: novos.length, ids: novos.map((c) => c.cardId) };
    await gravaLocais(DOC_META_QUADRO, { atual: meta });
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_QUADRO_LOCAL));
    return { total: novos.length, gravados: alterados.length, aviso: '' };
  } catch (e) {
    const codigo = (e as { code?: string })?.code ?? '';
    return { total, gravados, aviso: `Falha ao ${etapa}${codigo ? ` (${codigo})` : ''}.` };
  } finally {
    invalidaQuadroBm();
  }
}
