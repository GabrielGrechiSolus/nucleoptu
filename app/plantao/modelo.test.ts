import { agoraEProximo, conflitosDaAgenda, plantoesDoCronograma, semanasPorPessoa, validaAtualizacao, type Atualizacao, type Plantao } from './modelo';

const colaboradores = [{ id: 1, nome: 'Ana', perfilNome: 'Suporte' }, { id: 2, nome: 'Bruno', perfilNome: 'Suporte' }];
const plantao = (nome: string, inicio: string, fim: string): Plantao => ({ nome, equipe: '', inicio, fim, descricao: 'Plantão' });
const base: Atualizacao = { id: '1', cliente: 'Cliente A', tipo: 'docker', revisaoOrigem: '40126', revisaoDestino: '40127', inicio: '2026-12-14T18:00', fim: '2026-12-14T20:00', responsavel: 'Ana', chamado: '', status: 'agendada', observacao: '' };

describe('escala de plantão', () => {
  it('pega do cronograma só os compromissos de plantão, com o nome do colaborador, em ordem', () => {
    const eventos = [
      { colaboradorId: 2, descricao: 'PLANTAO semana', dataInicio: '2026-12-21T00:00:00', dataFim: '2026-12-27' },
      { colaboradorId: 1, descricao: 'Sobre o fim de semana', observacao: 'plantão', dataInicio: '2026-12-14', dataFim: '2026-12-20' },
      { colaboradorId: 1, descricao: 'Férias', dataInicio: '2026-01-05' },
      { tipo: 'FERIADO', descricao: 'Plantão nacional', dataInicio: '2026-12-25' },
      { colaboradorId: 99, descricao: 'Plantão', dataInicio: '2026-12-14' },
    ];
    expect(plantoesDoCronograma(eventos, colaboradores)).toEqual([
      { nome: 'Ana', equipe: 'Suporte', inicio: '2026-12-14', fim: '2026-12-20', descricao: 'Sobre o fim de semana' },
      { nome: 'Bruno', equipe: 'Suporte', inicio: '2026-12-21', fim: '2026-12-27', descricao: 'PLANTAO semana' },
    ]);
  });

  it('diz quem está de plantão hoje e quem é o próximo', () => {
    const lista = [plantao('Ana', '2026-12-14', '2026-12-20'), plantao('Bruno', '2026-12-21', '2026-12-27'), plantao('Caio', '2026-12-28', '2027-01-03')];
    const { agora, proximos } = agoraEProximo(lista, '2026-12-14');
    expect(agora.map((p) => p.nome)).toEqual(['Ana']);
    expect(proximos.map((p) => p.nome)).toEqual(['Bruno']);
  });

  it('conta as semanas de cada pessoa sem repetir dias sobrepostos', () => {
    const lista = [plantao('Ana', '2026-01-05', '2026-01-11'), plantao('Ana', '2026-01-09', '2026-01-11'), plantao('Ana', '2026-03-02', '2026-03-15'), plantao('Bruno', '2026-02-02', '2026-02-02')];
    expect(semanasPorPessoa(lista)).toEqual([{ nome: 'Ana', semanas: 3 }, { nome: 'Bruno', semanas: 1 }]);
  });
});

describe('agenda de atualizações', () => {
  it('exige cliente, responsável e janela válida', () => {
    expect(validaAtualizacao({ ...base, cliente: ' ' })).toBe('Informe o cliente.');
    expect(validaAtualizacao({ ...base, responsavel: '' })).toBe('Informe o responsável.');
    expect(validaAtualizacao({ ...base, fim: base.inicio })).toBe('O fim da janela precisa ser depois do início.');
    expect(validaAtualizacao(base)).toBe('');
  });

  it('avisa janelas sobrepostas e responsável fora do plantão', () => {
    const escala = [plantao('Ana', '2026-12-14', '2026-12-20')];
    const outra = { ...base, id: '2', cliente: 'Cliente B', responsavel: 'Bruno', inicio: '2026-12-14T19:00', fim: '2026-12-14T21:00' };
    const avisos = conflitosDaAgenda([base, outra], escala);
    expect(avisos.get('1')).toEqual(['Janela no mesmo horário de Cliente B.']);
    expect(avisos.get('2')).toEqual(['Janela no mesmo horário de Cliente A.', 'Bruno não está de plantão nesse dia.']);
  });

  it('não avisa sobre atualizações encerradas nem sem escala carregada', () => {
    const feita = { ...base, id: '2', status: 'concluida' as const };
    expect(conflitosDaAgenda([base, feita], []).size).toBe(0);
  });
});
