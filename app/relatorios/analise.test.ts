import { fechadosPorAnalistaDe, mesesValidos, padrinhosDe, periodoDe, resume, totalFechadoDe, type Analise } from './analise';

const linha = (numero: number, operador: string, cliente = 'Cliente A', modalidade = 'SUPORTE TECNICO') => ({ numero, titulo: `Chamado ${numero}`, cliente, operador, modalidade, status: '', destaque: '', dataAbertura: '2026-12-01' });

const analise = (extra: Partial<Analise> = {}): Analise => ({
  perfil: 'Núcleo PTU',
  inicio: '2026-12-01',
  fim: '2026-12-08',
  lidoEm: '2026-12-08T10:00:00Z',
  avisos: [],
  abertos: [linha(1, 'Pessoa Um'), linha(2, '.PTU'), linha(3, '', 'Cliente B'), linha(4, '.PTU.CORRECAO', 'Cliente B', 'CORRECAO')],
  doPeriodo: [linha(3, '', 'Cliente B'), linha(5, 'Pessoa Um'), linha(6, 'Pessoa Dois', 'Cliente C'), linha(7, 'Pessoa Um')],
  fechadosPorAnalista: null,
  fechadosNoPeriodo: null,
  anterior: { abertos: null, fechados: null },
  ...extra,
});

describe('análise de chamados por período', () => {
  it('aceita só mês, bimestre, trimestre e semestre', () => {
    expect([1, '2', 3, 6].map(mesesValidos)).toEqual([1, 2, 3, 6]);
    expect([0, 4, 12, 'x', null].map(mesesValidos)).toEqual([null, null, null, null, null]);
  });

  it('o período começa no primeiro dia do mês, contando o atual, e o anterior tem o mesmo tamanho', () => {
    const agora = new Date('2026-12-08T15:00:00Z');
    expect(periodoDe(1, agora)).toEqual({ inicio: '2026-12-01', fim: '2026-12-08', inicioAnterior: '2026-11-01', fimAnterior: '2026-11-30' });
    expect(periodoDe(2, agora)).toEqual({ inicio: '2026-11-01', fim: '2026-12-08', inicioAnterior: '2026-09-01', fimAnterior: '2026-10-31' });
    expect(periodoDe(6, agora)).toEqual({ inicio: '2026-07-01', fim: '2026-12-08', inicioAnterior: '2026-01-01', fimAnterior: '2026-06-30' });
    expect(periodoDe(3, new Date('2027-02-01T02:00:00Z'))).toMatchObject({ inicio: '2026-11-01', fim: '2027-01-31' });
  });

  it('conta pendentes, sem analista e fechados pelo cruzamento com os abertos', () => {
    const r = resume(analise());
    expect(r).toMatchObject({ pendentes: 4, semAnalista: 3, abertosNoPeriodo: 4, fechadosNoPeriodo: 3, aindaAbertosDoPeriodo: 1, fechadosPorAnalistaEstimado: true });
    expect(r.fechadosPorAnalista).toEqual([{ nome: 'Pessoa Um', quantidade: 2 }, { nome: 'Pessoa Dois', quantidade: 1 }]);
    expect(r.semAnalistaPorFila).toEqual([{ nome: '.PTU', quantidade: 1 }, { nome: '.PTU.CORRECAO', quantidade: 1 }, { nome: 'Sem operador', quantidade: 1 }]);
    expect(r.porCliente).toEqual([{ nome: 'Cliente A', pendentes: 2, doPeriodo: 2 }, { nome: 'Cliente B', pendentes: 2, doPeriodo: 1 }, { nome: 'Cliente C', pendentes: 0, doPeriodo: 1 }]);
    expect(r.porModalidade.map((m) => m.nome)).toEqual(['SUPORTE TECNICO', 'CORRECAO']);
  });

  it('usa os relatórios do Relatus quando eles vêm', () => {
    const r = resume(analise({ fechadosPorAnalista: [{ nome: 'Pessoa Três', quantidade: 9 }], fechadosNoPeriodo: 20 }));
    expect(r.fechadosNoPeriodo).toBe(20);
    expect(r.fechadosPorAnalista).toEqual([{ nome: 'Pessoa Três', quantidade: 9 }]);
    expect(r.fechadosPorAnalistaEstimado).toBe(false);
  });

  it('lê os relatórios de fechados por analista e por dia', () => {
    expect(fechadosPorAnalistaDe([{ analista: 'B', qtdFechados: '3' }, { analista: 'A', qtdFechados: 5 }, { analista: 'C', qtdFechados: 0 }, { qtdFechados: 2 }])).toEqual([{ nome: 'A', quantidade: 5 }, { nome: 'B', quantidade: 3 }]);
    expect(totalFechadoDe([{ data: '2026-12-01', fechado: 4 }, { data: '2026-12-02', fechado: '6' }])).toBe(10);
    expect(totalFechadoDe(null)).toBeNull();
    expect(fechadosPorAnalistaDe({})).toEqual([]);
  });
});

describe('acompanhamento padrinhos do Relatus', () => {
  it('traz os mesmos campos de Estatísticas de atendimentos', () => {
    expect(padrinhosDe([{ analista: 'Pessoa 1', diasSolus: 8, qtdFechados: 15, coeficiente: '1,875', totalEstouro: 0, tma: '01:34', totalEncaminhados: 2, totalDevolucao: 1, percPendenteCliente: '10%' }, { analista: '' }])).toEqual([
      { nome: 'Pessoa 1', diasSolus: 8, fechados: 15, coeficiente: '1,875', estourados: 0, tma: '01:34', encaminhados: 2, devolvidos: 1, pendenteCliente: '10%' },
    ]);
  });
});
