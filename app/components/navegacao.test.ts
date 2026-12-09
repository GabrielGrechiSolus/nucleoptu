import { contemRota, filtraMenu, itensDoMenu, montaMenu, rotaAtiva, somaContadores } from './navegacao';

describe('menu lateral por assunto', () => {
  const menu = montaMenu({ admin: false, processos: false });

  it('agrupa por assunto e não tem mais o Atlas', () => {
    const rotulos = menu.map((n) => n.label);
    expect(rotulos).toEqual(['Início', 'Mural', 'Chat da equipe', 'Escritório virtual', 'Chamados', 'Apoio ao atendimento', 'Conta e administração']);
    expect(itensDoMenu(menu).some((i) => i.href.includes('atlas'))).toBe(false);
  });

  it('mostra Processos do BM e Gestão de usuários só para quem tem acesso', () => {
    const hrefs = (o: Parameters<typeof montaMenu>[0]) => itensDoMenu(montaMenu(o)).map((i) => i.href);
    expect(hrefs({ admin: false, processos: false })).not.toContain('/processos');
    expect(hrefs({ admin: false, processos: false })).not.toContain('/admin/usuarios');
    expect(hrefs({ admin: true, processos: true })).toEqual(expect.arrayContaining(['/processos', '/admin/usuarios']));
  });

  it('mostra os relatórios conforme o nível definido pelo administrador', () => {
    const hrefs = (relatorios: 'nenhum' | 'proprio' | 'todos') => itensDoMenu(montaMenu({ admin: false, processos: false, relatorios })).map((i) => i.href).filter((h) => h.startsWith('/relatorios'));
    expect(hrefs('nenhum')).toEqual([]);
    expect(hrefs('proprio')).toEqual(['/relatorios/pessoas']);
    expect(hrefs('todos')).toEqual(['/relatorios/geral', '/relatorios/sla', '/relatorios/pessoas', '/relatorios/assuntos', '/relatorios/metas']);
  });

  it('não repete rotas e identifica a rota ativa, inclusive em subrotas', () => {
    const hrefs = itensDoMenu(montaMenu({ admin: true, processos: true })).map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(rotaAtiva('/chamados', '/chamados')).toBe(true);
    expect(rotaAtiva('/notice-board/abc', '/notice-board')).toBe(true);
    expect(rotaAtiva('/chamados-bm', '/chamados')).toBe(false);
    const chamados = menu.find((n) => n.label === 'Chamados')!;
    expect(contemRota(chamados, '/fila')).toBe(true);
    expect(contemRota(chamados, '/links')).toBe(false);
  });

  it('filtra pela busca sem considerar acento e mantém o grupo dos itens encontrados', () => {
    const r = filtraMenu(montaMenu({ admin: true, processos: true }), 'FILA');
    expect(r).toHaveLength(1);
    expect(itensDoMenu(r).map((i) => i.href)).toEqual(['/fila']);
    expect(itensDoMenu(filtraMenu(menu, 'conexoes')).map((i) => i.href)).toEqual(['/client-connections']);
    expect(itensDoMenu(montaMenu({ admin: true, processos: true })).map((i) => i.href)).not.toContain('/chamados-bm');
    expect(filtraMenu(menu, 'zzz')).toEqual([]);
    expect(filtraMenu(menu, '  ')).toBe(menu);
  });

  it('soma os contadores do grupo', () => {
    const chamados = menu.find((n) => n.label === 'Chamados')!;
    expect(somaContadores(chamados, (href) => (href === '/fila' ? 3 : 0))).toBe(3);
  });
});
