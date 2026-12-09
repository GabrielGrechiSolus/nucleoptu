import { consultaRelatusEmLote } from './relatusLote';
import { estadoRelatus, obtemRelatus } from '../relatusCache';

jest.mock('../relatusCache', () => ({ estadoRelatus: jest.fn(), obtemRelatus: jest.fn() }));

const mockEstado = estadoRelatus as jest.Mock;
const mockObtem = obtemRelatus as jest.Mock;
const base = { onProgresso: jest.fn(), deveParar: () => false };

describe('consulta do Relatus em lote', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockObtem.mockResolvedValue({});
  });

  it('so consulta o que falta ou venceu', async () => {
    mockEstado.mockImplementation(async (n: string) => ({ 11111: 'concluido', 22222: 'valido', 33333: 'vencido', 44444: 'ausente' })[n]);
    const r = await consultaRelatusEmLote({ ...base, numeros: ['11111', '22222', '33333', '44444'] });
    expect(r).toMatchObject({ concluidosIgnorados: 1, jaSalvos: 1, consultados: 2, erros: 0 });
    expect(mockObtem.mock.calls.map((c) => c[0]).sort()).toEqual(['33333', '44444']);
  });

  it('forcar ignora o que esta salvo', async () => {
    mockEstado.mockResolvedValue('concluido');
    const r = await consultaRelatusEmLote({ ...base, numeros: ['11111', '22222'], forcar: true });
    expect(r.consultados).toBe(2);
    expect(mockEstado).not.toHaveBeenCalled();
  });

  it('para quando o Relatus pede login', async () => {
    mockEstado.mockResolvedValue('ausente');
    mockObtem.mockRejectedValue(new Error('Entre no Relatus para consultar.'));
    const r = await consultaRelatusEmLote({ ...base, numeros: ['11111', '22222', '33333', '44444', '55555', '66666', '77777'] });
    expect(r.parado).toBe(true);
    expect(r.aviso).toMatch(/Entre no Relatus/);
    expect(mockObtem.mock.calls.length).toBeLessThan(7);
  });

  it('respeita o pedido de parada', async () => {
    mockEstado.mockResolvedValue('ausente');
    const r = await consultaRelatusEmLote({ ...base, numeros: ['11111', '22222'], deveParar: () => true });
    expect(r.parado).toBe(true);
    expect(mockObtem).not.toHaveBeenCalled();
  });
});

describe('gancho apos consultar', () => {
  it('chama aoConsultar com o detalhe e conta falhas sem parar', async () => {
    mockEstado.mockResolvedValue('ausente');
    mockObtem.mockResolvedValue({ dados: { bugfix: { chamado: '1', texto: '' } } });
    const aoConsultar = jest.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const r = await consultaRelatusEmLote({ ...base, numeros: ['11111', '22222'], aoConsultar });
    expect(aoConsultar).toHaveBeenCalledTimes(2);
    expect(aoConsultar).toHaveBeenCalledWith('11111', { bugfix: { chamado: '1', texto: '' } });
    expect(r).toMatchObject({ consultados: 2, falhasExtras: 1, erros: 0 });
  });
});
