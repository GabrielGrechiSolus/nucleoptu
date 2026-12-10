/** @jest-environment node */
import { esqueceGuids } from '../_consulta';
import { esqueceSessaoRelatus } from '../_sessao';

jest.mock('../../_servidor', () => ({
  verificaFirebase: jest.fn(async () => ({ ok: true, email: 'analista@solus.inf.br', uid: 'uid-1', token: 't' })),
}));

const API = 'https://relatus.solus.inf.br/api/v1';
const PESSOAL = 'aaa.bbb.ccc';
let chamadas: { caminho: string; metodo: string; corpo: unknown; token: string }[] = [];

beforeEach(() => {
  process.env.RELATUS_LOGIN = 'OPERADOR.TESTE';
  process.env.RELATUS_SENHA = 'senha-de-teste';
  delete process.env.NEXT_PUBLIC_RELATUS_USUARIOS;
  esqueceSessaoRelatus();
  esqueceGuids();
  chamadas = [];
  global.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
    const caminho = String(url).replace(API, '');
    chamadas.push({ caminho, metodo: init?.method ?? 'GET', corpo: init?.body ? JSON.parse(String(init.body)) : undefined, token: String((init?.headers as Record<string, string>)?.Authorization ?? '') });
    if (caminho === '/atendimentos/numero/568361') return Response.json({ guid: 'g1' });
    if (caminho === '/atendimentos/g1/contatos-cliente') return Response.json([{ id: 7, nome: 'Contato Teste', email: 'contato@exemplo.com' }]);
    if (caminho === '/atendimentos/classificacoes-mensagem') return Response.json([{ id: 3, nome: 'Retorno', template: 'Prezados,' }]);
    if (caminho === '/atendimentos/g1/fechar' || caminho === '/atendimentos/g1/mensagens') return Response.json({ id: 1 });
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
});

const posta = async (corpo: unknown, comSessao = true) => {
  const { POST } = await import('./route');
  return POST(new Request('http://localhost/api/relatus/acao?numero=568361', { method: 'POST', body: JSON.stringify(corpo), headers: comSessao ? { 'x-relatus-token': PESSOAL } : {} })) as Promise<Response>;
};

describe('ações no chamado do Relatus', () => {
  it('lista contatos e classificações para complementar', async () => {
    const { GET } = await import('./route');
    const r = await GET(new Request('http://localhost/api/relatus/acao?numero=568361', { headers: { 'x-relatus-token': PESSOAL } }));
    expect(await r.json()).toEqual({ contatos: [{ id: 7, nome: 'Contato Teste', email: 'contato@exemplo.com' }], classificacoes: [{ id: 3, nome: 'Retorno', template: 'Prezados,' }] });
  });

  it('não age com a conta do servidor: exige a sessão do analista', async () => {
    const r = await posta({ acao: 'fechar' }, false);
    expect(r.status).toBe(401);
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false);
  });

  it('fecha o chamado com a observação, como o Relatus web', async () => {
    expect((await posta({ acao: 'fechar', texto: ' Resolvido ' })).status).toBe(200);
    expect(chamadas.at(-1)).toEqual({ caminho: '/atendimentos/g1/fechar', metodo: 'POST', corpo: { observacao: 'Resolvido' }, token: `Bearer ${PESSOAL}` });
  });

  it('complementa com o contato resolvido no servidor', async () => {
    expect((await posta({ acao: 'mensagem', tipo: 'E', texto: 'Olá', classificacaoId: 3, contatoId: 7, continuarAtendimento: true, email: 'outro@x.com' })).status).toBe(200);
    expect(chamadas.at(-1)?.corpo).toEqual({ tipo: 'E', texto: 'Olá', classificacaoId: 3, contato: 'Contato Teste', email: 'contato@exemplo.com', cc: null, continuarAtendimento: true });
  });

  it('laudo interno não leva classificação nem contato', async () => {
    expect((await posta({ acao: 'mensagem', tipo: 'L', texto: 'Nota' })).status).toBe(200);
    expect(chamadas.at(-1)?.corpo).toEqual({ tipo: 'L', texto: 'Nota', classificacaoId: null, contato: null, email: null, cc: null });
  });

  it('recusa mensagem ao cliente sem classificação', async () => {
    expect((await posta({ acao: 'mensagem', tipo: 'E', texto: 'Olá' })).status).toBe(400);
  });
});
