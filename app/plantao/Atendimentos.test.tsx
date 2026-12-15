import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Atendimentos from './Atendimentos';

const mockGrava = jest.fn().mockResolvedValue(undefined);
const mockExclui = jest.fn().mockResolvedValue(undefined);
let mockLista: unknown[] = [];
jest.mock('./fotos', () => ({ useFotos: () => ({ u1: 'https://exemplo.com/ana.png' }) }));
jest.mock('../chamados/chamadosDados', () => ({ lerChamados: jest.fn().mockResolvedValue([]) }));
jest.mock('./dados', () => ({
  lerEscala: jest.fn().mockResolvedValue({ plantoes: [], atualizadaEm: '', aviso: '' }),
  observaAtendimentos: (recebe: (l: unknown[]) => void) => { recebe(mockLista); return () => undefined; },
  observaAgenda: (recebe: (l: unknown[]) => void) => {
    recebe([{ id: 'x', cliente: 'Cliente A', tipo: 'banco', revisaoOrigem: '40126', revisaoDestino: '40127', inicio: '2026-12-15T00:30', fim: '2026-12-15T02:00', responsavel: 'Ana', chamado: '123456', status: 'agendada', observacao: '' }]);
    return () => undefined;
  },
  gravaAtendimento: (...a: unknown[]) => mockGrava(...a),
  excluiAtendimento: (...a: unknown[]) => mockExclui(...a),
}));

describe('atendimentos na tela', () => {
  it('parte da atualização agendada, vincula um PR digitado e grava', async () => {
    render(<Atendimentos uid="u1" analista="Ana Silva" hoje="2026-12-15" />);
    expect(screen.getByText(/Agendadas sem atendimento registrado: Cliente A/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Atualização agendada'), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText('Solução aplicada'), { target: { value: 'Via módulo' } });
    fireEvent.change(screen.getByLabelText('Buscar prs'), { target: { value: 'banco#10' } });
    fireEvent.click(screen.getByRole('option', { name: 'banco#10' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar atendimento' }));

    await waitFor(() => expect(mockGrava).toHaveBeenCalledWith('', expect.objectContaining({ uid: 'u1', cliente: 'Cliente A', tipo: 'update', agendada: true, atualizacaoId: 'x', chamados: ['123456'], prs: ['banco#10'] })));
  });

  it('só exclui depois de confirmar', async () => {
    mockLista = [{ id: 'z', uid: 'u1', analista: 'Ana Silva', tipo: 'acionamento', data: '2026-12-15', cliente: 'Cliente Z', motivo: 'Erro', solucao: 'Ajuste', revisaoOrigem: '', revisaoDestino: '', agendada: false, chamados: [], prs: [], documentos: [], pendencia: '', atualizacaoId: '' }];
    const confirma = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<Atendimentos uid="u1" analista="Ana Silva" hoje="2026-12-15" />);
    const botao = screen.getByRole('button', { name: 'Excluir atendimento de Cliente Z' });
    fireEvent.click(botao);
    expect(mockExclui).not.toHaveBeenCalled();
    fireEvent.click(botao);
    await waitFor(() => expect(mockExclui).toHaveBeenCalledWith('z'));
    confirma.mockRestore();
  });

  it('mostra a foto do analista e abre o relatório visual', () => {
    mockLista = [{ id: 'z', uid: 'u1', analista: 'Ana Silva', tipo: 'acionamento', data: '2026-12-15', cliente: 'Cliente Z', motivo: 'Erro', solucao: 'Ajuste', revisaoOrigem: '', revisaoDestino: '', agendada: false, chamados: [], prs: [], documentos: [], pendencia: '', atualizacaoId: '' }];
    render(<Atendimentos uid="u1" analista="Ana Silva" hoje="2026-12-15" />);
    expect(screen.getByRole('img', { name: 'Ana Silva' }).getAttribute('src')).toBe('https://exemplo.com/ana.png');
    fireEvent.click(screen.getByRole('button', { name: 'Visualizar relatório' }));
    expect(screen.getByRole('dialog', { name: 'Relatório do plantão' })).toBeTruthy();
  });

  it('anexa imagem só na memória, leva ao relatório, baixa o e-mail e permite remover', async () => {
    mockGrava.mockClear();
    mockLista = [{ id: 'z', uid: 'u1', analista: 'Ana Silva', tipo: 'acionamento', data: '2026-12-15', cliente: 'Cliente Z', motivo: 'Erro', solucao: 'Ajuste', revisaoOrigem: '', revisaoDestino: '', agendada: false, chamados: [], prs: [], documentos: [], pendencia: '', atualizacaoId: '' }];
    const cria = jest.fn().mockReturnValue('blob:x');
    URL.createObjectURL = cria;
    URL.revokeObjectURL = jest.fn();
    const clica = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<Atendimentos uid="u1" analista="Ana Silva" hoje="2026-12-15" />);

    fireEvent.change(screen.getByLabelText('Anexar imagens de Cliente Z'), { target: { files: [new File(['ABC'], 'erro.png', { type: 'image/png' }), new File(['x'], 'nota.txt', { type: 'text/plain' })] } });
    await waitFor(() => expect(screen.getByRole('img', { name: 'erro.png' })).toBeTruthy());
    expect(screen.queryByRole('img', { name: 'nota.txt' })).toBeNull();
    expect(mockGrava).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Visualizar relatório' }));
    const dialogo = screen.getByRole('dialog', { name: 'Relatório do plantão' });
    expect(within(dialogo).getByRole('img', { name: 'erro.png' }).getAttribute('src')).toBe('data:image/png;base64,QUJD');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'E-mail' }));
    expect(cria.mock.calls[0][0].type).toBe('message/rfc822');
    expect((clica.mock.contexts[0] as HTMLAnchorElement).download).toBe('Plantão - 14-12-2026 a 21-12-2026.eml');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Fechar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remover imagem erro.png' }));
    expect(screen.queryByRole('img', { name: 'erro.png' })).toBeNull();
    clica.mockRestore();
  });
});

