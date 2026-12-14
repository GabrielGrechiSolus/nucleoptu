import { filtraProcedimentos, leImportacao, type Procedimento } from './base';

const item = { id: 'pdf-conduta', categoria: 'Conduta', titulo: 'Entrega do celular', texto: 'Segunda às 8h.', link: '' };
const atualizacao = { id: 'imp-1', cliente: 'Cliente A', tipo: 'banco', inicio: '2026-12-15T00:30', fim: '2026-12-15T02:30', responsavel: 'Ana' };

describe('importação do plantão', () => {
  it('completa os campos e devolve atualizações e procedimentos', () => {
    const r = leImportacao(JSON.stringify({ atualizacoes: [atualizacao], procedimentos: [item] }));
    expect(r.atualizacoes).toEqual([{ ...atualizacao, revisaoOrigem: '', revisaoDestino: '', chamado: '', status: 'agendada', observacao: '' }]);
    expect(r.procedimentos).toEqual([item]);
  });

  it('recusa arquivo inválido, id com barra, janela errada e link que não é https', () => {
    expect(() => leImportacao('oi')).toThrow('O arquivo não é um JSON válido.');
    expect(() => leImportacao(JSON.stringify({ procedimentos: [{ ...item, id: 'a/b' }] }))).toThrow('Procedimento sem id ou título válido.');
    expect(() => leImportacao(JSON.stringify({ atualizacoes: [{ ...atualizacao, fim: atualizacao.inicio }] }))).toThrow('Cliente A: O fim da janela precisa ser depois do início.');
    expect(leImportacao(JSON.stringify({ procedimentos: [{ ...item, link: 'javascript:alert(1)' }] })).procedimentos[0].link).toBe('');
  });

  it('busca no título, na categoria e no texto sem ligar para acento', () => {
    const lista: Procedimento[] = [item, { ...item, id: '2', categoria: 'Intercâmbio', titulo: 'Certificado', texto: 'Trocar o pfx' }];
    expect(filtraProcedimentos(lista, 'intercambio').map((p) => p.id)).toEqual(['2']);
    expect(filtraProcedimentos(lista, 'celular').map((p) => p.id)).toEqual(['pdf-conduta']);
    expect(filtraProcedimentos(lista, '')).toHaveLength(2);
  });
});
