/** @jest-environment node */
import { esqueceSessaoRelatus } from '../_sessao';

let mockEmail = '';
jest.mock('../../_servidor', () => ({
  verificaFirebase: jest.fn(async () => ({ ok: true, email: mockEmail, uid: `uid-${mockEmail}`, token: 't' })),
}));

const item = (n: number, operador = `Pessoa ${n}`) => ({ numero: n, titulo: `Chamado ${n}`, cliente: 'Cliente A', operador, modalidade: 'SUPORTE TECNICO', status: '', destaque: null, dataAbertura: '2026-12-01', descricao: 'não deve voltar' });
let chamadas: { metodo: string; url: URL }[] = [];

function simula(relatorios: 'ok' | 'proibido' = 'ok') {
  chamadas = [];
  global.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
    const u = new URL(String(url));
    chamadas.push({ metodo: init?.method ?? 'GET', url: u });
    if (u.pathname.endsWith('/v1/login')) return Response.json({ token: 'tk' });
    if (u.pathname.endsWith('/v1/me')) return Response.json({ perfil: 'Núcleo PTU' });
    if (u.pathname.endsWith('/v1/atendimentos/perfis')) return Response.json([{ id: 9, nome: 'Núcleo PTU' }]);
    if (u.pathname.endsWith('/v1/atendimentos/operadores')) return Response.json(['Pessoa 1', '.PTU']);
    if (u.pathname.endsWith('/v1/atendimentos/paginate')) {
      if (u.searchParams.get('perPage') === '1') return Response.json({ data: [item(9)], totalRecords: 7 });
      if (u.searchParams.get('page') !== '1') return Response.json({ data: [] });
      return Response.json({ data: u.searchParams.get('situacao') === 'P' ? [item(1), item(2, '.PTU')] : [item(2, '.PTU'), item(3)] });
    }
    if (u.pathname.includes('/v1/relatorios-sustentacao/')) {
      if (relatorios === 'proibido') return Response.json({ mensagem: 'Sem permissão.' }, { status: 403 });
      if (u.pathname.endsWith('/padrinhos')) return Response.json([{ analista: 'Pessoa 3', qtdFechados: 4 }]);
      if (u.pathname.endsWith('/chamados-fechados')) return Response.json([{ data: u.searchParams.get('dataInicio'), fechado: u.searchParams.get('dataInicio') === '2026-12-01' ? 5 : 2 }]);
    }
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
}

const pede = async (meses = '1') => (await import('./route')).GET(new Request(`http://localhost/api/relatus/analise?meses=${meses}`));

describe('análise de chamados do Relatus', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-08T15:00:00Z'), doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    mockEmail = 'pessoa@solus.inf.br';
    process.env.RELATUS_LOGIN = 'OPERADOR.TESTE';
    process.env.RELATUS_SENHA = 'senha-de-teste';
    delete process.env.NEXT_PUBLIC_RELATUS_USUARIOS;
    esqueceSessaoRelatus();
    simula();
  });
  afterEach(() => jest.useRealTimers());

  it('lê os abertos, os abertos no mês e os relatórios do período e do anterior', async () => {
    const corpo = await (await pede()).json();
    expect(corpo).toMatchObject({ perfil: 'Núcleo PTU', inicio: '2026-12-01', fim: '2026-12-08', avisos: [], fechadosNoPeriodo: 5, anterior: { abertos: 7, fechados: 2 } });
    expect(corpo.fechadosPorAnalista).toEqual([{ nome: 'Pessoa 3', quantidade: 4 }]);
    expect(corpo.abertos.map((l: { numero: string }) => l.numero)).toEqual(['1', '2']);
    expect(corpo.doPeriodo.map((l: { numero: string }) => l.numero)).toEqual(['2', '3']);
    expect(JSON.stringify(corpo)).not.toContain('não deve voltar');
    const lista = chamadas.filter((c) => c.url.pathname.endsWith('/paginate') && c.url.searchParams.get('perPage') !== '1');
    const doMes = lista.find((c) => c.url.searchParams.get('situacao') === '')!;
    expect(['dataAberturaInicio', 'dataAberturaFim', 'perfilId'].map((p) => doMes.url.searchParams.get(p))).toEqual(['2026-12-01', '2026-12-08', '9']);
    expect(doMes.url.searchParams.getAll('operador')).toEqual(['Pessoa 1', '.PTU']);
    const anterior = chamadas.find((c) => c.url.searchParams.get('perPage') === '1')!;
    expect(['dataAberturaInicio', 'dataAberturaFim'].map((p) => anterior.url.searchParams.get(p))).toEqual(['2026-11-01', '2026-11-30']);
    expect(anterior.url.searchParams.getAll('operador')).toEqual(['Pessoa 1', '.PTU']);
  });

  it('é somente leitura', async () => {
    await pede('6');
    expect(chamadas.filter((c) => c.metodo !== 'GET').map((c) => c.url.pathname)).toEqual(['/api/v1/login']);
  });

  it('sem permissão nos relatórios, segue sem aviso e deixa a contagem para a tela', async () => {
    simula('proibido');
    const corpo = await (await pede('3')).json();
    expect(corpo).toMatchObject({ inicio: '2026-10-01', avisos: [], fechadosPorAnalista: null, fechadosNoPeriodo: null, anterior: { abertos: 7, fechados: null } });
  });

  it('recusa período inválido e quem não é da Solus', async () => {
    expect((await pede('4')).status).toBe(400);
    mockEmail = 'outra@exemplo.com';
    expect((await pede()).status).toBe(404);
  });
});
