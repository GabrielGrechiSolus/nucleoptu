import { buscaPerfilGit, invalidaPerfilGit, revisaoJaResolvida } from './atualizaGit';
import type { Chamado } from './parse';
import type { PrGithub } from './github';

jest.mock('../../firebase', () => ({ auth: { currentUser: { getIdToken: async () => 't' } }, db: {} }));
jest.mock('firebase/firestore', () => ({ doc: jest.fn(), serverTimestamp: jest.fn(), writeBatch: jest.fn() }));

const pr = (repo: string, numero: number, estado = 'mesclado') => ({ repo, numero, estado }) as unknown as PrGithub;

describe('perfil do Git salvo', () => {
  beforeEach(() => {
    invalidaPerfilGit();
    global.fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ usuario: { login: 'g' }, abertos: [], fechados: [] }) })) as unknown as typeof fetch;
  });

  it('nao consulta o GitHub de novo dentro da validade', async () => {
    await buscaPerfilGit('Gabriel', 60);
    await buscaPerfilGit('gabriel', 60);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('periodo diferente ou atualizar consulta de novo', async () => {
    await buscaPerfilGit('gabriel', 60);
    await buscaPerfilGit('gabriel', 30);
    await buscaPerfilGit('gabriel', 60, true);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });
});

describe('revision ja resolvida', () => {
  const existente = { revision: '120', prs: [{ repo: 'banco', numero: '10' }] } as unknown as Chamado;

  it('com revision e os mesmos PRs, nao consulta', () => {
    expect(revisaoJaResolvida(existente, [pr('banco', 10)])).toBe(true);
  });

  it('PR mesclado novo exige consulta', () => {
    expect(revisaoJaResolvida(existente, [pr('banco', 10), pr('app', 11)])).toBe(false);
  });

  it('sem revision exige consulta', () => {
    expect(revisaoJaResolvida({ ...existente, revision: '' } as Chamado, [pr('banco', 10)])).toBe(false);
    expect(revisaoJaResolvida(undefined, [pr('banco', 10)])).toBe(false);
  });
});
