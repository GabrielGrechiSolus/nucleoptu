import { normaliza } from '../../busca/motor';
import type { LinhaRelatusFila } from '../../chamados/verificacao/classifica';
import { buscaJson } from './_consulta';

const MAX_PAGINAS = 60;

export const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

export const linhaDe = (a: Record<string, unknown>): LinhaRelatusFila => ({
  numero: texto(a.numero),
  titulo: texto(a.titulo),
  cliente: texto(a.cliente),
  operador: texto(a.operador),
  modalidade: texto(a.modalidade),
  status: texto(a.status),
  destaque: texto(a.destaque),
  dataAbertura: texto(a.dataAbertura),
  ...(texto(a.prioridade) ? { prioridade: texto(a.prioridade) } : {}),
  ...(texto(a.dataConclusao) ? { dataConclusao: texto(a.dataConclusao) } : {}),
});

export async function perfilDoOperador(token: string): Promise<{ id: string; nome: string } | null> {
  const [eu, perfis] = await Promise.all([
    buscaJson<{ perfil?: string }>(token, '/v1/me'),
    buscaJson<{ id: number | string; nome: string }[]>(token, '/v1/atendimentos/perfis'),
  ]);
  const perfil = perfis.find((p) => normaliza(p.nome) === normaliza(eu.perfil ?? ''));
  return perfil ? { id: String(perfil.id), nome: perfil.nome } : null;
}

export async function leOperadores(token: string, perfilId: string): Promise<string[]> {
  const lista = await buscaJson<unknown>(token, `/v1/atendimentos/operadores?${new URLSearchParams({ perfilId })}`);
  const nomes = (Array.isArray(lista) ? lista : []).map((o) => texto(typeof o === 'object' && o ? (o as { nome?: unknown }).nome : o));
  return [...new Set(nomes.filter(Boolean))];
}

export async function leAtendimentos(token: string, filtros: Record<string, string>, operadores: string[], porPagina = 20): Promise<{ linhas: Record<string, unknown>[]; completo: boolean }> {
  const linhas: Record<string, unknown>[] = [];
  let tamanho = 0;
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const consulta = new URLSearchParams({ ...filtros, page: String(pagina), perPage: String(porPagina), sort: 'dataAbertura', direction: 'DESC' });
    for (const operador of operadores) consulta.append('operador', operador);
    const { data } = await buscaJson<{ data?: Record<string, unknown>[] }>(token, `/v1/atendimentos/paginate?${consulta}`);
    const lote = Array.isArray(data) ? data : [];
    linhas.push(...lote);
    tamanho ||= lote.length;
    if (!lote.length || lote.length < tamanho) return { linhas, completo: true };
  }
  return { linhas, completo: false };
}
