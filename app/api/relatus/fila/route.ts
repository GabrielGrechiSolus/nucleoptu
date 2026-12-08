import { NextResponse } from 'next/server';
import { podeVerRelatus } from '../../../chamados/relatusAcesso';
import { classificaLinha, horasDoSla } from '../../../chamados/verificacao/classifica';
import { leAtendimentos, leOperadores, linhaDe, perfilDoOperador, texto } from '../_atendimentos';
import { BASE, autorizaRelatus, buscaJson, exigeConfiguracao, recusado, respostaDeErro } from '../_consulta';
import { comTokenRelatus } from '../_sessao';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const HORAS_SLA = 100;

async function leSla(token: string, perfilId: string): Promise<Record<string, unknown>[]> {
  const contexto = await buscaJson<{ perfilId?: number | string }>(token, '/v1/indicadores-menu').catch((erro: { status?: number }) => {
    if (erro.status === 401) throw erro;
    return {} as { perfilId?: number | string };
  });
  const consulta = new URLSearchParams({ perfilId: String(contexto.perfilId ?? perfilId), tempoListagemHoras: String(HORAS_SLA) });
  return buscaJson<Record<string, unknown>[]>(token, `/v1/indicadores-menu/sla?${consulta}`);
}

export async function GET(req: Request) {
  const pedido = await autorizaRelatus(req, (email) => podeVerRelatus(email));
  if (pedido instanceof NextResponse) return pedido;
  const semConfiguracao = exigeConfiguracao();
  if (semConfiguracao) return semConfiguracao;

  try {
    const dados = await comTokenRelatus(BASE, async (token) => {
      const perfil = await perfilDoOperador(token);
      if (!perfil) return null;
      const avisos: string[] = [];
      let comSla = true;
      const operadores = await leOperadores(token, String(perfil.id));
      const [abertos, relogios] = await Promise.all([
        leAtendimentos(token, { situacao: 'P', perfilId: perfil.id }, operadores).then((r) => r.linhas),
        leSla(token, String(perfil.id)).catch((erro: Error & { status?: number }) => {
          if (erro.status === 401) throw erro;
          comSla = false;
          if (erro.status !== 403) avisos.push(`O Relatus não devolveu o SLA. ${erro.message}`);
          return [] as Record<string, unknown>[];
        }),
      ]);
      const sla = new Map<string, number>();
      for (const r of Array.isArray(relogios) ? relogios : []) {
        const horas = horasDoSla(r.slaRestante);
        if (horas !== null) sla.set(texto(r.chamado), horas);
      }
      const agora = Date.now();
      return { perfil: perfil.nome, operadores: operadores.length, lidoEm: new Date(agora).toISOString(), sla: comSla, avisos, itens: abertos.map((a) => classificaLinha(linhaDe(a), sla, agora)).sort((a, b) => Number(a.numero) - Number(b.numero)) };
    });
    return dados ? NextResponse.json(dados) : recusado('Não encontrei o perfil do operador configurado no Relatus.', 404);
  } catch (erro) {
    return respostaDeErro(erro, 'Fila não encontrada no Relatus.');
  }
}
