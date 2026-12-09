'use client';

import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { invalidaChamados, lerChamados } from './chamadosDados';
import { contextoMudou } from './contextoMudou';
import { criaConsultaSalva } from './dadosSalvos';
import { auth, db } from '../../firebase';
import { agrupaPorChamado, montaContextoDePrs, type PrevisoesPorPr, type PrGithub, type RevisoesPorPr, type UsuarioGithub } from './github';
import type { Chamado } from './parse';

export interface DadosGit {
  usuario: UsuarioGithub;
  abertos: PrGithub[];
  fechados: PrGithub[];
  truncado: boolean;
  dias: number;
}

export const tokenDoLogin = async () => (await (auth.currentUser as unknown as { getIdToken(): Promise<string> } | null)?.getIdToken()) ?? '';

export const VALIDADE_PERFIL_GIT_MS = 15 * 60_000;

const perfisGit = criaConsultaSalva<DadosGit>({ nome: 'git-perfil', validade: () => VALIDADE_PERFIL_GIT_MS, maximo: 6 });

export const invalidaPerfilGit = () => perfisGit.invalida();

export async function buscaPerfilGit(login: string, dias: number, atualizar = false): Promise<{ dados?: DadosGit; erro?: string }> {
  const chave = `${login.trim().toLowerCase()}|${dias}`;
  const salvo = perfisGit.ultimo(chave);
  const salvoEm = perfisGit.salvoEm(chave);
  if (!atualizar && salvo && salvoEm && Date.now() - salvoEm < VALIDADE_PERFIL_GIT_MS) return { dados: salvo };
  const lido = await consultaPerfilGit(login, dias);
  if (lido.dados) perfisGit.define(chave, lido.dados);
  return lido;
}

async function consultaPerfilGit(login: string, dias: number): Promise<{ dados?: DadosGit; erro?: string }> {
  try {
    const r = await fetch(`/api/git/perfil?login=${encodeURIComponent(login)}&dias=${dias}`, { headers: { Authorization: `Bearer ${await tokenDoLogin()}` } });
    const corpo = await r.text();
    let j: { erro?: string } & Partial<DadosGit>;
    try {
      j = JSON.parse(corpo) as { erro?: string } & Partial<DadosGit>;
    } catch {
      return { erro: `A consulta ao GitHub retornou uma resposta inválida (HTTP ${r.status}).` };
    }
    if (!r.ok) return { erro: j.erro ?? 'Não foi possível consultar o GitHub.' };
    return { dados: j as DadosGit };
  } catch {
    return { erro: 'Não foi possível consultar o GitHub agora. Tente novamente.' };
  }
}

export async function buscaPrevisaoGlobal(): Promise<number | null> {
  try {
    const r = await fetch('/api/git/revisao/ultima', { headers: { Authorization: `Bearer ${await tokenDoLogin()}` } });
    if (!r.ok) return null;
    const j = (await r.json()) as { previsao?: number | null };
    return typeof j.previsao === 'number' ? j.previsao : null;
  } catch {
    return null;
  }
}

export async function consultaRevisoes(prs: { repo: string; numero: number }[]): Promise<{ revisoes?: RevisoesPorPr; previsoes?: PrevisoesPorPr; aviso: string }> {
  try {
    const token = await tokenDoLogin();
    const previsaoGlobal = await buscaPrevisaoGlobal();
    const revisoes: RevisoesPorPr = {};
    const previsoes: PrevisoesPorPr = {};
    for (let i = 0; i < prs.length; i += 60) {
      const r = await fetch('/api/git/revisao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prs: prs.slice(i, i + 60) }),
      });
      const j = (await r.json()) as { erro?: string; resultados?: Record<string, { revisao: number | null; ultima?: number }> };
      if (!r.ok) return { aviso: j.erro ?? 'Não foi possível consultar as revisions.' };
      for (const [k, v] of Object.entries(j.resultados ?? {})) {
        revisoes[k] = v.revisao;
        if (v.revisao === null) {
          const previsao = previsaoGlobal ?? (v.ultima ? v.ultima + 1 : undefined);
          if (previsao) previsoes[k] = previsao;
        }
      }
    }
    return { revisoes, previsoes, aviso: '' };
  } catch {
    return { aviso: 'Não foi possível consultar as revisions agora.' };
  }
}

