import { mesmaPessoa, nivelDe } from './acesso';

describe('acesso aos relatorios', () => {
  it('administrador ve tudo', () => expect(nivelDe({}, true)).toBe('todos'));
  it('sem atributo nao ve nada', () => expect(nivelDe({}, false)).toBe('nenhum'));
  it('usa o nivel definido pelo administrador', () => {
    expect(nivelDe({ relatorios: 'proprio' }, false)).toBe('proprio');
    expect(nivelDe({ relatorios: 'todos' }, false)).toBe('todos');
    expect(nivelDe({ relatorios: 'qualquer' }, false)).toBe('nenhum');
  });
});

describe('mesma pessoa', () => {
  it('compara sem acento, caixa e nomes do meio', () => {
    expect(mesmaPessoa('GABRIEL GRECHI', 'Gabriel Grechi')).toBe(true);
    expect(mesmaPessoa('Gabriel de Souza Grechi', 'Gabriel Grechi')).toBe(true);
    expect(mesmaPessoa('José Álvares', 'Jose Alvares')).toBe(true);
  });
  it('recusa outra pessoa', () => {
    expect(mesmaPessoa('Gabriel Silva', 'Gabriel Grechi')).toBe(false);
    expect(mesmaPessoa('', 'Gabriel Grechi')).toBe(false);
  });
  it('sem nome usa o e-mail', () => expect(mesmaPessoa('Ana Lima', '', 'ana.lima@solus.inf.br')).toBe(true));
});
