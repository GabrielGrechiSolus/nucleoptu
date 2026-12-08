/** @jest-environment jsdom */
import { descartaChamadosSalvos, lerChamados, invalidaChamados } from './chamadosDados';
import { lerRegistrosBm, invalidaRegistrosBm } from './bmSync';
import { lerQuadroBm, invalidaQuadroBm } from './bmQuadroSync';
import { limpaDadosSalvos } from './dadosSalvos';

const mockDisco = new Map<string, unknown>();
jest.mock('./cacheLocal', () => ({
  leCache: async (k: string) => (mockDisco.has(k) ? JSON.parse(JSON.stringify(mockDisco.get(k))) : null),
  gravaCache: async (k: string, v: unknown) => { mockDisco.set(k, v); },
  limpaCacheLocal: async () => mockDisco.clear(),
}));

let mockBanco: Record<string, Record<string, Record<string, unknown>>> = {};
let mockMeta: Record<string, unknown> | null = null;
let mockLeituras: string[] = [];

jest.mock('../../firebase', () => ({ db: {}, auth: { currentUser: null } }));
jest.mock('firebase/firestore', () => ({
  collection: (_db: unknown, nome: string) => ({ nome }),
  doc: (_db: unknown, ...partes: string[]) => partes.join('/'),
  where: (campo: string, _op: string, valor: unknown) => ({ campo, valor }),
  query: (c: { nome: string }, filtro: unknown) => ({ ...c, filtro }),
  getDoc: async () => ({ exists: () => Boolean(mockMeta), data: () => mockMeta }),
  getDocs: async (q: { nome: string; filtro?: { campo: string; valor: unknown } }) => {
    const valor = (v: unknown) => (v instanceof Date ? v.getTime() : typeof v === 'object' && v ? (v as { seconds: number }).seconds * 1000 : v);
    const docs = Object.entries(mockBanco[q.nome] ?? {}).filter(([, d]) => !q.filtro || (valor(d[q.filtro.campo]) as number) > (valor(q.filtro.valor) as number));
    mockLeituras.push(`${q.nome}:${q.filtro ? 'parcial' : 'completa'}:${docs.length}`);
    return { docs: docs.map(([id, d]) => ({ id, data: () => d })) };
  },
  setDoc: jest.fn(),
  writeBatch: jest.fn(),
  serverTimestamp: jest.fn(),
}));

const HORA = 3_600_000;
let agora = Date.parse('2026-12-08T10:00:00Z');
const seg = (iso: string) => ({ seconds: Date.parse(iso) / 1000, nanoseconds: 0 });

describe('listas salvas no navegador, lendo só o que mudou', () => {
  beforeEach(() => {
    limpaDadosSalvos();
    mockDisco.clear();
    mockLeituras = [];
    mockMeta = { sincronizadoEm: '2026-12-08T09:00:00.000Z', ids: [1, 2] };
    mockBanco = {
      chamados: { a: { numero: 'a', importadoEm: seg('2026-12-01T10:00:00Z') }, b: { numero: 'b', importadoEm: seg('2026-12-02T10:00:00Z') } },
      chamados_bm: { a: { chamado: 'a', sincronizadoEm: '2026-12-01T10:00:00.000Z' } },
      bm_quadro: { '1': { cardId: 1, titulo: 'um' }, '2': { cardId: 2, titulo: 'dois' } },
    };
    jest.spyOn(Date, 'now').mockImplementation(() => agora);
  });
  afterEach(() => jest.restoreAllMocks());

  it('a primeira leitura é completa; as seguintes trazem só o que mudou', async () => {
    expect(await lerChamados()).toHaveLength(2);
    invalidaChamados();
    mockBanco.chamados.c = { numero: 'c', importadoEm: seg('2026-12-08T09:30:00Z') };
    mockBanco.chamados.a = { numero: 'a mudou', importadoEm: seg('2026-12-08T09:40:00Z') };
    const lista = await lerChamados();
    expect(lista.map((c) => c.numero).sort()).toEqual(['a mudou', 'b', 'c']);
    expect(mockLeituras).toEqual(['chamados:completa:2', 'chamados:parcial:2']);
  });

  it('uma vez por dia relê tudo, para tirar o que foi excluído', async () => {
    await lerChamados();
    delete mockBanco.chamados.b;
    invalidaChamados();
    expect(await lerChamados()).toHaveLength(2);
    agora += 25 * HORA;
    invalidaChamados();
    expect(await lerChamados()).toHaveLength(1);
    agora -= 25 * HORA;
  });

  it('quem exclui chamados descarta a cópia salva e relê na hora', async () => {
    await lerChamados();
    delete mockBanco.chamados.b;
    await descartaChamadosSalvos();
    expect((await lerChamados()).map((c) => c.id)).toEqual(['a']);
  });

  it('os registros do BM também são atualizados por partes', async () => {
    await lerRegistrosBm();
    invalidaRegistrosBm();
    mockBanco.chamados_bm.d = { chamado: 'd', sincronizadoEm: '2026-12-08T09:50:00.000Z' };
    expect(Object.keys(await lerRegistrosBm()).sort()).toEqual(['a', 'd']);
    expect(mockLeituras).toEqual(['chamados_bm:completa:1', 'chamados_bm:parcial:2']);
  });

  it('o quadro do BM não é relido enquanto não houver sincronização nova', async () => {
    expect((await lerQuadroBm()).cartoes).toHaveLength(2);
    invalidaQuadroBm();
    expect((await lerQuadroBm()).cartoes).toHaveLength(2);
    expect(mockLeituras).toEqual(['bm_quadro:completa:2']);
    mockBanco.bm_quadro['3'] = { cardId: 3, titulo: 'três', gravadoEm: '2026-12-08T11:00:00.000Z' };
    mockMeta = { sincronizadoEm: '2026-12-08T11:00:00.000Z', ids: [2, 3] };
    invalidaQuadroBm();
    expect((await lerQuadroBm()).cartoes.map((c) => c.cardId).sort()).toEqual([2, 3]);
    expect(mockLeituras).toEqual(['bm_quadro:completa:2', 'bm_quadro:parcial:1']);
  });

  it('ao sair do sistema o que está salvo é apagado', async () => {
    await lerChamados();
    limpaDadosSalvos();
    await lerChamados();
    expect(mockLeituras).toEqual(['chamados:completa:2', 'chamados:completa:2']);
  });
});