export interface ResumoGeracao {
  criados: number;
  atualizados: number;
  inalterados: number;
  comRevision: number;
  semChamado: number;
  aviso: string;
}

export interface OpcoesGeracao {
  numeros?: Set<string>;
  revisoes?: boolean;
}

const chaveDoPr = (p: { repo: string; numero: number }) => `${p.repo}#${p.numero}`;

export function revisaoJaResolvida(existente: Chamado | undefined, prs: PrGithub[]): boolean {
  if (!existente?.revision) return false;
  const conhecidos = new Set((existente.prs ?? []).map((p) => `${p.repo}#${p.numero}`));
  return prs.filter((p) => p.estado === 'mesclado' && p.repo !== 'TestesIntegracao').every((p) => conhecidos.has(chaveDoPr(p)));
}

export async function geraContextosDoGit(dados: DadosGit, onStatus: (texto: string) => void = () => undefined, opcoes: OpcoesGeracao = {}): Promise<ResumoGeracao> {
  const { revisoes: comRevisoes = true, numeros } = opcoes;
  const agrupado = agrupaPorChamado([...dados.abertos, ...dados.fechados]);
  const semChamado = agrupado.semChamado;
  const grupos = new Map([...agrupado.grupos].filter(([numero]) => !numeros || numeros.has(numero.replace(/D/g, ''))));
  const existentes = new Map((await lerChamados(true)).map((c) => [c.id, c]));
  const hoje = new Date().toISOString();
  const por = auth.currentUser?.email ?? '';
  const pendentes = (numero: string, prs: PrGithub[]) => comRevisoes && !revisaoJaResolvida(existentes.get(numero.replace('.', '')), prs);
  const aConsultar = [...grupos].filter(([numero, prs]) => pendentes(numero, prs)).flatMap(([, prs]) => prs).filter((p) => p.estado === 'mesclado' && p.repo !== 'TestesIntegracao').map((p) => ({ repo: p.repo, numero: p.numero }));
  let revisoes: RevisoesPorPr | undefined = {};
  let previsoes: PrevisoesPorPr | undefined;
  let aviso = '';
  if (aConsultar.length) {
    onStatus(`Consultando a revision de ${aConsultar.length} PR(s) mesclado(s)...`);
    const r = await consultaRevisoes(aConsultar);
    revisoes = r.revisoes;
    previsoes = r.previsoes;
    aviso = r.aviso;
  }
  const itens = [...grupos].map(([numero, prs]) => montaContextoDePrs(numero, prs, dados.usuario, existentes.get(numero.replace('.', '')) ?? null, hoje, pendentes(numero, prs) ? revisoes : undefined, previsoes));
  const alterados = itens.filter((i) => contextoMudou(existentes.get(i.chamado.id), i.chamado));
  for (let i = 0; i < alterados.length; i += 20) {
    const lote = writeBatch(db);
    for (const { chamado } of alterados.slice(i, i + 20)) lote.set(doc(db, 'chamados', chamado.id), { ...chamado, importadoEm: serverTimestamp(), importadoPor: por, origem: 'github' });
    await lote.commit();
    invalidaChamados();
  }
  const criados = alterados.filter((i) => i.novo).length;
  return { criados, atualizados: alterados.length - criados, inalterados: itens.length - alterados.length, comRevision: itens.filter((i) => i.chamado.revision).length, semChamado: semChamado.length, aviso };
}

export const textoDoResumo = (r: ResumoGeracao) =>
  `${r.criados} contexto(s) criado(s), ${r.atualizados} atualizado(s) e ${r.inalterados} sem mudança; ${r.comRevision} com revision.${r.semChamado ? ` ${r.semChamado} PR(s) sem número de chamado no título foram ignorados.` : ''}${r.aviso ? ` Revisions não consultadas: ${r.aviso} (as revisions existentes foram mantidas).` : ''}`;
