import { filtraOpcoes, linhasDeMencoes, textoDoLaudo, uidsMencionados, validaObservacao } from './modelo';

const mencoes = { pessoas: [{ uid: 'u1', nome: 'Ana Lima', email: 'ana@solus.inf.br' }, { uid: 'u1', nome: 'Ana Lima', email: 'ana@solus.inf.br' }], prs: ['banco#10', 'app#7'], chamados: ['568.942'] };

describe('observacoes do chamado', () => {
  it('monta o texto do laudo com autor, data e mencoes', () => {
    const t = textoDoLaudo({ texto: ' Aplicar no cliente antes da revision. ', autorNome: 'Gabriel', criadoEm: '2026-12-09T13:00:00Z', mencoes });
    const linhas = t.split('\n');
    expect(linhas[0]).toMatch(/^Observação de Gabriel em /);
    expect(linhas[1]).toBe('Aplicar no cliente antes da revision.');
    expect(linhas).toContain('PRs: banco#10, app#7');
    expect(linhas).toContain('Chamados relacionados: 568.942');
    expect(linhas.some((l) => l.startsWith('Pessoas mencionadas: @Ana Lima'))).toBe(true);
  });

  it('sem mencoes nao cria linhas extras', () => expect(linhasDeMencoes({ pessoas: [], prs: [], chamados: [] })).toEqual([]));

  it('valida o texto', () => {
    expect(validaObservacao('  ')).toMatch(/Escreva/);
    expect(validaObservacao('x'.repeat(2001))).toMatch(/2000/);
    expect(validaObservacao('ok')).toBe('');
  });

  it('filtra opcoes sem acento e limita a lista', () => {
    const lista = ['José Álvares', 'Joana', 'Maria'];
    expect(filtraOpcoes(lista, 'jose', (x) => x)).toEqual(['José Álvares']);
    expect(filtraOpcoes(['a', 'b', 'c'], '', (x) => x, 2)).toEqual(['a', 'b']);
  });

  it('lista cada pessoa mencionada uma vez', () => expect(uidsMencionados(mencoes)).toEqual(['u1']));
});
