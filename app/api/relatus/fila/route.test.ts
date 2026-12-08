/** @jest-environment node */
import { esqueceSessaoRelatus } from '../_sessao';

let mockEmail = '';
jest.mock('../../_servidor', () => ({
  verificaFirebase: jest.fn(async () => ({ ok: true, email: mockEmail, uid: `uid-${mockEmail}`, token: 't' })),
}));

const item = (n: number) => ({ numero: n, titulo: `Chamado ${n}`, cliente: 'Cliente A', operador: `Pessoa ${n}`, modalidade: 'SUPORTE TECNICO', status: '', destaque: null, dataAbertura: '2026-12-01', descricao: 'não deve voltar' });
let chamadas: { metodo: string; url: URL }[] = [];

function simula(slaFalha = false) {
  chamadas = [];
  global.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
    const u = new URL(String(url));
    chamadas.push({ metodo: init?.method ?? 'GET', url: u });
    if (u.pathname.endsWith('/v1/login')) return Response.json({ token: 'tk' });
    if (u.pathname.endsWith('/v1/me')) return Response.json({ perfil: 'Núcleo PTU' });
    if (u.pathname.endsWith('/v1/atendimentos/perfis')) return Response.json([{ id: 3, nome: 'Outro' }, { id: 9, nome: 'Núcleo PTU' }]);
    if (u.pathname.endsWith('/v1/atendimentos/operadores')) return Response.json(['Pessoa 1', '.PTU', { nome: 'Pessoa 3' }]);
    if (u.pathname.endsWith('/v1/indicadores-menu')) return Response.json({ perfilId: 77, perfilSelecionavel: false });
    if (u.pathname.endsWith('/v1/atendimentos/paginate')) {
      const pagina = Number(u.searchParams.get('page'));
      return Response.json({ data: pagina === 1 ? [item(1), item(2)] : pagina === 2 ? [item(3)] : [] });
    }
    if (u.pathname.endsWith('/v1/indicadores-menu/sla')) return slaFalha ? Response.json({}, { status: 403 }) : Response.json([{ chamado: 2, slaRestante: '01:30' }]);
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
}

const pede = async () => (await import('./route')).GET(new Request('http://localhost/api/relatus/fila'));

describe('fila de suporte do Relatus', () => {
  beforeEach(() => {
    mockEmail = 'gabriel.grechi@solus.inf.br';
    process.env.RELATUS_LOGIN = 'OPERADOR.TESTE';
    process.env.RELATUS_SENHA = 'senha-de-teste';
    delete process.env.NEXT_PUBLIC_RELATUS_USUARIOS;
    esqueceSessaoRelatus();
    simula();
  });

  it('lê todas as páginas de todos os operadores do perfil e junta o SLA', async () => {
    const corpo = await (await pede()).json();
    expect(corpo.perfil).toBe('Núcleo PTU');
    expect(corpo.avisos).toEqual([]);
    expect(corpo.sla).toBe(true);
    expect(corpo.itens.map((i: { numero: string; operador: string; horas: number | null }) => [i.numero, i.operador, i.horas])).toEqual([['1', 'Pessoa 1', null], ['2', 'Pessoa 2', 1.5], ['3', 'Pessoa 3', null]]);
    expect(JSON.stringify(corpo)).not.toContain('não deve voltar');
    const lista = chamadas.filter((c) => c.url.pathname.endsWith('/paginate'));
    expect(lista.map((c) => c.url.searchParams.get('page'))).toEqual(['1', '2']);
    expect(lista[0].url.searchParams.get('perfilId')).toBe('9');
    expect(lista[0].url.searchParams.get('situacao')).toBe('P');
    expect(lista[0].url.searchParams.getAll('operador')).toEqual(['Pessoa 1', '.PTU', 'Pessoa 3']);
    expect(corpo.operadores).toBe(3);
    const sla = chamadas.find((c) => c.url.pathname.endsWith('/indicadores-menu/sla'))!;
    expect(sla.url.searchParams.get('perfilId')).toBe('77');
    expect(['sort', 'direction', 'perPage'].map((p) => lista[0].url.searchParams.get(p))).toEqual(['dataAbertura', 'DESC', '20']);
  });

  it('é somente leitura: além do login, só usa GET e não toca em pausar ou estender SLA', async () => {
    await pede();
    expect(chamadas.filter((c) => c.metodo !== 'GET').map((c) => c.url.pathname)).toEqual(['/api/v1/login']);
    expect(chamadas.some((c) => /pausar|estender/.test(c.url.pathname))).toBe(false);
  });

  it('sem permissão na tela de SLA, mostra a fila sem SLA e sem aviso', async () => {
    simula(true);
    const corpo = await (await pede()).json();
    expect(corpo.itens).toHaveLength(3);
    expect(corpo.sla).toBe(false);
    expect(corpo.avisos).toEqual([]);
  });

  it('quando o Relatus recusa, informa a consulta e o motivo, sem os parâmetros', async () => {
    const normal = global.fetch;
    global.fetch = jest.fn(async (url: unknown, init?: RequestInit) =>
      String(url).includes('/paginate') ? Response.json({ mensagem: 'Ordenação inválida.' }, { status: 400 }) : normal(url as string, init)) as unknown as typeof fetch;
    const r = await pede();
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toBe('Relatus respondeu HTTP 400 em /v1/atendimentos/paginate. Ordenação inválida.');
  });

  it('fora da lista responde 404 sem consultar', async () => {
    mockEmail = 'outra@exemplo.com';
    expect((await pede()).status).toBe(404);
    expect(chamadas).toEqual([]);
  });
});
