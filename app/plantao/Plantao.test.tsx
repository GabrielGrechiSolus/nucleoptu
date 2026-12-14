import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Plantao from './Plantao';

const mockCria = jest.fn().mockResolvedValue(undefined);
jest.mock('./dados', () => ({
  lerEscala: jest.fn().mockResolvedValue({ plantoes: [{ nome: 'Ana', equipe: 'Suporte', inicio: '2026-12-14', fim: '2026-12-20', descricao: 'Plantão' }], atualizadaEm: '', aviso: '' }),
  observaAgenda: (recebe: (l: unknown[]) => void) => { recebe([]); return () => undefined; },
  criaAtualizacao: (...a: unknown[]) => mockCria(...a),
  mudaSituacao: jest.fn(),
}));

describe('tela de plantão', () => {
  it('mostra quem está de plantão e agenda uma atualização', async () => {
    render(<Plantao uid="u1" hoje="2026-12-14" />);
    expect(await screen.findByText('Ana: 1 semana')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Agendar atualização' }));
    expect(screen.getByText('Informe o cliente.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'Cliente A' } });
    fireEvent.change(screen.getByLabelText('Responsável'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Início da janela'), { target: { value: '2026-12-14T18:00' } });
    fireEvent.change(screen.getByLabelText('Fim da janela'), { target: { value: '2026-12-14T20:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agendar atualização' }));

    await waitFor(() => expect(mockCria).toHaveBeenCalledWith(expect.objectContaining({ cliente: 'Cliente A', status: 'agendada' }), 'u1'));
    await waitFor(() => expect((screen.getByLabelText('Cliente') as HTMLInputElement).value).toBe(''));
  });
});
