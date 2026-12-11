jest.mock('../../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({ arrayUnion: jest.fn(), collection: jest.fn(), doc: jest.fn(), getDocs: jest.fn(), limit: jest.fn(), orderBy: jest.fn(), query: jest.fn(), serverTimestamp: jest.fn(), setDoc: jest.fn(), updateDoc: jest.fn() }));

import { dataBrDoDia, diaDaSala, leRegistro, urlSegura } from './reunioes';

describe('registros de reuniao', () => {
  it('so aceita links https validos', () => {
    expect(urlSegura(' https://meet.exemplo.com/abc ')).toBe('https://meet.exemplo.com/abc');
    expect(urlSegura('http://x.com')).toBe('');
    expect(urlSegura('javascript:alert(1)')).toBe('');
    expect(urlSegura('texto')).toBe('');
    expect(urlSegura(42)).toBe('');
  });

  it('descobre o dia pela sala programada ou usa hoje', () => {
    expect(diaDaSala('reuniao-17-2026-12-07', new Date(2026, 11, 11))).toBe('2026-12-07');
    expect(diaDaSala('abc123', new Date(2026, 11, 11))).toBe('2026-12-11');
    expect(dataBrDoDia('2026-12-07')).toBe('07/12/2026');
  });

  it('le o registro descartando links e participantes invalidos', () => {
    const r = leRegistro('x', { nome: 'Daily', dia: '2026-12-07', link: 'http://ruim', gravacao: 'https://drive.exemplo.com/1', ata: 'Decidido A', participantes: [{ uid: 'u1', nome: 'Ana' }, null, { nome: 'sem uid' }] });
    expect(r).toMatchObject({ id: 'x', nome: 'Daily', link: '', gravacao: 'https://drive.exemplo.com/1', ata: 'Decidido A' });
    expect(r.participantes).toEqual([{ uid: 'u1', nome: 'Ana' }]);
  });
});
