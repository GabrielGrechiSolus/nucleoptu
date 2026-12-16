/** @jest-environment jsdom */
import { geraContextosDoGit, textoDoResumo, type DadosGit } from './chamados/atualizaGit';
import { limpaDadosSalvos } from './chamados/dadosSalvos';
import { contextoMudou } from './chamados/contextoMudou';
import { acompanhaQuadroBm } from './chamados/quadroNotificado';
import { quadroSincronizadoHaPouco } from './chamados/ritmoSincronizacao';
import { gitEmPausa, registraRespostaGit, retomaGit } from './chamados/pausaGit';
import { INTERVALO_PRESENCA_MS, PRESENCA_VALIDA_MS } from './presenca';

let mockSalvos: Record<string, unknown>[] = [];
const mockGravados: unknown[] = [];
let mockAvisaMeta: (meta: unknown) => void = () => undefined;
const mockLerQuadro = jest.fn(async () => ({ cartoes: [{ cardId: 1 }], meta: null }));

jest.mock('../firebase', () => ({ db: {}, auth: { currentUser: { email: 'pessoa@exemplo.com', getIdToken: async () => 't' } } }));
jest.mock('firebase/firestore', () => ({
  collection: (_db: unknown, nome: string) => nome,
  doc: (_db: unknown, ...partes: string[]) => partes.join('/'),
  getDoc: jest.fn(),
  getDocs: async () => ({ docs: mockSalvos.map((d) => ({ id: d.id as string, data: () => d })) }),
  setDoc: jest.fn(),
  serverTimestamp: () => 'agora',
  writeBatch: () => ({ set: (_r: unknown, d: unknown) => mockGravados.push(d), commit: async () => undefined }),
  onSnapshot: (_ref: unknown, ao: (s: unknown) => void) => {
    mockAvisaMeta = (meta) => ao({ exists: () => Boolean(meta), data: () => meta });
    return () => undefined;
  },
}));
jest.mock('./chamados/consultasLocais', () => ({
  ...jest.requireActual('./chamados/consultasLocais'),
  gravaLocais: async (_colecao: string, novos: Record<string, unknown>) => { mockGravados.push(...Object.values(novos)); },
}));
jest.mock('./chamados/bmQuadroSync', () => ({ lerQuadroBm: (...a: unknown[]) => mockLerQuadro(...(a as [])), DOC_META_QUADRO: 'bm_quadro_meta' }));

const dados: DadosGit = {
  usuario: { login: 'dev', nome: 'Pessoa Dev' } as DadosGit['usuario'],
  abertos: [{ repo: 'banco', numero: 10, titulo: 'hotfix/(568.001)-ajuste', corpo: 'Descrição', url: 'https://github.com/solussaude/banco/pull/10', estado: 'aberto', rascunho: false, criadoEm: '2026-11-20T10:00:00Z', fechadoEm: '', mescladoEm: '' } as DadosGit['abertos'][number]],
  fechados: [],
  truncado: false,
  dias: 60,
};

