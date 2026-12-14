import { NextResponse } from 'next/server';
import { podeVerRelatus } from '../../../chamados/relatusAcesso';
import { plantoesDoCronograma } from '../../../plantao/modelo';
import { autorizaRelatus, comAcesso, buscaJson, exigeConfiguracao, recusado, respostaDeErro } from '../_consulta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const pedido = await autorizaRelatus(req, podeVerRelatus);
  if (pedido instanceof NextResponse) return pedido;
  const ano = Number(pedido.params.get('ano'));
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) return recusado('Informe um ano válido.', 400);
  const semConfiguracao = exigeConfiguracao(pedido.acesso);
  if (semConfiguracao) return semConfiguracao;
  const periodo = { inicio: `${ano}-01-01`, fim: `${ano}-12-31` };

  try {
    const plantoes = await comAcesso(pedido.acesso, async (token) => {
      const colaboradores = await buscaJson<unknown>(token, `/v1/cronograma/colaboradores?${new URLSearchParams({ inicio: periodo.inicio })}`);
      const agenda = await buscaJson<unknown>(token, `/v1/cronograma?${new URLSearchParams(periodo)}`);
      return plantoesDoCronograma(agenda, colaboradores);
    });
    return NextResponse.json({ ano, plantoes });
  } catch (erro) {
    return respostaDeErro(erro, 'Cronograma não encontrado no Relatus.');
  }
}
