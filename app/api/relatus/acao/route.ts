import { NextResponse } from 'next/server';
import { autoriza, busca, buscaJson, noAtendimento, recusado, respostaDeErro, type AcessoRelatus } from '../_consulta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ContatoBruto { id?: number; nome?: string; email?: string }
interface ClassificacaoBruta { id?: number; nome?: string; template?: string }

const contatosDe = (lista: unknown) => (Array.isArray(lista) ? (lista as ContatoBruto[]) : []).filter((c) => c?.id != null).map((c) => ({ id: Number(c.id), nome: String(c.nome ?? ''), email: String(c.email ?? '') }));
const classificacoesDe = (lista: unknown) => (Array.isArray(lista) ? (lista as ClassificacaoBruta[]) : []).filter((c) => c?.id != null).map((c) => ({ id: Number(c.id), nome: String(c.nome ?? ''), template: String(c.template ?? '') }));

const pessoal = (acesso: AcessoRelatus): AcessoRelatus => ({ token: acesso.token, servidor: false });

export async function GET(req: Request) {
  const pedido = await autoriza(req);
  if (pedido instanceof NextResponse) return pedido;
  try {
    const dados = await noAtendimento(pedido.numero, pedido.acesso, async (token, caminho) => {
      const [contatos, classificacoes] = await Promise.all([
        buscaJson<unknown>(token, `${caminho}/contatos-cliente`),
        buscaJson<unknown>(token, '/v1/atendimentos/classificacoes-mensagem').catch(() => []),
      ]);
      return { contatos: contatosDe(contatos), classificacoes: classificacoesDe(classificacoes) };
    });
    return NextResponse.json(dados);
  } catch (erro) {
    return respostaDeErro(erro, 'Chamado não encontrado no Relatus.');
  }
}

export async function POST(req: Request) {
  const pedido = await autoriza(req);
  if (pedido instanceof NextResponse) return pedido;
  if (!pedido.acesso.token) return NextResponse.json({ erro: 'Para agir no chamado, entre no Relatus com o seu usuário em Perfil > Relatus.', entrarRelatus: true }, { status: 401 });
  const corpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const texto = typeof corpo.texto === 'string' ? corpo.texto.trim() : '';
  if (texto.length > 20_000) return recusado('O texto passou do tamanho permitido.', 400);

  try {
    if (corpo.acao === 'fechar') {
      await noAtendimento(pedido.numero, pessoal(pedido.acesso), (token, caminho) => busca(token, `${caminho}/fechar`, 30_000, { observacao: texto || null }));
      return NextResponse.json({ ok: true });
    }
    if (corpo.acao !== 'mensagem') return recusado('Ação inválida.', 400);
    const tipo = corpo.tipo === 'L' ? 'L' : 'E';
    if (!texto) return recusado('Digite o texto da mensagem.', 400);
    const classificacaoId = Number(corpo.classificacaoId);
    if (tipo === 'E' && !Number.isInteger(classificacaoId)) return recusado('Selecione uma classificação.', 400);
    await noAtendimento(pedido.numero, pessoal(pedido.acesso), async (token, caminho) => {
      const contato = tipo === 'E' && corpo.contatoId != null ? contatosDe(await buscaJson<unknown>(token, `${caminho}/contatos-cliente`)).find((c) => c.id === Number(corpo.contatoId)) : undefined;
      if (tipo === 'E' && corpo.contatoId != null && !contato) throw Object.assign(new Error('Contato do cliente não encontrado.'), { status: 400 });
      return busca(token, `${caminho}/mensagens`, 30_000, {
        tipo,
        texto,
        classificacaoId: tipo === 'E' ? classificacaoId : null,
        contato: contato?.nome ?? null,
        email: contato?.email || null,
        cc: null,
        ...(tipo === 'E' ? { continuarAtendimento: corpo.continuarAtendimento === true } : {}),
      });
    });
    return NextResponse.json({ ok: true });
  } catch (erro) {
    return respostaDeErro(erro, 'Chamado não encontrado no Relatus.');
  }
}