describe('redução de consumo do Firestore', () => {
  beforeEach(() => {
    limpaDadosSalvos();
    mockGravados.length = 0;
    mockSalvos = [];
    mockLerQuadro.mockClear();
    window.localStorage.clear();
    retomaGit();
    global.fetch = jest.fn(async () => ({ ok: true, text: async () => '{}', json: async () => ({}) })) as unknown as typeof fetch;
  });

  it('a geração pelo Git não regrava contexto que não mudou, mesmo em outro dia', async () => {
    const primeira = await geraContextosDoGit(dados);
    expect(primeira).toMatchObject({ criados: 1, atualizados: 0, inalterados: 0 });
    const gravado = mockGravados[0] as Record<string, unknown> & { docs: Record<string, string> };
    mockSalvos = [{ ...gravado, atualizadoEm: '01/01/2026', docs: { ...gravado.docs, 'GITHUB.md': gravado.docs['GITHUB.md'].replace(/Atualizado automaticamente em .*\n/, 'Atualizado automaticamente em 01/01/2026 a partir do GitHub de Outra (outra).\n') } }];
    limpaDadosSalvos();
    mockGravados.length = 0;
    const segunda = await geraContextosDoGit(dados);
    expect(segunda).toMatchObject({ criados: 0, atualizados: 0, inalterados: 1 });
    expect(mockGravados).toHaveLength(0);
    expect(textoDoResumo(segunda)).toContain('1 sem mudança');
  });

  it('mudança de verdade continua sendo gravada', async () => {
    await geraContextosDoGit(dados);
    mockSalvos = [mockGravados[0] as Record<string, unknown>];
    limpaDadosSalvos();
    mockGravados.length = 0;
    const mesclado = { ...dados, abertos: [], fechados: [{ ...dados.abertos[0], estado: 'mesclado', fechadoEm: '2026-11-25T10:00:00Z', mescladoEm: '2026-11-25T10:00:00Z' } as DadosGit['abertos'][number]] };
    expect(await geraContextosDoGit(mesclado)).toMatchObject({ atualizados: 1, inalterados: 0 });
    expect(mockGravados).toHaveLength(1);
  });

  it('a comparação ignora ordem de chaves, campos vazios e dados de importação', () => {
    const base = { id: '1', numero: '568.001', prs: [{ numero: '10', repo: 'banco' }], docs: { 'REGRA.md': 'a' }, revision: '' };
    expect(contextoMudou({ docs: { 'REGRA.md': 'a' }, prs: [{ repo: 'banco', numero: '10' }], numero: '568.001', id: '1', importadoEm: 'x', origem: 'github' } as never, base as never)).toBe(false);
    expect(contextoMudou(base as never, { ...base, revision: '2150' } as never)).toBe(true);
  });

  it('as notificações só releem o quadro quando há uma sincronização nova', async () => {
    const recebidos: unknown[] = [];
    acompanhaQuadroBm('u1', (c) => recebidos.push(c));
    const espera = () => new Promise((r) => setTimeout(r, 0));
    mockAvisaMeta(null);
    await espera();
    mockAvisaMeta({ sincronizadoEm: '2026-11-27T10:00:00Z' });
    await espera();
    mockAvisaMeta({ sincronizadoEm: '2026-11-27T10:00:00Z' });
    await espera();
    expect(mockLerQuadro).toHaveBeenCalledTimes(1);
    acompanhaQuadroBm('u1', (c) => recebidos.push(c));
    mockAvisaMeta({ sincronizadoEm: '2026-11-27T10:00:00Z' });
    await espera();
    expect(mockLerQuadro).toHaveBeenCalledTimes(1);
    mockAvisaMeta({ sincronizadoEm: '2026-11-27T11:00:00Z' });
    await espera();
    expect(mockLerQuadro).toHaveBeenCalledTimes(2);
    expect(recebidos).toHaveLength(2);
  });

  it('o quadro sincronizado há menos de uma hora não é sincronizado de novo', () => {
    const agora = Date.parse('2026-11-27T12:00:00Z');
    expect(quadroSincronizadoHaPouco({ sincronizadoEm: '2026-11-27T11:30:00Z' }, agora)).toBe(true);
    expect(quadroSincronizadoHaPouco({ sincronizadoEm: '2026-11-27T10:59:00Z' }, agora)).toBe(false);
    expect(quadroSincronizadoHaPouco(null, agora)).toBe(false);
  });

  it('depois de um 503 ou 429 as consultas do Git pausam por 30 minutos', () => {
    let agora = 1_800_000_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => agora);
    registraRespostaGit(200);
    expect(gitEmPausa()).toBe(false);
    registraRespostaGit(503);
    agora += 29 * 60_000;
    expect(gitEmPausa()).toBe(true);
    agora += 2 * 60_000;
    expect(gitEmPausa()).toBe(false);
    registraRespostaGit(429);
    expect(gitEmPausa()).toBe(true);
    jest.restoreAllMocks();
  });

  it('a presença é gravada a cada 2 minutos e continua válida com folga', () => {
    expect(INTERVALO_PRESENCA_MS).toBe(120_000);
    expect(PRESENCA_VALIDA_MS).toBeGreaterThanOrEqual(INTERVALO_PRESENCA_MS * 2);
  });
});
