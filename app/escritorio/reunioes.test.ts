import { dataBrDoDia, diaDaSala, entradaDoHistorico } from './reunioes';

describe('historico de reunioes', () => {
  it('descobre o dia pela sala programada ou usa hoje', () => {
    expect(diaDaSala('reuniao-17-2026-12-07', new Date(2026, 11, 11))).toBe('2026-12-07');
    expect(diaDaSala('abc123', new Date(2026, 11, 11))).toBe('2026-12-11');
    expect(dataBrDoDia('2026-12-07')).toBe('07/12/2026');
  });

  it('monta a entrada a partir da reuniao iniciada, com tudo no mesmo registro', () => {
    const e = entradaDoHistorico('reuniao-17-2026-12-11', { nome: 'Treinamento', status: 'encerrada', anfitriaoNome: 'Ana', link: 'https://teams.exemplo.com/x', gravacoes: 'http://ruim', ata: ' Decidido A ', membros: ['u1', 3, 'u2'], criadaEm: { toMillis: () => 5 } });
    expect(e).toMatchObject({ nome: 'Treinamento', dia: '2026-12-11', status: 'encerrada', link: 'https://teams.exemplo.com/x', gravacoes: '', ata: 'Decidido A', membros: ['u1', 'u2'] });
  });

  it('esconde as excluidas e da nome a sala avulsa', () => {
    expect(entradaDoHistorico('a', { status: 'excluida' })).toBeNull();
    expect(entradaDoHistorico('a', { anfitriaoNome: 'Bruno', status: 'aberta' })?.nome).toBe('Reunião de Bruno');
  });
});
