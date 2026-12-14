import { leDocumentos, montaRelatorio, novoChamado, novoPr, periodoPadrao, validaAtendimento, type Atendimento } from './relatorio';
import type { Atualizacao, Plantao } from './modelo';

const base: Atendimento = { id: '1', uid: 'u1', analista: 'Ana Silva', tipo: 'update', data: '2026-12-15', cliente: 'Cliente A', motivo: 'Atualização de sistema', solucao: 'Via módulo', revisaoOrigem: '40126', revisaoDestino: '40127', agendada: true, chamados: ['123456'], prs: ['banco#10'], documentos: [{ descricao: 'Evidência', url: 'https://exemplo.com/a' }], pendencia: '', atualizacaoId: '' };

describe('atendimentos do plantão', () => {
  it('exige data, cliente, motivo e solução', () => {
    expect(validaAtendimento({ ...base, data: '' })).toBe('Informe a data.');
    expect(validaAtendimento({ ...base, cliente: ' ' })).toBe('Informe o cliente.');
    expect(validaAtendimento({ ...base, motivo: '' })).toBe('Informe o motivo do acionamento.');
    expect(validaAtendimento({ ...base, solucao: '' })).toBe('Informe a solução aplicada.');
    expect(validaAtendimento(base)).toBe('');
  });

  it('entende chamado, PR e documento digitados', () => {
    expect(novoChamado('569.439')).toBe('569439');
    expect(novoChamado('abc')).toBeNull();
    expect(novoPr('banco#4061')).toBe('banco#4061');
    expect(novoPr('https://github.com/solussaude/hss/pull/12')).toBe('hss#12');
    expect(novoPr('4061')).toBeNull();
    expect(leDocumentos('Evidência https://exemplo.com/a\nhttps://exemplo.com/b\njavascript:x')).toEqual([
      { descricao: 'Evidência', url: 'https://exemplo.com/a' },
      { descricao: 'https://exemplo.com/b', url: 'https://exemplo.com/b' },
    ]);
  });

  it('usa o período do plantão do analista, ou a semana que começou na segunda', () => {
    const escala: Plantao[] = [{ nome: 'Ana Silva', equipe: '', inicio: '2026-12-07', fim: '2026-12-13', descricao: '' }];
    expect(periodoPadrao(escala, 'ana silva', '2026-12-14')).toEqual({ inicio: '2026-12-07', fim: '2026-12-14' });
    expect(periodoPadrao([], 'Ana Silva', '2026-12-16')).toEqual({ inicio: '2026-12-14', fim: '2026-12-21' });
  });

  it('monta o relatório no modelo, só com o período e o analista, e avisa agendamento sem registro', () => {
    const agenda: Atualizacao[] = [
      { id: 'x', cliente: 'Cliente B', tipo: 'banco', revisaoOrigem: '', revisaoDestino: '', inicio: '2026-12-16T00:30', fim: '2026-12-16T02:00', responsavel: 'Ana', chamado: '', status: 'concluida', observacao: '' },
    ];
    const lista: Atendimento[] = [
      { ...base, id: '2', tipo: 'acionamento', data: '2026-12-16', cliente: 'Cliente <C>', revisaoDestino: '', agendada: false, chamados: [], prs: [], documentos: [] },
      base,
      { ...base, id: '3', uid: 'u2', cliente: 'De outra pessoa' },
      { ...base, id: '4', data: '2026-11-01', cliente: 'Antigo' },
    ];
    const r = montaRelatorio({ lista, agenda, uid: 'u1', analista: 'Ana Silva', outras: 'Sem acesso ao mstsc', inicio: '2026-12-14', fim: '2026-12-21' });
    expect(r.assunto).toBe('Plantão - 14/12/2026 a 21/12/2026');
    expect(r.texto).toContain('Nome do analista: Ana Silva');
    expect(r.texto).toContain('Data: 15/12/2026  Cliente: Cliente A');
    expect(r.texto).toContain('- Versão/Revisão Origem e Destino: 40126 -> 40127');
    expect(r.texto).toContain('- Atualização agendada? Sim');
    expect(r.texto).toContain('- Chamados: 123456');
    expect(r.texto).toContain('- PRs: https://github.com/solussaude/banco/pull/10');
    expect(r.texto).toContain('- Versão/Revisão do cliente: 40126');
    expect(r.texto.indexOf('Cliente A')).toBeLessThan(r.texto.indexOf('Cliente <C>'));
    expect(r.texto).not.toMatch(/De outra pessoa|Antigo/);
    expect(r.html).toContain('Cliente &lt;C&gt;');
    expect(r.semRegistro).toEqual(['Cliente B em 16/12/2026']);
  });
});
