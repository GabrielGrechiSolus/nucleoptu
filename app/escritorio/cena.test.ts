import { ajustaZoom, inclinacaoDoPonteiro, LIMITE_INCLINACAO } from './cena';

const r = { left: 100, top: 100, width: 400, height: 200 };

describe('cena do escritorio', () => {
  it('centro nao inclui', () => expect(inclinacaoDoPonteiro(300, 200, r)).toEqual({ x: 0, y: 0 }));
  it('canto superior esquerdo inclina ao maximo', () => expect(inclinacaoDoPonteiro(100, 100, r)).toEqual({ x: LIMITE_INCLINACAO, y: -LIMITE_INCLINACAO }));
  it('fora da area fica no limite', () => expect(inclinacaoDoPonteiro(9999, 9999, r)).toEqual({ x: -LIMITE_INCLINACAO, y: LIMITE_INCLINACAO }));
  it('area vazia nao inclina', () => expect(inclinacaoDoPonteiro(1, 1, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 }));
  it('zoom respeita limites', () => {
    expect(ajustaZoom(1, 0.1)).toBe(1.1);
    expect(ajustaZoom(1.4, 0.1)).toBe(1.4);
    expect(ajustaZoom(0.8, -0.1)).toBe(0.8);
  });
});
