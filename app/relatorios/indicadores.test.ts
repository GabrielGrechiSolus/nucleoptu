import { assuntosRepetidos, desempenhoPorPessoa, leituras, periodoLivre, resumoSla, tempoESlaPorPessoa } from './indicadores';
import type { Analise } from './analise';
import type { ItemFila } from '../chamados/verificacao/classifica';

const linha = (numero: number, operador: string, titulo = 'Ajuste', cliente = 'Cliente A') => ({ numero, titulo, cliente, operador, modalidade: 'SUPORTE', status: '', destaque: '', dataAbertura: '2026-12-01' });
const analise = (extra: Partial<Analise> = {}): Analise => ({ perfil: 'P', inicio: '2026-12-01', fim: '2026-12-08', lidoEm: '', avisos: [], abertos: [], doPeriodo: [], fechadosPorAnalista: null, fechadosNoPeriodo: null, anterior: { abertos: null, fechados: null }, ...extra });

describe('periodo livre', () => {
  it('calcula o periodo anterior de mesmo tamanho', () => {
    expect(periodoLivre('2026-12-01', '2026-12-10')).toEqual({ inicio: '2026-12-01', fim: '2026-12-10', inicioAnterior: '2026-11-21', fimAnterior: '2026-11-30' });
  });
  it('recusa datas invertidas ou periodo longo demais', () => {
    expect(periodoLivre('2026-12-10', '2026-12-01')).toBeNull();
    expect(periodoLivre('2024-01-01', '2026-12-01')).toBeNull();
    expect(periodoLivre('x', '2026-12-01')).toBeNull();
  });
});

describe('desempenho por pessoa', () => {
  it('junta carteira, abertos, fechados e saldo, sem contar filas', () => {
    const a = analise({
      abertos: [linha(1, 'Ana'), linha(2, 'Ana'), linha(3, '.PTU'), linha(4, 'Bruno')],
      doPeriodo: [linha(1, 'Ana'), linha(5, 'Bruno'), linha(6, 'Bruno'), linha(7, '.PTU')],
      fechadosPorAnalista: [{ nome: 'Bruno', quantidade: 5 }, { nome: 'Ana', quantidade: 1 }],
    });
    const { linhas, fechadosEstimado } = desempenhoPorPessoa(a);
    expect(fechadosEstimado).toBe(false);
    expect(linhas).toEqual([
      { nome: 'Bruno', emCarteira: 1, abertosNoPeriodo: 2, fechados: 5, saldo: 3 },
      { nome: 'Ana', emCarteira: 2, abertosNoPeriodo: 1, fechados: 1, saldo: 0 },
    ]);
  });
  it('estima os fechados quando o relatorio nao vem', () => {
    const a = analise({ abertos: [linha(1, 'Ana')], doPeriodo: [linha(1, 'Ana'), linha(2, 'Ana'), linha(3, 'Ana')] });
    const { linhas, fechadosEstimado } = desempenhoPorPessoa(a);
    expect(fechadosEstimado).toBe(true);
    expect(linhas[0]).toMatchObject({ nome: 'Ana', fechados: 2, abertosNoPeriodo: 3, saldo: -1 });
  });
});

describe('fechados completos', () => {
  it('junta nomes iguais com acento ou caixa diferentes e soma os fechados', () => {
    const a = analise({ abertos: [linha(1, 'José Lima')], doPeriodo: [linha(1, 'JOSE LIMA')], fechadosPorAnalista: [{ nome: 'Jose  Lima', quantidade: 3 }, { nome: 'José Lima', quantidade: 2 }], fechadosNoPeriodo: 5 });
    const { linhas, fechadosForaDoRelatorio } = desempenhoPorPessoa(a);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ fechados: 5, emCarteira: 1, abertosNoPeriodo: 1 });
    expect(fechadosForaDoRelatorio).toBe(0);
  });
  it('mostra a diferenca entre o total do Relatus e a soma por analista', () => {
    const a = analise({ fechadosPorAnalista: [{ nome: 'Ana', quantidade: 4 }], fechadosNoPeriodo: 9 });
    expect(desempenhoPorPessoa(a).fechadosForaDoRelatorio).toBe(5);
    expect(desempenhoPorPessoa({ ...a, restrito: true }).fechadosForaDoRelatorio).toBe(0);
  });
});

