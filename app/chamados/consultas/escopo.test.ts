import { chamadosDoEscopo, dataDoChamado, diasDoGit, erroDoEscopo, numerosDoEscopo } from './escopo';
import type { Chamado } from '../parse';

const c = (numero: string, atualizadoEm: string, publicadoEm = ''): Chamado => ({ numero, atualizadoEm, publicadoEm }) as Chamado;
const lista = [c('568.361', '10/11/2026'), c('568.942', '20/11/2026'), c('569.001', '', '2026-12-01'), c('569.100', '')];

describe('escopo das consultas', () => {
  it('converte a data do chamado', () => {
    expect(dataDoChamado(lista[0])).toBe('2026-11-10');
    expect(dataDoChamado(lista[2])).toBe('2026-12-01');
    expect(dataDoChamado(lista[3])).toBe('');
  });

  it('um chamado ignora pontuacao', () => {
    expect(chamadosDoEscopo(lista, { tipo: 'um', numero: '568942' })).toEqual([lista[1]]);
    expect(numerosDoEscopo(lista, { tipo: 'um', numero: '570.000' })).toEqual(['570000']);
  });

  it('todos devolve a lista inteira', () => {
    expect(numerosDoEscopo(lista, { tipo: 'todos' })).toHaveLength(4);
  });

  it('periodo usa as datas e deixa de fora chamados sem data', () => {
    const periodo = chamadosDoEscopo(lista, { tipo: 'periodo', de: '2026-11-15', ate: '2026-12-31' });
    expect(periodo.map((x) => x.numero)).toEqual(['568.942', '569.001']);
  });

  it('valida o escopo', () => {
    expect(erroDoEscopo({ tipo: 'um', numero: '12' })).toMatch(/válido/);
    expect(erroDoEscopo({ tipo: 'periodo', de: '', ate: '2026-01-01' })).toMatch(/Informe/);
    expect(erroDoEscopo({ tipo: 'periodo', de: '2026-02-01', ate: '2026-01-01' })).toMatch(/depois/);
    expect(erroDoEscopo({ tipo: 'todos' })).toBe('');
  });

  it('calcula os dias para o GitHub', () => {
    const agora = Date.parse('2026-12-09T12:00:00');
    expect(diasDoGit({ tipo: 'periodo', de: '2026-12-01', ate: '2026-12-09' }, agora)).toBe(9);
    expect(diasDoGit({ tipo: 'todos' }, agora)).toBe(180);
  });
});
