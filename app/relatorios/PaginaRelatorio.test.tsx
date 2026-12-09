import React from 'react';
import { render, screen } from '@testing-library/react';
import PaginaRelatorio from './PaginaRelatorio';
import { lerAnalise, lerFila } from './dados';
import { useAdmin } from '../admin/useAdmin';

jest.mock('../admin/useAdmin', () => ({ useAdmin: jest.fn() }));
jest.mock('../AuthContext', () => ({ useAuth: () => ({ user: { email: 'a@solus.inf.br' } }) }));
jest.mock('./dados', () => ({ lerHistorico: jest.fn(), lerMetas: jest.fn(async () => ({ fechadosPorPessoa: 0, fechadosEquipe: 0, slaMinimo: 0, porPessoa: {} })), gravaMetas: jest.fn(), analiseSalva: jest.fn(() => undefined), filaSalva: jest.fn(() => undefined), lerAnalise: jest.fn(), lerFila: jest.fn() }));

const linha = (numero: number, operador: string, titulo = 'Ajuste', cliente = 'Cliente A') => ({ numero, titulo, cliente, operador, modalidade: 'SUPORTE', status: '', destaque: '', dataAbertura: '2026-12-01' });
const analise = (extra = {}) => ({
  perfil: 'Núcleo PTU', inicio: '2026-12-01', fim: '2026-12-08', lidoEm: '2026-12-08T10:00:00Z', avisos: [],
  abertos: [linha(1, 'Ana'), linha(2, '.PTU')], doPeriodo: [linha(1, 'Ana'), linha(3, 'Bruno'), linha(4, 'Bruno')],
  fechadosPorAnalista: [{ nome: 'Bruno', quantidade: 5 }], fechadosNoPeriodo: 5, anterior: { abertos: 2, fechados: 3 }, ...extra,
});
const item = (faixa: string, operador = 'Ana') => ({ numero: '9', titulo: '', cliente: 'Cliente A', operador, modalidade: '', status: '', local: 'mesa', triagem: '', faixa, horas: -2, dias: 40, aguardandoCliente: false, destaque: '', assunto: '' });

const nivel = (relatorios: string) => (useAdmin as jest.Mock).mockReturnValue({ admin: relatorios === 'todos', relatorios, configurado: true, carregado: true });

describe('paginas de relatorios', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (lerAnalise as jest.Mock).mockResolvedValue(analise());
    (lerFila as jest.Mock).mockResolvedValue({ itens: [item('vencido'), item('mais24')], lidoEm: '' });
  });

  it('sem acesso nao consulta o Relatus', async () => {
    nivel('nenhum');
    render(<PaginaRelatorio visao="geral" />);
    expect(await screen.findByText('Sem acesso')).toBeTruthy();
    expect(lerAnalise).not.toHaveBeenCalled();
  });

  it('acesso so ao proprio desempenho nao abre a visao geral', async () => {
    nivel('proprio');
    render(<PaginaRelatorio visao="geral" />);
    expect(await screen.findByText('Sem acesso')).toBeTruthy();
  });

  it('visao geral mostra indicadores e leituras', async () => {
    nivel('todos');
    render(<PaginaRelatorio visao="geral" />);
    expect(await screen.findByText('O que os números dizem')).toBeTruthy();
    expect(screen.getByText(/Saíram 5 chamados e entraram 3: a fila diminuiu em 2/)).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
  });

  it('SLA lista os vencidos', async () => {
    nivel('todos');
    render(<PaginaRelatorio visao="sla" />);
    expect(await screen.findByText('Chamados vencidos (os 15 mais atrasados)')).toBeTruthy();
    expect(screen.getByText('Cliente A')).toBeTruthy();
  });

  it('pessoas mostra o detalhe e o aviso de acesso restrito', async () => {
    nivel('proprio');
    (lerAnalise as jest.Mock).mockResolvedValue(analise({ restrito: true, abertos: [linha(1, 'Ana')], doPeriodo: [linha(1, 'Ana')], fechadosPorAnalista: [] }));
    render(<PaginaRelatorio visao="pessoas" />);
    expect(await screen.findByText(/Você vê só o seu desempenho/)).toBeTruthy();
    expect(screen.getByText('Detalhe por pessoa')).toBeTruthy();
  });

  it('assuntos repetidos indica a gravidade', async () => {
    nivel('todos');
    const a500 = (n: number, op: string) => linha(n, op, 'A500 sem executante');
    (lerAnalise as jest.Mock).mockResolvedValue(analise({ abertos: [], doPeriodo: [a500(1, 'Ana'), a500(2, 'Ana'), a500(3, 'Ana'), a500(4, 'Ana'), a500(5, 'Ana'), a500(6, 'Ana')] }));
    render(<PaginaRelatorio visao="assuntos" />);
    expect(await screen.findByText('investigar a causa')).toBeTruthy();
  });
});
