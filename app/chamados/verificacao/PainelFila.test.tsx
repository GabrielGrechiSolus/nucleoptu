import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { limpaDadosSalvos } from '../dadosSalvos';
import { montaChamado } from '../parse';
import { gravaSessaoRelatus, lerSessaoRelatus } from '../relatusSessao';
import { classificaLinha } from './classifica';
import PainelFila from './PainelFila';

jest.mock('../atualizaGit', () => ({ tokenDoLogin: jest.fn(async () => 'token-de-teste') }));

const item = (numero: number, titulo: string, operador: string, cliente = 'Cliente A', horas?: number) =>
  classificaLinha({ numero, titulo, cliente, operador, modalidade: 'SUPORTE TECNICO', status: '', destaque: '', dataAbertura: '2026-12-01' }, new Map(horas === undefined ? [] : [[String(numero), horas]]), Date.parse('2026-12-08'));

const fila = {
  perfil: 'Núcleo PTU',
  lidoEm: '2026-12-08T10:00:00Z',
  avisos: [],
  itens: [
    item(570001, 'Erro no envio A400', 'Pessoa Um', 'Cliente A', 1),
    item(570002, 'Arquivo A400 rejeitado', 'Pessoa Dois', 'Cliente B'),
    item(570003, 'Telefone no site', 'Pessoa Um'),
    item(570004, 'Glosa automática indevida', '.PTU'),
    item(570005, 'Correção no relatório', '.PTU.CORRECAO'),
  ],
};

const contexto = montaChamado('560.000-x', { 'REGRA.md': '---\nchamado: 560.000\ncliente: C\nassunto: Ajuste na geração do A400\nsituacao: corrigido\npr: banco#1\n---\n\nTexto.' })!;

describe('verificação da fila no contexto de chamados', () => {
  let urls: string[] = [];
  beforeEach(() => {
    limpaDadosSalvos();
    urls = [];
    global.fetch = jest.fn(async (url: unknown) => {
      urls.push(String(url));
      return { ok: true, json: async () => fila };
    }) as unknown as typeof fetch;
  });

  const abre = async () => {
    render(<PainelFila contextos={[contexto]} hrefDoContexto={(id) => `/chamados?chamado=${id}`} />);
    await screen.findByRole('heading', { name: /^PTU A400/ });
  };
  const numeros = () => screen.queryAllByRole('link', { name: /^57000\d/ }).map((a) => a.textContent?.slice(0, 6));

  it('abre nos assuntos repetidos entre operadores, com a correção já registrada', async () => {
    await abre();
    expect(numeros()).toEqual(['570001', '570002']);
    expect(screen.getByRole('link', { name: /560\.000/ }).getAttribute('href')).toBe('/chamados?chamado=560000');
    expect(screen.getByRole('button', { name: /chamados abertos/ }).textContent).toContain('5');
  });

  it('agrupa por analista ou fila, incluindo todos os operadores', async () => {
    await abre();
    fireEvent.change(screen.getByRole('combobox', { name: 'Agrupar por' }), { target: { value: 'operador' } });
    for (const nome of ['Pessoa Um', 'Pessoa Dois', '.PTU', '.PTU.CORRECAO']) expect(screen.getByRole('heading', { name: new RegExp(`^${nome.replace(/\./g, '\\.')} `) })).toBeTruthy();
    expect(numeros()).toHaveLength(5);
  });

  it('filtra por operador, cliente, SLA e texto', async () => {
    await abre();
    fireEvent.change(screen.getByRole('combobox', { name: 'Agrupar por' }), { target: { value: 'cliente' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Analista ou fila' }), { target: { value: 'Pessoa Um' } });
    expect(numeros()).toEqual(['570001', '570003']);
    fireEvent.change(screen.getByRole('combobox', { name: 'SLA' }), { target: { value: 'ate8' } });
    expect(numeros()).toEqual(['570001']);
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Pesquisar na fila' }), { target: { value: 'telefone um' } });
    expect(numeros()).toEqual(['570003']);
  });

  it('mostra o status do Relatus com a cor da legenda', async () => {
    const itens = fila.itens.map((i) => (i.numero === '570001' ? { ...i, destaque: 'AGUARDANDO_HOMOLOGACAO' } : i));
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ...fila, itens }) })) as unknown as typeof fetch;
    await abre();
    const status = screen.getByText('Aguardando homologação do cliente');
    expect(status.style.background).toBe('rgb(106, 181, 255)');
    expect(screen.getAllByText(/Aguardando|Servidor parado|Módulo parado|não lido/)).toHaveLength(1);
  });

  it('consulta com a sessão do Relatus de quem está logado e renova quando vence', async () => {
    gravaSessaoRelatus({ token: 'tk-velho', renovacao: 'rf', nome: 'Pessoa Um' });
    const enviados: (string | undefined)[] = [];
    global.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
      if (String(url) === '/api/relatus/login') return { ok: true, status: 200, json: async () => ({ token: 'tk-novo', renovacao: 'rf2', nome: '' }) };
      const token = (init?.headers as Record<string, string>)['x-relatus-token'];
      enviados.push(token);
      if (token === 'tk-velho') return { ok: false, status: 401, clone: () => ({ json: async () => ({ entrarRelatus: true }) }), json: async () => ({ erro: 'vencida' }) };
      return { ok: true, status: 200, json: async () => fila };
    }) as unknown as typeof fetch;
    await abre();
    expect(enviados).toEqual(['tk-velho', 'tk-novo']);
    expect(lerSessaoRelatus()).toEqual({ token: 'tk-novo', renovacao: 'rf2', nome: 'Pessoa Um' });
    gravaSessaoRelatus(null);
  });

  it('sem permissão no SLA, esconde filtro, agrupamento e indicadores de SLA', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ...fila, sla: false }) })) as unknown as typeof fetch;
    await abre();
    expect(screen.queryByRole('combobox', { name: 'SLA' })).toBeNull();
    expect(screen.queryByRole('option', { name: 'SLA' })).toBeNull();
    expect(screen.queryByRole('button', { name: /SLA vencido/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /SLA estourado/ })).toBeNull();
    expect(screen.queryByText('Fora da tela SLA')).toBeNull();
  });

  it('com a fila salva vencida, mostra na hora e atualiza por trás', async () => {
    let agora = Date.now();
    const relogio = jest.spyOn(Date, 'now').mockImplementation(() => agora);
    await abre();
    cleanup();
    agora += 20 * 60_000;
    global.fetch = jest.fn(() => new Promise(() => undefined)) as unknown as typeof fetch;
    render(<PainelFila contextos={[contexto]} hrefDoContexto={(id) => id} />);
    expect(await screen.findByRole('heading', { name: /^PTU A400/ })).toBeTruthy();
    expect(screen.getByText(/A lista abaixo é a última salva/)).toBeTruthy();
    relogio.mockRestore();
  });

  it('consulta uma vez, reaproveita e só relê em Atualizar', async () => {
    await abre();
    expect(urls).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }));
    await screen.findByRole('heading', { name: /^PTU A400/ });
    expect(urls).toHaveLength(2);
  });
});
