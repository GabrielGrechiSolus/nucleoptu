import { NextResponse } from 'next/server';
import { podeVerRelatus } from '../../../chamados/relatusAcesso';
import { BASE, autorizaRelatus, recusado, respostaDeErro } from '../_consulta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RespostaLogin { token?: string; refreshToken?: string; requer2fa?: boolean; tokenDesafio?: string; estado2fa?: string; mensagem?: string; nome?: string }

async function relatus(caminho: string, corpo?: Record<string, string>, renovacao?: string): Promise<RespostaLogin> {
  const resposta = await fetch(`${BASE}${caminho}`, {
    method: 'POST',
    headers: { Accept: 'application/json', ...(corpo ? { 'Content-Type': 'application/json' } : {}), ...(renovacao ? { Authorization: `Bearer ${renovacao}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  const dados = (await resposta.json().catch(() => ({}))) as RespostaLogin;
  if (!resposta.ok) throw Object.assign(new Error(`O Relatus recusou o acesso (HTTP ${resposta.status}). ${dados.mensagem ?? ''}`.trim()), { status: resposta.status >= 500 ? 502 : 401 });
  return dados;
}

async function sessao(dados: RespostaLogin): Promise<NextResponse> {
  if (!dados.token || !dados.refreshToken) return recusado('O Relatus não devolveu a sessão.', 502);
  const resposta = await fetch(`${BASE}/v1/me`, { headers: { Authorization: `Bearer ${dados.token}`, Accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20_000) });
  const eu = (await resposta.json().catch(() => ({}))) as { nome?: string };
  return NextResponse.json({ token: dados.token, renovacao: dados.refreshToken, nome: eu.nome ?? '' });
}

export async function POST(req: Request) {
  const pedido = await autorizaRelatus(req, (email) => podeVerRelatus(email));
  if (pedido instanceof NextResponse) return pedido;
  const corpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const campo = (nome: string) => (typeof corpo[nome] === 'string' ? (corpo[nome] as string).trim() : '');
  const senha = typeof corpo.senha === 'string' ? corpo.senha : '';

  try {
    if (campo('renovacao')) return await sessao(await relatus('/v1/login/refresh', undefined, campo('renovacao')));
    if (campo('tokenDesafio')) {
      if (!/^\d{4,8}$/.test(campo('codigo'))) return recusado('Informe o código de verificação do Relatus.', 400);
      return await sessao(await relatus('/v1/login/2fa/verificar', { tokenDesafio: campo('tokenDesafio'), codigo: campo('codigo') }));
    }
    if (!campo('login') || !senha || campo('login').length > 100 || senha.length > 200) return recusado('Informe o login e a senha do Relatus.', 400);
    const dados = await relatus('/v1/login', { login: campo('login'), senha });
    if (dados.requer2fa && dados.tokenDesafio) return NextResponse.json({ tokenDesafio: dados.tokenDesafio, estado: dados.estado2fa ?? '' });
    return await sessao(dados);
  } catch (erro) {
    return respostaDeErro(erro, 'Login não encontrado no Relatus.');
  }
}
