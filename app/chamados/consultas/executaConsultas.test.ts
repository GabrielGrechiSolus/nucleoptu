import { executaConsulta, type Contexto } from './executaConsultas';
import { buscaPerfilGit, geraContextosDoGit } from '../atualizaGit';
import { lerChaveBm } from '../bmChave';
import { consultaRelatusEmLote } from './relatusLote';
import type { Chamado } from '../parse';

jest.mock('../../../firebase', () => ({ auth: { currentUser: { email: 'a@solus.inf.br' } }, db: {} }));
jest.mock('../atualizaGit', () => ({ buscaPerfilGit: jest.fn(), geraContextosDoGit: jest.fn(), textoDoResumo: () => 'resumo' }));
jest.mock('../bmChave', () => ({ lerChaveBm: jest.fn() }));
jest.mock('../bmQuadroSync', () => ({ lerMetaQuadroBm: jest.fn(), lerQuadroBm: jest.fn(), sincronizaQuadroBm: jest.fn() }));
jest.mock('../bmSync', () => ({ lerRegistrosBm: jest.fn(), sincronizaBm: jest.fn() }));
jest.mock('../vinculoBugsGrava', () => ({ gravaVinculosDosBugs: jest.fn(async () => 1) }));
jest.mock('./relatusLote', () => ({ consultaRelatusEmLote: jest.fn() }));

const itens = [{ numero: '568.361', atualizadoEm: '10/11/2026' }, { numero: '568.942', atualizadoEm: '20/11/2026' }] as Chamado[];
const contexto = (extra: Partial<Contexto> = {}): Contexto => ({ itens, escopo: { tipo: 'todos' }, gitUser: 'gabriel', podeRelatus: true, forcar: false, status: jest.fn(), deveParar: () => false, ...extra });

describe('executa consultas manuais', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (buscaPerfilGit as jest.Mock).mockResolvedValue({ dados: { usuario: {}, abertos: [], fechados: [] } });
    (geraContextosDoGit as jest.Mock).mockResolvedValue({ criados: 0, atualizados: 1, inalterados: 0, comRevision: 2, semChamado: 0, aviso: '' });
    (consultaRelatusEmLote as jest.Mock).mockResolvedValue({ consultados: 1, jaSalvos: 0, concluidosIgnorados: 1, erros: 0, parado: false, aviso: '' });
  });

  it('recusa escopo invalido sem consultar', async () => {
    const r = await executaConsulta('relatus', contexto({ escopo: { tipo: 'um', numero: '12' } }));
    expect(r.erro).toBe(true);
    expect(consultaRelatusEmLote).not.toHaveBeenCalled();
  });

  it('Relatus usa so os chamados do periodo', async () => {
    await executaConsulta('relatus', contexto({ escopo: { tipo: 'periodo', de: '2026-11-15', ate: '2026-11-30' } }));
    expect(consultaRelatusEmLote).toHaveBeenCalledWith(expect.objectContaining({ numeros: ['568942'], forcar: false }));
  });

  it('Relatus sem acesso nao consulta', async () => {
    const r = await executaConsulta('relatus', contexto({ podeRelatus: false }));
    expect(r.erro).toBe(true);
    expect(consultaRelatusEmLote).not.toHaveBeenCalled();
  });

  it('BM pede a chave quando nao ha', async () => {
    (lerChaveBm as jest.Mock).mockReturnValue('');
    const r = await executaConsulta('bm', contexto());
    expect(r.texto).toMatch(/chave/);
  });

  it('PR nao consulta revision e revision consulta', async () => {
    await executaConsulta('pr', contexto());
    expect((geraContextosDoGit as jest.Mock).mock.calls[0][2]).toMatchObject({ revisoes: false });
    await executaConsulta('revision', contexto({ escopo: { tipo: 'um', numero: '568361' } }));
    const opcoes = (geraContextosDoGit as jest.Mock).mock.calls[1][2];
    expect(opcoes.revisoes).toBe(true);
    expect([...opcoes.numeros]).toEqual(['568361']);
  });

  it('PR sem usuario do Git avisa', async () => {
    const r = await executaConsulta('pr', contexto({ gitUser: '' }));
    expect(r.erro).toBe(true);
    expect(buscaPerfilGit).not.toHaveBeenCalled();
  });
});

describe('modo automatico', () => {
  it('Relatus automatico ignora contextos encerrados', async () => {
    (consultaRelatusEmLote as jest.Mock).mockResolvedValue({ consultados: 1, jaSalvos: 0, concluidosIgnorados: 0, erros: 0, parado: false, aviso: '' });
    const lista = [{ numero: '568.361', situacao: 'encerrado' }, { numero: '568.942', situacao: 'corrigido' }] as Chamado[];
    await executaConsulta('relatus', contexto({ itens: lista, soAbertos: true }));
    expect(consultaRelatusEmLote).toHaveBeenCalledWith(expect.objectContaining({ numeros: ['568942'] }));
  });
});