describe('assuntos repetidos', () => {
  const a500 = (n: number, op: string, cliente = 'Cliente A') => linha(n, op, 'A500 sem executante', cliente);
  it('agrupa por assunto, pessoa e cliente e classifica a gravidade', () => {
    const a = analise({ doPeriodo: [a500(1, 'Ana'), a500(2, 'Ana'), a500(3, 'Bruno', 'Cliente B'), linha(9, 'Ana', 'Outro assunto qualquer')], abertos: [a500(4, 'Ana'), a500(5, 'Ana'), a500(6, 'Ana')] });
    const r = assuntosRepetidos(a);
    expect(r).toHaveLength(1);
    expect(r[0].total).toBe(6);
    expect(r[0].porPessoa[0]).toEqual({ nome: 'Ana', quantidade: 5 });
    expect(r[0].gravidade).toBe('atencao');
  });
  it('ignora assunto abaixo do minimo e conta chamado repetido uma vez', () => {
    const a = analise({ doPeriodo: [a500(1, 'Ana')], abertos: [a500(1, 'Ana'), a500(2, 'Ana')] });
    expect(assuntosRepetidos(a)).toEqual([]);
  });
});

describe('resumo do SLA', () => {
  const item = (faixa: ItemFila['faixa'], dias = 1, operador = 'Ana', local: ItemFila['local'] = 'mesa'): ItemFila => ({ numero: '1', titulo: '', cliente: '', operador, modalidade: '', status: '', local, triagem: '', faixa, horas: null, dias, aguardandoCliente: false, destaque: '', assunto: '' });
  it('conta faixas, percentual no prazo, antigos e vencidos por pessoa', () => {
    const r = resumoSla([item('vencido', 40), item('vencido', 2, 'Bruno'), item('ate8'), item('mais24'), item('pausado'), item('sem')]);
    expect(r).toMatchObject({ comRelogio: 4, vencidos: 2, ate8: 1, mais24: 1, pausados: 1, semRelogio: 1, noPrazo: 50, antigos: 1 });
    expect(r.vencidosPorPessoa).toEqual([{ nome: 'Ana', quantidade: 1 }, { nome: 'Bruno', quantidade: 1 }]);
  });
  it('sem relogio nao calcula percentual', () => expect(resumoSla([item('sem')]).noPrazo).toBeNull());
});

describe('leituras', () => {
  const base = { abertosNoPeriodo: 10, fechadosNoPeriodo: 10, abertosAnterior: null, fechadosAnterior: null, semAnalista: 0, sla: null };
  it('fila estavel quando entra e sai o mesmo tanto', () => expect(leituras(base)).toEqual(['Entraram e saíram 10 chamados: a fila ficou estável.']));
  it('avisa quando a fila cresce e quando os fechamentos caem', () => {
    const r = leituras({ ...base, abertosNoPeriodo: 20, fechadosNoPeriodo: 8, fechadosAnterior: 15, abertosAnterior: 10, semAnalista: 3 });
    expect(r[0]).toMatch(/cresceu em 12/);
    expect(r.join(' ')).toMatch(/caíram 47%/);
    expect(r.join(' ')).toMatch(/subiu 100%/);
    expect(r.join(' ')).toMatch(/3 chamado\(s\) pendente\(s\) estão sem analista/);
  });
  it('inclui SLA vencido e chamados antigos', () => {
    const sla = { comRelogio: 4, vencidos: 1, ate8: 1, ate24: 1, mais24: 1, pausados: 0, semRelogio: 0, noPrazo: 75, antigos: 2, vencidosPorPessoa: [] };
    expect(leituras({ ...base, sla }).join(' ')).toMatch(/1 chamado\(s\) estão com o SLA vencido; 75%.*2 chamado\(s\) abertos há mais de 30 dias/);
  });
});

describe('tma e sla por pessoa', () => {
  it('mede o tempo dos fechados no periodo e o prazo da fila de cada analista', () => {
    const a = analise({
      abertos: [linha(1, 'Ana')],
      doPeriodo: [linha(1, 'Ana'), { ...linha(2, 'Ana'), dataConclusao: '2026-12-03' }, { ...linha(3, 'Ana'), dataConclusao: '2026-12-05' }, linha(4, 'Bruno')],
    });
    const item = (operador: string, faixa: ItemFila['faixa']) => ({ operador, faixa, local: 'mesa' }) as ItemFila;
    const r = tempoESlaPorPessoa(a, [item('Ana', 'vencido'), item('Ana', 'ate8'), item('Ana', 'pausado'), item('Bruno', 'mais24')]);
    expect(r.get('Ana')).toEqual({ tmaDias: 3, medidos: 2, comRelogio: 2, vencidos: 1, noPrazo: 50 });
    expect(r.get('Bruno')).toEqual({ tmaDias: null, medidos: 0, comRelogio: 1, vencidos: 0, noPrazo: 100 });
  });
});
