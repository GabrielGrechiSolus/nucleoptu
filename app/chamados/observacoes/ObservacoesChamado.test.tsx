import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ObservacoesChamado from './ObservacoesChamado';
import { addDoc, getDocs, updateDoc } from 'firebase/firestore';
import type { Chamado } from '../parse';

jest.mock('../../../firebase', () => ({ db: {}, auth: {} }));
jest.mock('firebase/firestore', () => ({ collection: jest.fn(), query: jest.fn(), where: jest.fn(), doc: jest.fn(), getDocs: jest.fn(), addDoc: jest.fn(), updateDoc: jest.fn() }));
jest.mock('../../components/usePessoa', () => ({ usePessoa: () => ({ uid: 'u9', nome: 'Gabriel', email: 'g@solus.inf.br', gitUser: 'g', semGit: false, carregado: true }) }));
jest.mock('../bmChave', () => ({ lerChaveBm: () => 'chave', cabecalhoBm: () => ({ 'x-bm-chave': 'chave' }) }));
jest.mock('../atualizaGit', () => ({ tokenDoLogin: async () => 'tok' }));
jest.mock('../chamadosDados', () => ({ lerChamados: async () => [{ id: '568942', numero: '568.942', cliente: 'Unimed X', assunto: 'A500', prs: [{ repo: 'banco', numero: '10' }] }, { id: '569439', numero: '569.439', cliente: 'Unimed Y', assunto: 'x', prs: [] }] }));
jest.mock('../bmSync', () => ({ lerRegistrosBm: async () => ({ '569439': { cardId: 77 } }) }));
jest.mock('./dadosObservacoes', () => ({ lerPessoas: async () => [{ uid: 'u1', nome: 'Ana Lima', email: 'ana@solus.inf.br', gitUser: 'ana' }] }));

const contexto = { id: '569439', numero: '569.439', prs: [] } as unknown as Chamado;

describe('observacoes do chamado', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getDocs as jest.Mock).mockResolvedValue({ docs: [] });
    (addDoc as jest.Mock).mockResolvedValue({ id: 'o1' });
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ resultados: [{ ok: true }] }) })) as unknown as typeof fetch;
  });

  it('recusa observacao vazia', async () => {
    render(<ObservacoesChamado contexto={contexto} />);
    fireEvent.click(await screen.findByRole('button', { name: /Adicionar observação/ }));
    expect(await screen.findByText('Escreva a observação.')).toBeTruthy();
    expect(addDoc).not.toHaveBeenCalled();
  });

  it('salva com mencoes de pessoa, PR e chamado e comenta no BM', async () => {
    render(<ObservacoesChamado contexto={contexto} />);
    fireEvent.change(await screen.findByLabelText('Nova observação'), { target: { value: 'Aplicar antes da revision' } });
    fireEvent.change(screen.getByLabelText('Buscar pessoas'), { target: { value: 'ana' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Ana Lima' }));
    fireEvent.change(screen.getByLabelText('Buscar prs'), { target: { value: 'banco' } });
    fireEvent.click(await screen.findByRole('option', { name: /banco#10/ }));
    fireEvent.change(screen.getByLabelText('Buscar chamados'), { target: { value: 'unimed x' } });
    fireEvent.click(await screen.findByRole('option', { name: /568.942/ }));
    fireEvent.click(screen.getByRole('button', { name: /Adicionar observação/ }));
    await waitFor(() => expect(addDoc).toHaveBeenCalledTimes(1));
    const gravado = (addDoc as jest.Mock).mock.calls[0][1];
    expect(gravado).toMatchObject({ chamado: '569439', texto: 'Aplicar antes da revision', autorUid: 'u9', mencionadosUids: ['u1'], mencoes: { prs: ['banco#10'], chamados: ['568.942'] } });
    await waitFor(() => expect(updateDoc).toHaveBeenCalled());
    const corpo = JSON.parse(((global.fetch as jest.Mock).mock.calls[0][1] as RequestInit).body as string);
    expect(corpo).toMatchObject({ acao: 'aplicar', cardId: 77, confirmar: true, mudancas: [{ tipo: 'comentario' }] });
    expect(corpo.mudancas[0].texto).toContain('Aplicar antes da revision');
  });

  it('se o BM falhar, a observacao fica salva e avisa', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false, json: async () => ({ erro: 'Chave inválida.' }) });
    render(<ObservacoesChamado contexto={contexto} />);
    fireEvent.change(await screen.findByLabelText('Nova observação'), { target: { value: 'Teste' } });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar observação/ }));
    expect(await screen.findByText(/Observação salva, mas não foi enviada ao Businessmap: Chave inválida/)).toBeTruthy();
    expect(addDoc).toHaveBeenCalled();
    expect(updateDoc).not.toHaveBeenCalled();
  });
});
