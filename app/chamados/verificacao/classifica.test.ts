import { assuntoDe, agrupa, classificaLinha, gruposRepetidos, horasDoSla, type ItemFila } from './classifica';

const linha = (numero: number, extra: Partial<Parameters<typeof classificaLinha>[0]> = {}) =>
  classificaLinha({ numero, titulo: 'Assunto qualquer', cliente: 'Cliente A', operador: 'Pessoa Um', modalidade: 'SUPORTE TECNICO', status: '', destaque: '', dataAbertura: '2026-12-01T10:00:00', ...extra }, new Map(), Date.parse('2026-12-08T10:00:00'));

describe('verificação da fila de suporte', () => {
  it('separa triagem, pronto para corrigir, outras filas e mesa do analista', () => {
    expect(linha(1, { operador: '.PTU' })).toMatchObject({ local: 'triagem', triagem: 'Sem triagem' });
    expect(linha(2, { operador: '.ptu', status: 'Suporte' })).toMatchObject({ triagem: 'Em triagem ou triado' });
    expect(linha(3, { operador: '.PTU', modalidade: 'CORREÇÃO' })).toMatchObject({ triagem: 'Bug sem triagem' });
    expect(linha(4, { operador: '.PTU.CORRECAO' })).toMatchObject({ local: 'correcao' });
    expect(linha(5, { operador: '.PTU.Backlog' })).toMatchObject({ local: 'fila' });
    expect(linha(6)).toMatchObject({ local: 'mesa', triagem: '' });
    expect(linha(7, { operador: '' })).toMatchObject({ local: 'triagem' });
  });

  it('a faixa do SLA segue a tela de SLA, e sem relógio quem aguarda o cliente fica pausado', () => {
    const sla = new Map([['1', 0], ['2', 7.5], ['3', 23], ['4', 40]]);
    const faixa = (n: number, destaque = '') => classificaLinha({ numero: n, titulo: 't', cliente: '', operador: 'P', modalidade: '', status: '', destaque, dataAbertura: '' }, sla, 0).faixa;
    expect([faixa(1), faixa(2), faixa(3), faixa(4)]).toEqual(['vencido', 'ate8', 'ate24', 'mais24']);
    expect(faixa(9, 'AGUARDANDO_RETORNO_CLIENTE')).toBe('pausado');
    expect(faixa(2, 'AGUARDANDO_RETORNO_CLIENTE')).toBe('ate8');
    expect(faixa(9)).toBe('sem');
  });

  it('lê o tempo restante em horas e minutos, número ou vazio', () => {
    expect(horasDoSla('01:30')).toBe(1.5);
    expect(horasDoSla('100:00')).toBe(100);
    expect(horasDoSla('00:00')).toBe(0);
    expect(horasDoSla('-02:00')).toBe(-2);
    expect(horasDoSla(3)).toBe(3);
    expect(horasDoSla('')).toBeNull();
    expect(horasDoSla(undefined)).toBeNull();
  });

  it('guarda o destaque do Relatus e ignora valor desconhecido', () => {
    expect(linha(1, { destaque: 'SERVIDOR_PARADO' }).destaque).toBe('SERVIDOR_PARADO');
    expect(linha(1, { destaque: 'OUTRO' }).destaque).toBe('');
  });

  it('calcula há quantos dias está aberto', () => {
    expect(linha(1).dias).toBe(7);
    expect(linha(1, { dataAbertura: '' }).dias).toBeNull();
  });

  it.each([
    ['ERRO MONITORAMENTO TISS 10/2026', 'Monitoramento TISS'],
    ['Erro ao importar arquivo XML', 'Importação e processamento de XML'],
    ['PTU A500 - glosa de duplicidade', 'PTU A500'],
    ['Ajuste na geração do arquivo A500 com pacote', 'PTU A500'],
    ['Erro envio A400', 'PTU A400'],
    ['Guia não trafega no WSD', 'Intercâmbio online'],
    ['Token truncado no 00600', 'Intercâmbio online'],
    ['Glosas indo de forma automática', 'Glosa automática'],
    ['Itens duplicados na composição de pacotes', 'Pacotes'],
    ['Complementar - cadastro prestadores', 'Cadastro de prestador'],
    ['Chat de auditores com problemas', 'Chat de auditoria'],
    ['Preenchimento do campo regime de atendimento', 'Regime de atendimento'],
    ['Erro ao fechar lote', 'Fechamento e análise de lote'],
    ['Telefone no site', ''],
  ])('"%s" é o assunto "%s"', (titulo, assunto) => {
    expect(assuntoDe(titulo)).toBe(assunto);
  });

  it('assunto repetido só conta quando está com mais de um operador', () => {
    const itens = [
      linha(1, { titulo: 'Erro A400', operador: 'Pessoa Um' }),
      linha(2, { titulo: 'Envio A400', operador: 'Pessoa Dois' }),
      linha(3, { titulo: 'Glosa automática', operador: 'Pessoa Um' }),
      linha(4, { titulo: 'Glosas automáticas', operador: 'Pessoa Um' }),
    ];
    expect(gruposRepetidos(itens).map((g) => [g.nome, g.itens.length, g.operadores])).toEqual([['PTU A400', 2, ['Pessoa Dois', 'Pessoa Um']]]);
  });

  it('agrupa por analista, cliente ou SLA, com os mais urgentes primeiro', () => {
    const itens: ItemFila[] = [
      { ...linha(1, { operador: 'Pessoa Um' }), faixa: 'mais24', horas: 50 },
      { ...linha(2, { operador: 'Pessoa Um' }), faixa: 'vencido', horas: 0 },
      { ...linha(3, { operador: 'Pessoa Dois', cliente: 'Cliente B' }), faixa: 'sem', horas: null },
    ];
    expect(agrupa(itens, 'operador').map((g) => [g.nome, g.itens.map((i) => i.numero)])).toEqual([['Pessoa Um', ['2', '1']], ['Pessoa Dois', ['3']]]);
    expect(agrupa(itens, 'cliente').map((g) => g.nome)).toEqual(['Cliente A', 'Cliente B']);
    expect(agrupa(itens, 'faixa').map((g) => g.nome)).toEqual(['SLA vencido', 'Mais de 24 h', 'Fora da tela SLA']);
  });
});
