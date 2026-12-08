/** @jest-environment node */
let mockEmail = '';
jest.mock('../../_servidor', () => ({
  verificaFirebase: jest.fn(async () => ({ ok: true, email: mockEmail, uid: `uid-${mockEmail}`, token: 't' })),
}));

let chamadas: { url: string; corpo: unknown; autorizacao?: string }[] = [];
function simula(login: Response) {
  chamadas = [];
  global.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
    const u = String(url);
    chamadas.push({ url: u, corpo: init?.body ? JSON.parse(String(init.body)) : undefined, autorizacao: (init?.headers as Record<string, string>)?.Authorization });
    if (u.endsWith('/v1/me')) return Response.json({ nome: 'Pessoa Um' });
    if (u.endsWith('/v1/login/2fa/verificar') || u.endsWith('/v1/login/refresh')) return Response.json({ token: 'tk2', refreshToken: 'rf2' });
    return login;
  }) as unknown as typeof fetch;
}

const entra = async (corpo: unknown) => (await import('./route')).POST(new Request('http://localhost/api/relatus/login', { method: 'POST', body: JSON.stringify(corpo) }));

describe('login pessoal no Relatus', () => {
  beforeEach(() => {
    mockEmail = 'pessoa@solus.inf.br';
    delete process.env.NEXT_PUBLIC_RELATUS_USUARIOS;
  });

  it('repassa login e senha ao Relatus e devolve só a sessão e o nome', async () => {
    simula(Response.json({ token: 'tk', refreshToken: 'rf' }));
    const r = await entra({ login: 'pessoa.um', senha: 'segredo' });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ token: 'tk', renovacao: 'rf', nome: 'Pessoa Um' });
    expect(chamadas[0]).toMatchObject({ url: 'https://relatus.solus.inf.br/api/v1/login', corpo: { login: 'pessoa.um', senha: 'segredo' } });
  });

  it('com dois fatores, pede o código e conclui com ele', async () => {
    simula(Response.json({ requer2fa: true, tokenDesafio: 'desafio', estado2fa: 'VERIFICAR' }));
    expect(await (await entra({ login: 'pessoa.um', senha: 'segredo' })).json()).toEqual({ tokenDesafio: 'desafio', estado: 'VERIFICAR' });
    expect((await entra({ tokenDesafio: 'desafio', codigo: '12' })).status).toBe(400);
    expect(await (await entra({ tokenDesafio: 'desafio', codigo: '123456' })).json()).toMatchObject({ token: 'tk2', renovacao: 'rf2' });
    expect(chamadas.find((c) => c.url.endsWith('/2fa/verificar'))?.corpo).toEqual({ tokenDesafio: 'desafio', codigo: '123456' });
  });

  it('renova a sessão com o token de renovação', async () => {
    simula(Response.json({}));
    expect(await (await entra({ renovacao: 'rf' })).json()).toMatchObject({ token: 'tk2', renovacao: 'rf2' });
    expect(chamadas[0]).toMatchObject({ url: 'https://relatus.solus.inf.br/api/v1/login/refresh', autorizacao: 'Bearer rf' });
  });

  it('senha errada volta como recusa, sem repetir a senha', async () => {
    simula(Response.json({ mensagem: 'Login ou senha inválidos.' }, { status: 401 }));
    const r = await entra({ login: 'pessoa.um', senha: 'segredo' });
    expect(r.status).toBe(401);
    const corpo = JSON.stringify(await r.json());
    expect(corpo).toContain('Login ou senha inválidos.');
    expect(corpo).not.toContain('segredo');
  });

  it('exige login e senha e recusa quem não é da Solus', async () => {
    simula(Response.json({}));
    expect((await entra({ login: 'pessoa.um' })).status).toBe(400);
    expect(chamadas).toEqual([]);
    mockEmail = 'outra@exemplo.com';
    expect((await entra({ login: 'a', senha: 'b' })).status).toBe(404);
  });
});
