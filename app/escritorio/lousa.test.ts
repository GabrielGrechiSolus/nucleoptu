import { metasDaSemana, motivoSalgadinho, observacoesAtuais, periodoDe, rotuloPeriodo, salgadinhosPendentes, semanaDe, type RegistroLousa } from './lousa';

const quarta = new Date(2026, 11, 9, 10);

describe('lousa da equipe', () => {
  it('a semana começa na segunda, inclusive no domingo', () => {
    expect(semanaDe(quarta)).toBe('2026-12-07');
    expect(semanaDe(new Date(2026, 11, 13, 23))).toBe('2026-12-07');
    expect(semanaDe(new Date(2026, 11, 14, 0))).toBe('2026-12-14');
    expect(semanaDe(new Date(2027, 0, 1))).toBe('2026-12-28');
  });

  it('cada observação vale para a semana, o mês ou o ano em que foi escrita', () => {
    expect(['semana', 'mes', 'ano'].map((e) => periodoDe(e as 'semana', quarta))).toEqual(['2026-12-07', '2026-12', '2026']);
    expect(rotuloPeriodo('semana', '2026-12-07')).toBe('semana de 07/12');
    expect(rotuloPeriodo('mes', '2026-12')).toBe('12/2026');
    const registros: RegistroLousa[] = [
      { id: '1', tipo: 'observacao', escopo: 'mes', periodo: '2026-12', texto: 'atual' },
      { id: '2', tipo: 'observacao', escopo: 'mes', periodo: '2026-11', texto: 'antigo' },
      { id: '3', tipo: 'observacao', escopo: 'ano', periodo: '2026', texto: 'do ano' },
    ];
    expect(observacoesAtuais(registros, 'mes', quarta).map((r) => r.id)).toEqual(['1']);
    expect(observacoesAtuais(registros, 'ano', quarta).map((r) => r.id)).toEqual(['3']);
  });

  it('mostra só as metas desta semana', () => {
    const registros: RegistroLousa[] = [{ id: 'a', tipo: 'meta-semana', semana: '2026-12-07' }, { id: 'b', tipo: 'meta-semana', semana: '2026-11-30' }];
    expect(metasDaSemana(registros, quarta).map((r) => r.id)).toEqual(['a']);
  });

  it('salgadinho pendente inclui os antigos de férias e experiência e a meta mensal batida', () => {
    const registros: RegistroLousa[] = [
      { id: 's1', tipo: 'salgadinho', texto: 'Aniversário', participanteNome: 'Ana', salgadoPago: false },
      { id: 's2', tipo: 'salgadinho', salgadoPago: true },
      { id: 'f', tipo: 'ferias', titulo: 'Férias', data: '2026-12-01', salgadoPago: false },
      { id: 'm1', tipo: 'meta', mes: '2026-11', metaChamados: 30, chamadosAbertos: 20, salgadoPago: false },
      { id: 'm2', tipo: 'meta', mes: '2026-12', metaChamados: 30, chamadosAbertos: 20, salgadoPago: false },
      { id: 'o', tipo: 'observacao' },
    ];
    expect(salgadinhosPendentes(registros, quarta).map((r) => r.id)).toEqual(['s1', 'f', 'm1']);
    expect(salgadinhosPendentes(registros, quarta).map(motivoSalgadinho)).toEqual(['Aniversário', 'Férias · 01/12/2026', 'Meta batida · 2026-11']);
  });
});
