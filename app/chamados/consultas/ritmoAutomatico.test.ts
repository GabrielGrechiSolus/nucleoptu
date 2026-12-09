import { estaNaHora, fontesDisponiveis, travaAtiva } from './ritmoAutomatico';

const HORA = 60 * 60_000;

describe('ritmo da atualizacao automatica', () => {
  it('roda na primeira vez e depois de uma hora do ultimo sucesso', () => {
    expect(estaNaHora(null, 1_800_000_000_000)).toBe(true);
    expect(estaNaHora({ sucessoEm: 1_000_000, tentativaEm: 1_000_000 }, 1_000_000 + HORA - 1)).toBe(false);
    expect(estaNaHora({ sucessoEm: 1_000_000, tentativaEm: 1_000_000 }, 1_000_000 + HORA)).toBe(true);
  });

  it('depois de uma falha espera 5 minutos para tentar de novo', () => {
    const marca = { sucessoEm: 0, tentativaEm: 10 * HORA };
    expect(estaNaHora(marca, 10 * HORA + 4 * 60_000)).toBe(false);
    expect(estaNaHora(marca, 10 * HORA + 5 * 60_000)).toBe(true);
  });

  it('trava vale por 20 minutos', () => {
    expect(travaAtiva(0, 5_000_000)).toBe(false);
    expect(travaAtiva(5_000_000, 5_000_000 + 19 * 60_000)).toBe(true);
    expect(travaAtiva(5_000_000, 5_000_000 + 20 * 60_000)).toBe(false);
  });

  it('so consulta o que a pessoa pode usar, na ordem', () => {
    expect(fontesDisponiveis({ chaveBm: true, podeRelatus: true, gitUser: 'g', semGit: false })).toEqual(['bm', 'relatus', 'pr', 'revision']);
    expect(fontesDisponiveis({ chaveBm: false, podeRelatus: true, gitUser: 'g', semGit: true })).toEqual(['relatus']);
    expect(fontesDisponiveis({ chaveBm: false, podeRelatus: false, gitUser: '', semGit: false })).toEqual([]);
  });
});
