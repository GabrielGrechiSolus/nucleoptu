/** @jest-environment node */
import { esqueceSessaoRelatus } from '../_sessao';

let mockEmail = '';
jest.mock('../../_servidor', () => ({
  verificaFirebase: jest.fn(async () => ({ ok: true, email: mockEmail, uid: `uid-${mockEmail}`, token: 't' })),
}));

let consultas: URL[] = [];

const pede = async (consulta = 'ano=2026') => {
  const { GET } = await import('./route');
  return GET(new Request(`http://localhost/api/relatus/plantao?${consulta}`));
};

describe('plantão no cronograma do Relatus', () => {
  beforeEach(() => {
    mockEmail = 'gabriel.grechi@solus.inf.br';
    process.env.RELATUS_LOGIN = 'OPERADOR.TESTE';
    process.env.RELATUS_SENHA = 'senha-de-teste';
    delete process.env.NEXT_PUBLIC_RELATUS_USUARIOS;
    esqueceSessaoRelatus();
    consultas = [];
    global.fetch = jest.fn(async (url: unknown) => {
      const u = new URL(String(url));
      consultas.push(u);
      if (u.pathname.endsWith('/v1/login')) return Response.json({ token: 'tk' });
      if (u.pathname.endsWith('/v1/cronograma/colaboradores')) return Response.json([{ id: 1, nome: 'Ana', email: 'ana@exemplo.com', perfilNome: 'Suporte' }]);
      if (u.pathname.endsWith('/v1/cronograma')) return Response.json([{ colaboradorId: 1, descricao: 'Plantão', dataInicio: '2026-12-14', dataFim: '2026-12-20', valorHora: 999 }]);
      return Response.json({}, { status: 404 });
    }) as unknown as typeof fetch;
  });

  it('lê a equipe toda e devolve só a escala, sem e-mail nem valores', async () => {
    const r = await pede();
    expect(await r.json()).toEqual({ ano: 2026, plantoes: [{ nome: 'Ana', equipe: 'Suporte', inicio: '2026-12-14', fim: '2026-12-20', descricao: 'Plantão' }] });
    expect(consultas.find((u) => u.pathname.endsWith('/v1/cronograma'))?.searchParams.has('colaboradorId')).toBe(false);
  });

  it('quem não tem sessão própria do Relatus precisa entrar', async () => {
    mockEmail = 'outra.pessoa@solus.inf.br';
    const r = await pede();
    expect(r.status).toBe(401);
    expect(consultas).toHaveLength(0);
  });

  it('recusa ano inválido e quem é de fora', async () => {
    expect((await pede('ano=abc')).status).toBe(400);
    mockEmail = 'alguem@exemplo.com';
    expect((await pede()).status).toBe(404);
  });
});
