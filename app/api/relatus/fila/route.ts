import { NextResponse } from 'next/server';
import { podeVerRelatus } from '../../../chamados/relatusAcesso';
import { classificaLinha, horasDoSla, type LinhaRelatusFila } from '../../../chamados/verificacao/classifica';
import { normaliza } from '../../../busca/motor';
import { BASE, autorizaRelatus, buscaJson, exigeConfiguracao, recusado, respostaDeErro } from '../_consulta';
import { comTokenRelatus } from '../_sessao';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const POR_PAGINA = 20;
const MAX_PAGINAS = 60;
const HORAS_SLA = 100;

const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

const linhaDe = (a: Record<string, unknown>): LinhaRelatusFila => ({
  numero: texto(a.numero),
  titulo: texto(a.titulo),
  cliente: texto(a.cliente),
  operador: texto(a.operador),
  modalidade: texto(a.modalidade),
  status: texto(a.status),
  destaque: texto(a.destaque),
  dataAbertura: texto(a.dataAbertura),
});

async function leOperadores(token: string, perfilId: string): Promise<string[]> {
  const lista = await buscaJson<unknown>(token, `/v1/atendimentos/operadores?${new URLSearchParams({ perfilId })}`);
  const nomes = (Array.isArray(lista) ? lista : []).map((o) => texto(typeof o === 'object' && o ? (o as { nome?: unknown }).nome : o));
  return [...new Set(nomes.filter(Boolean))];
}

async function leSla(token: string, perfilId: string): Promise<Record<string, unknown>[]> {
  const contexto = await buscaJson<{ perfilId?: number | string }>(token, '/v1/indicadores-menu').catch((erro: { status?: number }) => {
    if (erro.status === 401) throw erro;
    return {} as { perfilId?: number | string };
  });
  const consulta = new URLSearchParams({ perfilId: String(contexto.perfilId ?? perfilId), tempoListagemHoras: String(HORAS_SLA) });
  return buscaJson<Record<string, unknown>[]>(token, `/v1/indicadores-menu/sla?${consulta}`);
}

async function leAbertos(token: string, perfilId: string, operadores: string[]): Promise<Record<string, unknown>[]> {
  const todos: Record<string, unknown>[] = [];
  let tamanho = 0;
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const consulta = new URLSearchParams({ situacao: 'P', perfilId, page: String(pagina), perPage: String(POR_PAGINA), sort: 'dataAbertura', direction: 'DESC' });
    for (const operador of operadores) consulta.append('operador', operador);
    const { data } = await buscaJson<{ data?: Record<string, unknown>[] }>(token, `/v1/atendimentos/paginate?${consulta}`);
    const lote = Array.isArray(data) ? data : [];
    todos.push(...lote);
    tamanho ||= lote.length;
    if (!lote.length || lote.length < tamanho) break;
  }
  return todos;
}

export async function GET(req: Request) {
  const pedido = await autorizaRelatus(req, (email) => podeVerRelatus(email));
  if (pedido instanceof NextResponse) return pedido;
  const semConfiguracao = exigeConfiguracao();
  if (semConfiguracao) return semConfiguracao;

  try {
    const dados = await comTokenRelatus(BASE, async (token) => {
      const [eu, perfis] = await Promise.all([
        buscaJson<{ perfil?: string }>(token, '/v1/me'),
        buscaJson<{ id: number | string; nome: string }[]>(token, '/v1/atendimentos/perfis'),
      ]);
      const perfil = perfis.find((p) => normaliza(p.nome) === normaliza(eu.perfil ?? ''));
      if (!perfil) return null;
      const avisos: string[] = [];
      const operadores = await leOperadores(token, String(perfil.id));
      const [abertos, relogios] = await Promise.all([
        leAbertos(token, String(perfil.id), operadores),
        leSla(token, String(perfil.id)).catch((erro: Error & { status?: number }) => {
          if (erro.status === 401) throw erro;
          avisos.push(`O Relatus não devolveu o SLA. ${erro.message}`);
          return [] as Record<string, unknown>[];
        }),
      ]);
      const sla = new Map<string, number>();
      for (const r of Array.isArray(relogios) ? relogios : []) {
        const horas = horasDoSla(r.slaRestante);
        if (horas !== null) sla.set(texto(r.chamado), horas);
      }
      const agora = Date.now();
      return { perfil: perfil.nome, operadores: operadores.length, lidoEm: new Date(agora).toISOString(), avisos, itens: abertos.map((a) => classificaLinha(linhaDe(a), sla, agora)).sort((a, b) => Number(a.numero) - Number(b.numero)) };
    });
    return dados ? NextResponse.json(dados) : recusado('Não encontrei o perfil do operador configurado no Relatus.', 404);
  } catch (erro) {
    return respostaDeErro(erro, 'Fila não encontrada no Relatus.');
  }
}
