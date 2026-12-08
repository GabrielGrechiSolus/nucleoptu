import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { limpaDadosSalvos } from '../dadosSalvos';
import PainelAnalise from './PainelAnalise';

jest.mock('../atualizaGit', () => ({ tokenDoLogin: jest.fn(async () => 'token-de-teste') }));

const linha = (numero: number, operador: string) => ({ numero: String(numero), titulo: '', cliente: 'Cliente A', operador, modalidade: 'SUPORTE TECNICO', status: '', destaque: '', dataAbertura: '2026-12-01' });

const resposta = (meses: string) => ({
  perfil: 'Núcleo PTU',
  inicio: meses === '1' ? '2026-12-01' : '2026-07-01',
  fim: '2026-12-08',
  lidoEm: '2026-12-08T10:00:00Z',
  avisos: [],
  abertos: [linha(1, 'Pessoa Um'), linha(2, '.PTU')],
  doPeriodo: [linha(2, '.PTU'), linha(3, 'Pessoa Dois')],
  fechadosPorAnalista: null,
  fechadosNoPeriodo: null,
  anterior: { abertos: 3, fechados: null },
});

describe('painel de análise de chamados', () => {
  let urls: string[] = [];
  beforeEach(() => {
    limpaDadosSalvos();
    urls = [];
    global.fetch = jest.fn(async (url: unknown) => {
      urls.push(String(url));
      return { ok: true, json: async () => resposta(new URL(String(url), 'http://localhost').searchParams.get('meses') ?? '') };
    }) as unknown as typeof fetch;
  });

  it('abre no mês e troca para o semestre', async () => {
    render(<PainelAnalise />);
    expect(await screen.findByText(/abertos de 01\/12\/2026 a 08\/12\/2026/)).toBeTruthy();
    expect(urls[0]).toContain('/api/relatus/analise?meses=1');
    expect(screen.getByText('pendentes sem analista').previousSibling?.textContent).toBe('1');
    expect(screen.getByText(/-1 em relação ao período anterior \(3\)/)).toBeTruthy();
    expect(screen.getByText(/pelo último operador/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Fechados por analista' }).parentElement?.textContent).toContain('Pessoa Dois');
    fireEvent.click(screen.getByRole('button', { name: 'Semestral' }));
    expect(await screen.findByText(/abertos de 01\/07\/2026/)).toBeTruthy();
    expect(urls.at(-1)).toContain('meses=6');
  });
});
