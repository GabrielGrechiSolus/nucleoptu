import { NextResponse } from 'next/server';
import { podeVerRelatus } from '../../../chamados/relatusAcesso';
import { fechadosPorAnalistaDe, mesesValidos, padrinhosDe, periodoDe, totalFechadoDe, type Analise } from '../../../relatorios/analise';
import { mesmaPessoa } from '../../../relatorios/acesso';
import { periodoLivre } from '../../../relatorios/indicadores';
import { nivelDoUsuario } from '../../_nivelRelatorios';
import { leAtendimentos, leOperadores, linhaDe, perfilDoOperador } from '../_atendimentos';
import { autorizaRelatus, comAcesso, buscaJson, exigeConfiguracao, recusado, respostaDeErro } from '../_consulta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const POR_PAGINA = 100;

export async function GET(req: Request) {
  const pedido = await autorizaRelatus(req, (email) => podeVerRelatus(email));
  if (pedido instanceof NextResponse) return pedido;
  const { nivel, nome: nomeSistema } = await nivelDoUsuario(pedido.uid, pedido.email);
  if (nivel === 'nenhum') return recusado('Você não tem acesso aos relatórios. Peça a um administrador.', 403);
  const meses = mesesValidos(pedido.params.get('meses'));
  const livre = periodoLivre(pedido.params.get('inicio') ?? '', pedido.params.get('fim') ?? '');
  if (!meses && !livre) return recusado('Informe o período: 1, 2, 3 ou 6 meses, ou datas de início e fim (até 400 dias).', 400);
  const semConfiguracao = exigeConfiguracao(pedido.acesso);
  if (semConfiguracao) return semConfiguracao;

  try {
    const dados = await comAcesso(pedido.acesso, async (token): Promise<Analise | null> => {
      const perfil = await perfilDoOperador(token);
      if (!perfil) return null;
      const agora = new Date();
      const { inicio, fim, inicioAnterior, fimAnterior } = livre ?? periodoDe(meses ?? 1, agora);
      const avisos: string[] = [];
      const opcional = <T>(promessa: Promise<T>, aviso: string): Promise<T | null> =>
        promessa.catch((erro: Error & { status?: number }) => {
          if (erro.status === 401) throw erro;
          if (erro.status !== 403) avisos.push(`${aviso} ${erro.message}`);
          return null;
        });
      const contexto = await buscaJson<{ perfilId?: number | string | null }>(token, `/v1/relatorios-sustentacao/contexto?${new URLSearchParams({ perfilId: perfil.id })}`).catch(() => null);
      const perfilRelatorios = contexto?.perfilId ? String(contexto.perfilId) : perfil.id;
      const relatorio = (nome: string, de: string, ate: string) => buscaJson<unknown>(token, `/v1/relatorios-sustentacao/${nome}?${new URLSearchParams({ perfilId: perfilRelatorios, dataInicio: de, dataFim: ate })}`);
      const operadores = await leOperadores(token, perfil.id);
      const [abertos, doPeriodo, padrinhos, fechados, fechadosAntes, abertosAntes] = await Promise.all([
        leAtendimentos(token, { situacao: 'P', perfilId: perfil.id }, operadores, POR_PAGINA),
        leAtendimentos(token, { situacao: '', perfilId: perfil.id, dataAberturaInicio: inicio, dataAberturaFim: fim }, operadores, POR_PAGINA),
        opcional(relatorio('padrinhos', inicio, fim), 'O Relatus não devolveu os fechados por analista.'),
        opcional(relatorio('chamados-fechados', inicio, fim), 'O Relatus não devolveu o total de fechados.'),
        opcional(relatorio('chamados-fechados', inicioAnterior, fimAnterior), 'O Relatus não devolveu os fechados do período anterior.'),
        opcional(
          buscaJson<{ totalRecords?: unknown }>(token, `/v1/atendimentos/paginate?${new URLSearchParams({ situacao: '', perfilId: perfil.id, dataAberturaInicio: inicioAnterior, dataAberturaFim: fimAnterior, page: '1', perPage: '1' })}${operadores.map((o) => `&${new URLSearchParams({ operador: o })}`).join('')}`),
          'O Relatus não devolveu os abertos do período anterior.',
        ),
      ]);
      if (!abertos.completo || !doPeriodo.completo) avisos.push('A lista passou do limite de leitura; os totais podem estar menores que os do Relatus.');
      const meu = (operador: string) => nivel === 'todos' || mesmaPessoa(operador, nomeSistema, pedido.email);
      const filtra = <T,>(lista: T[], operador: (x: T) => string) => lista.filter((x) => meu(operador(x)));
      return {
        restrito: nivel !== 'todos',
        perfil: perfil.nome,
        inicio,
        fim,
        lidoEm: agora.toISOString(),
        avisos,
        abertos: filtra(abertos.linhas.map(linhaDe), (l) => l.operador),
        doPeriodo: filtra(doPeriodo.linhas.map(linhaDe), (l) => l.operador),
        fechadosPorAnalista: padrinhos === null ? null : filtra(fechadosPorAnalistaDe(padrinhos), (c) => c.nome),
        padrinhos: padrinhos === null ? null : filtra(padrinhosDe(padrinhos), (p) => p.nome),
        fechadosNoPeriodo: totalFechadoDe(fechados),
        anterior: { abertos: typeof abertosAntes?.totalRecords === 'number' ? abertosAntes.totalRecords : null, fechados: totalFechadoDe(fechadosAntes) },
      };
    });
    return dados ? NextResponse.json(dados) : recusado('Não encontrei o perfil do operador configurado no Relatus.', 404);
  } catch (erro) {
    return respostaDeErro(erro, 'Análise não encontrada no Relatus.');
  }
}
