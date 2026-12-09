jest.mock('../../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({ collection: jest.fn(), doc: jest.fn(), getDoc: jest.fn(), getDocs: jest.fn(), limit: jest.fn(), orderBy: jest.fn(), query: jest.fn() }));

import { avisosImportantes, type AvisoMural } from './avisosSalvos';

const aviso = (id: string, extra: Partial<AvisoMural> = {}): AvisoMural => ({ id, title: id, createdAt: 0, creatorEmail: 'x@solus.inf.br', importance: 'high', active: true, target: 'todos', readBy: [], ...extra });

describe('avisos importantes na tela inicial', () => {
  it('mostra só os de importância alta, ativos, não lidos e do meu público', () => {
    const lista = [
      aviso('alto'),
      aviso('medio', { importance: 'medium' }),
      aviso('inativo', { active: false }),
      aviso('lido', { readBy: ['eu@solus.inf.br'] }),
      aviso('meu-publico', { target: 'analise' }),
      aviso('outro-publico', { target: 'desenvolvimento' }),
    ];
    expect(avisosImportantes(lista, 'eu@solus.inf.br', 'analise').map((a) => a.id)).toEqual(['alto', 'meu-publico']);
  });
});
