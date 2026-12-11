import { MESAS_PADRAO, assentosDe, descreveReuniao, emAndamento, lePlanta, mudaCadeiras, proximaOcorrencia, removeMesa, salaDaReuniao, type ReuniaoProgramada } from './planta';

const daily: ReuniaoProgramada = { id: 'd', nome: 'Daily', dias: [1, 3], datas: ['2026-12-12'], inicio: '09:00', fim: '09:30' };

describe('planta do escritório', () => {
  it('lê a configuração salva e usa as mesas padrão quando não há nenhuma', () => {
    expect(lePlanta(undefined)).toEqual({ mesas: MESAS_PADRAO, removidos: [], reunioes: [], nucleos: {} });
    const planta = lePlanta({ mesas: [{ id: 'm', nome: 'Mesa A', norte: 40, sul: -1 }, { nome: 'sem id' }], removidos: ['u1', 3], reunioes: [daily, { id: 'x', nome: 'Hora ruim', inicio: '25:00', fim: '26:00' }] });
    expect(planta.mesas).toEqual([{ id: 'm', nome: 'Mesa A', norte: 12, sul: 0 }]);
    expect(planta.removidos).toEqual(['u1']);
    expect(planta.reunioes.map((r) => r.id)).toEqual(['d']);
    expect(lePlanta({ nucleos: { 'nucleo-1': '  Suporte PTU ', 'nucleo-2': '  ', x: 3 } }).nucleos).toEqual({ 'nucleo-1': 'Suporte PTU' });
  });

  it('aumenta e diminui cadeiras sem deixar a mesa vazia', () => {
    const mesas = [{ id: 'm', nome: 'M', norte: 1, sul: 0 }];
    expect(mudaCadeiras(mesas, 'm', 'norte', -1)[0].norte).toBe(1);
    expect(mudaCadeiras(mesas, 'm', 'sul', 1)[0].sul).toBe(1);
    expect(mudaCadeiras([{ id: 'm', nome: 'M', norte: 12, sul: 2 }], 'm', 'norte', 1)[0].norte).toBe(12);
    expect(mudaCadeiras([{ id: 'm', nome: 'M', norte: 2, sul: 2 }], 'm', 'norte', -2)[0].norte).toBe(0);
    expect(assentosDe({ id: 'm', nome: 'M', norte: 2, sul: 1 }, 'sul')).toEqual([{ id: 'm-s1', nome: 'S1' }]);
  });

  it('não remove a última mesa', () => {
    expect(removeMesa(MESAS_PADRAO, 'mesa-2').map((m) => m.id)).toEqual(['mesa-1', 'mesa-3']);
    expect(removeMesa([MESAS_PADRAO[0]], 'mesa-1')).toHaveLength(1);
  });

  it('abre a sala nos dias e no horário programados, com o id do dia', () => {
    const segunda = (h: number, m: number) => new Date(2026, 11, 7, h, m);
    expect(emAndamento(daily, segunda(9, 0))).toBe(true);
    expect(emAndamento(daily, segunda(9, 30))).toBe(false);
    expect(emAndamento(daily, new Date(2026, 11, 8, 9, 10))).toBe(false);
    expect(emAndamento(daily, new Date(2026, 11, 12, 9, 10))).toBe(true);
    expect(salaDaReuniao(daily, segunda(9, 5))).toBe('reuniao-d-2026-12-07');
  });

  it('calcula a próxima ocorrência e descreve a reunião', () => {
    expect(proximaOcorrencia(daily, new Date(2026, 11, 7, 9, 10))).toEqual(new Date(2026, 11, 7, 9, 0));
    expect(proximaOcorrencia(daily, new Date(2026, 11, 7, 10, 0))).toEqual(new Date(2026, 11, 9, 9, 0));
    expect(proximaOcorrencia({ ...daily, dias: [], datas: ['2026-01-01'] }, new Date(2026, 11, 7))).toBeNull();
    expect(descreveReuniao(daily)).toBe('Seg, Qua · 12/12/2026 · 09:00 às 09:30');
  });
});

import { LIMITE_COPA_MIN, MARGEM_COPA_MIN, minutosDesde, situacaoCopa } from './copa';

jest.mock('../../firebase', () => ({ db: {} }));

describe('tempo de copa', () => {
  it('15 minutos no tempo, até 20 na margem e depois passou', () => {
    expect([LIMITE_COPA_MIN, MARGEM_COPA_MIN]).toEqual([15, 5]);
    expect(situacaoCopa(15)).toBe('no-tempo');
    expect(situacaoCopa(16)).toBe('na-margem');
    expect(situacaoCopa(20)).toBe('na-margem');
    expect(situacaoCopa(21)).toBe('passou');
    expect(minutosDesde(0, 21 * 60_000 + 59_000)).toBe(21);
  });
});
