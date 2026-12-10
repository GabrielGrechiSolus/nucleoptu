import { planosDeAcao, textoSemPrefixo, ultimoComentario, type ComentarioBm, type EntradaPlano } from './planoAcao';

const CLIENTE = 'NÃO RESPONDA! Complemento do cliente via site. ';
const c = (texto: string, em: string, autor = 'Analista'): ComentarioBm => ({ autor, em, texto });
const item: EntradaPlano['item'] = { status: 'Análise técnica', faixa: 'pausado', aguardandoCliente: true, dias: 20 };
const planos = (e: Partial<EntradaPlano>) => planosDeAcao({ item, temPr: false, ...e }).map((p) => p.codigo);

describe('plano de ação pelos casos estudados no BM', () => {
  it('review pediu ajuste e o cliente pergunta a revision', () => {
    const bm = { coluna: 'Review Negócio', secao: 'Em andamento', bloqueado: true, motivoBloqueio: 'Solicitado Ajuste no Review', comentarios: [c('@Analista precisa colocar o link do evidência de teste no card.', '2026-11-24T13:00'), c('mas ainda preciso terminar a evidencia', '2026-11-24T17:00'), c(`${CLIENTE}Poderiam informar em qual revision estará disponível a correção? @analista`, '2026-12-07T13:00')] };
    expect(planos({ bm, temPr: true })).toEqual(['responder-cliente', 'ajustar-review', 'completar-evidencia']);
  });

  it('pronto para merge com evidência recusada', () => {
    expect(planos({ temPr: true, bm: { coluna: 'Pronto para Merge', secao: 'Em andamento', bloqueado: false, comentarios: [c(`${CLIENTE}Evidência Testes Recusada`, '2026-11-11')] } })).toEqual(['ajustar-review', 'fazer-merge']);
  });

  it('pronto para teste com PR citado no comentário', () => {
    expect(planos({ bm: { coluna: 'Pronto para teste', secao: 'Em andamento', bloqueado: false, comentarios: [c('PR: https://github.com/org/repo/pull/521', '2026-12-07'), c('@Revisor analisar', '2026-12-09')] } })).toEqual(['testar']);
  });

  it('cliente liberou acesso para aplicar o script', () => {
    expect(planos({ bm: { coluna: 'Backlog do Desenvolvimento', secao: 'Solicitado', bloqueado: false, comentarios: [c(`${CLIENTE}Liberei acesso ao servidor para aplicar os scripts, você poderia aplicar?`, '2026-11-30')] } })).toEqual(['aplicar-no-cliente', 'responder-cliente']);
  });

  it('cliente aguardando terceiro', () => {
    expect(planos({ bm: { coluna: 'Backlog do Desenvolvimento', secao: 'Solicitado', bloqueado: false, comentarios: [c(`${CLIENTE}Ok, estou no aguardo da atualização pela ANS`, '2026-12-08')] } })).toEqual(['cobrar-retorno']);
  });

  it('cliente confirmou que resolveu', () => {
    expect(planos({ bm: { coluna: 'Backlog do Desenvolvimento', secao: 'Solicitado', bloqueado: false, comentarios: [c(`${CLIENTE}Era exatamente isso. Problema resolvido!`, '2026-12-08')] } })).toEqual(['encerrar']);
  });

  it('correção feita sem PR e com chamado de mesma causa', () => {
    expect(planos({ bm: { coluna: 'Backlog do Desenvolvimento', secao: 'Solicitado', bloqueado: false, comentarios: [c('Análise técnica. Mesma causa: outro chamado. Correção testada; PRs ainda não abertos.', '2026-12-04')] } })).toEqual(['abrir-pr', 'consolidar']);
  });

  it('backlog sem análise, com SLA vencido', () => {
    expect(planosDeAcao({ item: { ...item, faixa: 'vencido', aguardandoCliente: false }, temPr: false, bm: { coluna: 'Backlog do Desenvolvimento', secao: 'Solicitado', bloqueado: false, comentarios: [] } }).map((p) => p.codigo)).toEqual(['priorizar-sla', 'iniciar-analise']);
  });

  it('sem cartão no BM e pausado com o cliente', () => {
    expect(planos({ bm: null })).toEqual(['cobrar-retorno']);
  });

  it('mostra o último comentário sem o prefixo do site', () => {
    const u = ultimoComentario([c('b', '2026-12-02'), c(`${CLIENTE}Bom dia, no aguardo. @gabriel prado`, '2026-12-03'), c('a', '2026-12-01')])!;
    expect(textoSemPrefixo(u)).toBe('Bom dia, no aguardo.');
  });
});
