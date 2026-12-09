import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ConsultasManuais from './ConsultasManuais';
import { executaConsulta } from './executaConsultas';
import type { Chamado } from '../parse';

jest.mock('./executaConsultas', () => ({
  ORDEM: ['bm', 'relatus', 'pr', 'revision'],
  executaConsulta: jest.fn(),
}));

const mockExecuta = executaConsulta as jest.Mock;
const itens = [{ numero: '568.361' }] as Chamado[];

function abre(onAtualizou = jest.fn()) {
  render(<ConsultasManuais itens={itens} gitUser="gabriel" podeRelatus onAtualizou={onAtualizou} />);
  return onAtualizou;
}

describe('consultas manuais', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExecuta.mockResolvedValue({ texto: 'ok', erro: false });
  });

  it('nao consulta nada sozinha', () => {
    abre();
    expect(mockExecuta).not.toHaveBeenCalled();
  });

  it('mostra BM e Relatus antes de PR e revision', () => {
    abre();
    const titulos = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(titulos.map((t) => t.slice(0, 3))).toEqual(['1. ', '2. ', '3. ', '4. ']);
    expect(titulos[0]).toMatch(/Businessmap/);
    expect(titulos[1]).toMatch(/Relatus/);
    expect(titulos[2]).toMatch(/PRs/);
  });

  it('consultar tudo roda na ordem e avisa a tela', async () => {
    const onAtualizou = abre();
    fireEvent.click(screen.getByRole('button', { name: /Consultar tudo/ }));
    await waitFor(() => expect(onAtualizou).toHaveBeenCalled());
    expect(mockExecuta.mock.calls.map((c) => c[0])).toEqual(['bm', 'relatus', 'pr', 'revision']);
  });

  it('consulta uma fonte so, para um chamado', async () => {
    abre();
    fireEvent.click(screen.getByLabelText('Um chamado'));
    fireEvent.change(screen.getByLabelText('Número do chamado'), { target: { value: '568.361' } });
    fireEvent.click(screen.getByRole('button', { name: /Consultar 2\. Relatus/ }));
    await screen.findByText('ok');
    expect(mockExecuta).toHaveBeenCalledTimes(1);
    expect(mockExecuta.mock.calls[0][0]).toBe('relatus');
    expect(mockExecuta.mock.calls[0][1]).toMatchObject({ escopo: { tipo: 'um', numero: '568.361' }, forcar: false });
  });

  it('envia o periodo escolhido e o pedido de ignorar o salvo', async () => {
    abre();
    fireEvent.click(screen.getByLabelText('Período'));
    fireEvent.change(screen.getByLabelText(/De/), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText(/Até/), { target: { value: '2026-11-30' } });
    fireEvent.click(screen.getByLabelText('Ignorar o que está salvo'));
    fireEvent.click(screen.getByRole('button', { name: /Consultar 1\. Businessmap/ }));
    await screen.findByText('ok');
    expect(mockExecuta.mock.calls[0][1]).toMatchObject({ escopo: { tipo: 'periodo', de: '2026-11-01', ate: '2026-11-30' }, forcar: true });
  });
});
