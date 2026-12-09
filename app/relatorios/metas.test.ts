import { avaliaEquipe, avaliaPessoas, mesesRecentes, metasDe } from './metas';
import { paraCsv } from './csv';

const linha = (nome: string, fechados: number) => ({ nome, emCarteira: 0, abertosNoPeriodo: 0, fechados, saldo: 0 });

describe('metas', () => {
  it('normaliza metas invalidas', () => {
    expect(metasDe({ fechadosPorPessoa: '10', fechadosEquipe: 40.4, slaMinimo: 150, porPessoa: { Ana: 12, Bruno: -1, Carla: 'x' } })).toEqual({ fechadosPorPessoa: 0, fechadosEquipe: 40, slaMinimo: 100, porPessoa: { Ana: 12 } });
    expect(metasDe(null)).toEqual({ fechadosPorPessoa: 0, fechadosEquipe: 0, slaMinimo: 0, porPessoa: {} });
  });

  it('avalia pessoas usando a meta propria ou a padrao e ignora quem nao tem meta', () => {
    const r = avaliaPessoas([linha('Ana', 15), linha('Bruno', 6), linha('Carla', 3)], { fechadosPorPessoa: 10, fechadosEquipe: 0, slaMinimo: 0, porPessoa: { Carla: 0, Bruno: 5 } });
    expect(r).toEqual([
      { nome: 'Bruno', fechados: 6, meta: 5, percentual: 120, batida: true },
      { nome: 'Ana', fechados: 15, meta: 10, percentual: 150, batida: true },
      { nome: 'Carla', fechados: 3, meta: 10, percentual: 30, batida: false },
    ].sort((a, b) => b.percentual - a.percentual));
  });

  it('avalia a equipe e o SLA', () => {
    expect(avaliaEquipe(45, 92, { fechadosPorPessoa: 0, fechadosEquipe: 40, slaMinimo: 95, porPessoa: {} })).toMatchObject({ batida: true, slaBatido: false });
    expect(avaliaEquipe(10, null, { fechadosPorPessoa: 0, fechadosEquipe: 0, slaMinimo: 95, porPessoa: {} })).toMatchObject({ batida: false, slaBatido: null });
  });

  it('lista os ultimos meses, o atual ate hoje', () => {
    expect(mesesRecentes(3, '2026-12-09')).toEqual([
      { mes: '2026-10', inicio: '2026-10-01', fim: '2026-10-31' },
      { mes: '2026-11', inicio: '2026-11-01', fim: '2026-11-30' },
      { mes: '2026-12', inicio: '2026-12-01', fim: '2026-12-09' },
    ]);
    expect(mesesRecentes(2, '2027-01-15')[0]).toEqual({ mes: '2026-12', inicio: '2026-12-01', fim: '2026-12-31' });
  });
});

describe('csv', () => {
  it('usa ponto e virgula, aspas e protege formulas', () => {
    const t = paraCsv(['Nome', 'Valor'], [['Ana; Lima', 3], ['=SOMA(A1)', 'diz "oi"']]);
    expect(t).toBe('﻿Nome;Valor\r\n"Ana; Lima";3\r\n\'=SOMA(A1);"diz ""oi"""\r\n');
  });
});
