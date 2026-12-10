import { ordenaMinhaFila, pesoPrioridade } from './minhaFila';
import type { ItemFila } from '../chamados/verificacao/classifica';

const item = (numero: string, faixa: ItemFila['faixa'], horas: number | null, dias: number, prioridade = ''): ItemFila =>
  ({ numero, titulo: '', cliente: '', operador: 'Ana', modalidade: '', status: '', local: 'mesa', triagem: '', faixa, horas, dias, aguardandoCliente: false, destaque: '', assunto: '', prioridade });

describe('minha fila na tela inicial', () => {
  const itens = [item('1', 'mais24', 40, 2, 'Baixa'), item('2', 'vencido', -3, 10, 'Média'), item('3', 'ate8', 5, 30, 'Crítica'), item('4', 'sem', null, 50)];

  it('ordena por tempo de SLA, prioridade ou dias aberto', () => {
    expect(ordenaMinhaFila(itens, 'tempo').map((i) => i.numero)).toEqual(['2', '3', '1', '4']);
    expect(ordenaMinhaFila(itens, 'prioridade').map((i) => i.numero)).toEqual(['3', '2', '1', '4']);
    expect(ordenaMinhaFila(itens, 'dias').map((i) => i.numero)).toEqual(['4', '3', '2', '1']);
  });

  it('reconhece a prioridade escrita no Relatus', () => {
    expect(['Urgente', 'ALTA', 'Média', 'baixa', ''].map(pesoPrioridade)).toEqual([0, 1, 2, 3, 4]);
  });
});
