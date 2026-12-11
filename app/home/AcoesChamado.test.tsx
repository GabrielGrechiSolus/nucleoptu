import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import AcoesChamado from './AcoesChamado';

jest.mock('../chamados/observacoes/ObservacoesChamado', () => ({ __esModule: true, default: ({ contexto }: { contexto: { numero: string } }) => <div>Observações de {contexto.numero}</div> }));
jest.mock('../chamados/relatusApi', () => ({ consultaRelatus: jest.fn().mockResolvedValue({ contatos: [], classificacoes: [] }), enviaRelatus: jest.fn() }));
jest.mock('../chamados/relatusSessao', () => ({ lerSessaoRelatus: () => ({ token: 'x' }) }));

describe('AcoesChamado', () => {
  it('abre as observações do chamado na própria lista', () => {
    render(<AcoesChamado numero="568036" onFechado={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Observações' }));
    expect(screen.getByText('Observações de 568036')).toBeTruthy();
  });

  it('Laudar abre o laudo interno', () => {
    render(<AcoesChamado numero="568036" onFechado={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Laudar' }));
    expect((screen.getByDisplayValue('Incluir laudo interno') as HTMLSelectElement).value).toBe('L');
    expect(screen.getByText('Laudo interno: não vai ao cliente.')).toBeTruthy();
  });
});
