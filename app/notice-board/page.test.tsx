import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import NoticeBoardPage from './page';
import { collection, getDocs, query, orderBy, limit, doc, getDoc, arrayRemove, updateDoc } from 'firebase/firestore';
import { auth } from '../../firebase';
import { avisosSalvos, tipoDoUsuarioSalvo } from './avisosSalvos';

// Mock the withAuth HOC
jest.mock('../components/withAuth', () => (Component) => Component);

jest.mock('../components/usePessoa', () => ({ usePessoa: () => ({ uid: '', gitUser: '', semGit: true, carregado: false }) }));

// Mock firebase
jest.mock('../../firebase', () => ({
  db: {},
  auth: {
    currentUser: {
      uid: 'test-uid',
      email: 'test@example.com',
    },
  },
}));

// Mock firestore
jest.mock('firebase/firestore', () => ({
  ...jest.requireActual('firebase/firestore'),
  collection: jest.fn(),
  getDocs: jest.fn(),
  query: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  doc: jest.fn(),
  getDoc: jest.fn(),
  updateDoc: jest.fn(),
  arrayRemove: jest.fn(),
}));

const mockNotices = [
  {
    id: '1',
    title: 'Test Notice 1',
    description: 'Test Description 1',
    type: 'texto',
    importance: 'medium',
    createdAt: Date.now(),
    creatorEmail: 'test@example.com',
    readBy: ['test@example.com'],
    active: true,
    target: 'todos',
  },
  {
    id: '2',
    title: 'Test Notice 2',
    description: 'Test Description 2',
    type: 'texto',
    importance: 'medium',
    createdAt: Date.now(),
    creatorEmail: 'test@example.com',
    readBy: [],
    active: true,
    target: 'todos',
  },
];

describe('NoticeBoardPage', () => {
  beforeEach(() => {
    avisosSalvos.invalida();
    tipoDoUsuarioSalvo.invalida();
    jest.clearAllMocks();
    (collection as jest.Mock).mockReturnValue({});
    (query as jest.Mock).mockReturnValue({});
    (orderBy as jest.Mock).mockReturnValue({});
    (limit as jest.Mock).mockReturnValue({});
    (getDocs as jest.Mock).mockResolvedValue({
      docs: mockNotices.map(notice => ({
        id: notice.id,
        data: () => notice,
      })),
    });
    (doc as jest.Mock).mockImplementation((db, path, id) => ({
      id,
    }));
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({
        noticeType: 'todos',
      }),
    });
    (updateDoc as jest.Mock).mockResolvedValue(undefined);
    (arrayRemove as jest.Mock).mockReturnValue({});
  });

  it('renders the page title', () => {
    render(<NoticeBoardPage />);
    const titleElement = screen.getByText(/Mural de Avisos/i);
    expect(titleElement).toBeInTheDocument();
  });

  it('renders the notice and unread counters', async () => {
    render(<NoticeBoardPage />);
    const descriptionElement = await screen.findByText(/item\(ns\).*não lidos/i);
    expect(descriptionElement).toBeInTheDocument();
  });

  it('should show "Marcar como não lido" button for read notices', async () => {
    render(<NoticeBoardPage />);

    await waitFor(() => {
      expect(screen.getByText('Test Notice 1')).toBeInTheDocument();
    });

    const unreadButton = screen.getByTitle('Marcar como não lido');
    expect(unreadButton).toBeInTheDocument();
  });

  it('nao le o Firestore de novo ao voltar para a tela', async () => {
    const primeira = render(<NoticeBoardPage />);
    await screen.findByText('Test Notice 1');
    primeira.unmount();
    render(<NoticeBoardPage />);
    await screen.findByText('Test Notice 1');
    expect(getDocs).toHaveBeenCalledTimes(1);
    expect(getDoc).toHaveBeenCalledTimes(1);
  });

  it('marcar como nao lido atualiza a lista sem reler os avisos', async () => {
    render(<NoticeBoardPage />);
    fireEvent.click(await screen.findByTitle('Marcar como não lido'));
    await waitFor(() => expect(screen.getByTitle('Marcar como lido')).toBeInTheDocument());
    expect(getDocs).toHaveBeenCalledTimes(1);
  });
});
