/** @jest-environment node */
const mockGet = jest.fn();
jest.mock('./_firestore', () => ({ bancoDoAmbiente: () => ({ collection: () => ({ doc: () => ({ get: mockGet }) }) }) }));

const documento = (dados: Record<string, string>) => ({ exists: true, data: () => dados });
const limite = () => Object.assign(new Error('Quota exceeded.'), { code: 'RESOURCE_EXHAUSTED' });

describe('perfil lido pelo servidor', () => {
  let agora = 1_800_000_000_000;
  beforeEach(() => {
    jest.resetModules();
    mockGet.mockReset();
    jest.spyOn(Date, 'now').mockImplementation(() => agora);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  });
  afterEach(() => jest.restoreAllMocks());

  it('é reaproveitado por 5 minutos', async () => {
    const { dadosDoPerfil } = await import('./_servidor');
    mockGet.mockResolvedValue(documento({ noticeType: 'analise', gitUser: 'dev' }));
    await dadosDoPerfil('u1', 't');
    agora += 4 * 60_000;
    expect((await dadosDoPerfil('u1', 't')).gitUser).toBe('dev');
    expect(mockGet).toHaveBeenCalledTimes(1);
    agora += 2 * 60_000;
    await dadosDoPerfil('u1', 't');
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it('pode ser relido na hora, para um vínculo recém-alterado', async () => {
    const { dadosDoPerfil } = await import('./_servidor');
    mockGet.mockResolvedValueOnce(documento({ gitUser: 'antigo' })).mockResolvedValueOnce(documento({ gitUser: 'novo' }));
    await dadosDoPerfil('u1', 't');
    expect((await dadosDoPerfil('u1', 't', true)).gitUser).toBe('novo');
  });

  it('com o limite do banco estourado, usa o último perfil lido', async () => {
    const { dadosDoPerfil } = await import('./_servidor');
    mockGet.mockResolvedValueOnce(documento({ noticeType: 'analise', gitUser: 'dev' })).mockRejectedValue(limite());
    await dadosDoPerfil('u1', 't');
    agora += 30 * 60_000;
    expect(await dadosDoPerfil('u1', 't')).toMatchObject({ ok: true, gitUser: 'dev' });
  });

  it('sem perfil anterior, informa o limite e não faz uma segunda leitura', async () => {
    const { dadosDoPerfil, motivoDoPerfil } = await import('./_servidor');
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'projeto-de-teste';
    global.fetch = jest.fn() as unknown as typeof fetch;
    mockGet.mockRejectedValue(limite());
    const perfil = await dadosDoPerfil('u1', 't');
    expect(perfil).toMatchObject({ ok: false, status: 429 });
    expect(motivoDoPerfil(perfil.status)).toMatch(/limite diário do banco/);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
