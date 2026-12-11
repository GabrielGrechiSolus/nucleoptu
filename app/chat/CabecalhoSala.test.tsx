import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CabecalhoSala from './CabecalhoSala';
import { deleteDoc, getDocs, onSnapshot, updateDoc } from 'firebase/firestore';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({ addDoc: jest.fn(), collection: jest.fn(), deleteDoc: jest.fn(), doc: jest.fn((_db, c, id) => ({ c, id })), getDocs: jest.fn(), onSnapshot: jest.fn(), query: jest.fn(), serverTimestamp: jest.fn(), updateDoc: jest.fn(), where: jest.fn() }));

const instantaneo = (dados?: Record<string, unknown>) => ({ exists: () => !!dados, data: () => dados });

const monta = (sala: Record<string, unknown> | undefined, planta: Record<string, unknown> = {}, salaId = 'reuniao-17-2026-12-07') => {
  (onSnapshot as jest.Mock).mockImplementation((ref: { c: string }, ok: (s: unknown) => void) => { ok(instantaneo(ref.c === 'office_meetings' ? sala : planta)); return () => undefined; });
  const aoMudar = jest.fn();
  render(<CabecalhoSala salaId={salaId} uid="u1" nomeUsuario="Ana" aoMudarEncerrada={aoMudar} />);
  return aoMudar;
};

describe('cabecalho da sala de reuniao', () => {
  beforeEach(() => { jest.clearAllMocks(); window.confirm = jest.fn(() => true); });

  it('mostra o nome da reuniao e os links', () => {
    monta({ anfitriaoUid: 'u1', anfitriaoNome: 'Ana', status: 'aberta' }, { reunioes: [{ id: '17', nome: 'Daily do Núcleo', dias: [1], datas: [], inicio: '09:00', fim: '09:30', link: 'https://meet.exemplo.com/d', gravacoes: 'https://drive.exemplo.com/g' }] });
    expect(screen.getByRole('heading', { name: /Daily do Núcleo/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Entrar na reunião/ }).getAttribute('href')).toBe('https://meet.exemplo.com/d');
    expect(screen.getByRole('link', { name: /Gravações/ }).getAttribute('href')).toBe('https://drive.exemplo.com/g');
  });

  it('encerra a reuniao', async () => {
    monta({ anfitriaoUid: 'u2', status: 'aberta', nome: 'Retro' });
    fireEvent.click(screen.getByRole('button', { name: /Encerrar reunião/ }));
    await waitFor(() => expect(updateDoc).toHaveBeenCalled());
    expect((updateDoc as jest.Mock).mock.calls[0][1]).toMatchObject({ status: 'encerrada', encerradaPor: 'Ana' });
    expect(screen.queryByRole('button', { name: /Excluir reunião/ })).toBeNull();
  });

  it('avisa que esta encerrada e permite reabrir', () => {
    const aoMudar = monta({ anfitriaoUid: 'u2', status: 'encerrada', nome: 'Retro' });
    expect(screen.getByText('Encerrada')).toBeTruthy();
    expect(aoMudar).toHaveBeenCalledWith(true);
    expect(screen.getByRole('button', { name: /Reabrir/ })).toBeTruthy();
  });

  it('so o anfitriao exclui, apagando mensagens e a reuniao', async () => {
    (getDocs as jest.Mock).mockResolvedValue({ docs: [{ ref: 'm1' }, { ref: 'm2' }] });
    monta({ anfitriaoUid: 'u1', status: 'aberta', nome: 'Retro' });
    fireEvent.click(screen.getByRole('button', { name: /Excluir reunião/ }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/escritorio'));
    expect(deleteDoc).toHaveBeenCalledTimes(2);
    expect((updateDoc as jest.Mock).mock.calls[0][1]).toMatchObject({ status: 'excluida' });
  });

  it('sala avulsa excluida some de vez', async () => {
    (getDocs as jest.Mock).mockResolvedValue({ docs: [{ ref: 'm1' }] });
    monta({ anfitriaoUid: 'u1', status: 'aberta' }, {}, 'abc');
    fireEvent.click(screen.getByRole('button', { name: /Excluir reunião/ }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/escritorio'));
    expect(deleteDoc).toHaveBeenCalledTimes(2);
    expect(updateDoc).not.toHaveBeenCalled();
  });

  it('guarda link, gravacao e ata no proprio registro da reuniao', async () => {
    monta({ anfitriaoUid: 'u2', status: 'aberta', nome: 'Retro' });
    fireEvent.click(screen.getByRole('button', { name: 'Registro da reunião' }));
    fireEvent.change(screen.getByLabelText('Link das gravações'), { target: { value: 'http://inseguro' } });
    expect(screen.getByText(/precisam começar com https/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Link das gravações'), { target: { value: 'https://drive.exemplo.com/r' } });
    fireEvent.change(screen.getByLabelText('Ata / decisões'), { target: { value: 'Decidido A' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar registro/ }));
    await waitFor(() => expect(updateDoc).toHaveBeenCalled());
    expect((updateDoc as jest.Mock).mock.calls[0][1]).toMatchObject({ gravacoes: 'https://drive.exemplo.com/r', ata: 'Decidido A', atualizadoPor: 'Ana' });
  });
});
