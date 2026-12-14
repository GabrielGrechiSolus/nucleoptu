import { urlSegura } from '../escritorio/url';
import { SITUACOES, TIPOS, validaAtualizacao, type Atualizacao } from './modelo';

export interface Procedimento {
  id: string;
  categoria: string;
  titulo: string;
  texto: string;
  link: string;
}

const ID = /^[A-Za-z0-9_-]{1,80}$/;
const texto = (v: unknown, limite: number) => (typeof v === 'string' ? v.slice(0, limite) : '');
const objetos = (lista: unknown): Record<string, unknown>[] =>
  Array.isArray(lista) ? lista.filter((l): l is Record<string, unknown> => Boolean(l) && typeof l === 'object') : [];

function leProcedimento(p: Record<string, unknown>): Procedimento {
  const id = texto(p.id, 100);
  const titulo = texto(p.titulo, 160).trim();
  if (!ID.test(id) || !titulo) throw new Error('Procedimento sem id ou título válido.');
  return { id, categoria: texto(p.categoria, 60) || 'Geral', titulo, texto: texto(p.texto, 8000), link: urlSegura(p.link) };
}

function leAtualizacao(a: Record<string, unknown>): Atualizacao {
  const lida: Atualizacao = {
    id: texto(a.id, 100),
    cliente: texto(a.cliente, 120),
    tipo: String(a.tipo) in TIPOS ? (a.tipo as Atualizacao['tipo']) : 'banco',
    revisaoOrigem: texto(a.revisaoOrigem, 20),
    revisaoDestino: texto(a.revisaoDestino, 20),
    inicio: texto(a.inicio, 16),
    fim: texto(a.fim, 16),
    responsavel: texto(a.responsavel, 80),
    chamado: texto(a.chamado, 20),
    status: String(a.status) in SITUACOES ? (a.status as Atualizacao['status']) : 'agendada',
    observacao: texto(a.observacao, 2000),
  };
  if (!ID.test(lida.id)) throw new Error('Atualização sem id válido.');
  const problema = validaAtualizacao(lida);
  if (problema) throw new Error(`${lida.cliente || lida.id}: ${problema}`);
  return lida;
}

export function leImportacao(conteudo: string): { atualizacoes: Atualizacao[]; procedimentos: Procedimento[] } {
  let dados: { atualizacoes?: unknown; procedimentos?: unknown };
  try {
    dados = JSON.parse(conteudo) as typeof dados;
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  return { atualizacoes: objetos(dados?.atualizacoes).map(leAtualizacao), procedimentos: objetos(dados?.procedimentos).map(leProcedimento) };
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtraProcedimentos(lista: Procedimento[], busca: string): Procedimento[] {
  const q = semAcento(busca.trim());
  return q ? lista.filter((p) => semAcento(`${p.categoria} ${p.titulo} ${p.texto}`).includes(q)) : lista;
}
