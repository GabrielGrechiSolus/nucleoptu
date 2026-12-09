import { criaConsultaSalva } from '../chamados/dadosSalvos';

export const VALIDADE_AVISOS_MS = 10 * 60_000;
export const VALIDADE_PERFIL_MS = 60 * 60_000;

export const avisosSalvos = criaConsultaSalva<unknown[]>({ nome: 'mural-avisos', validade: () => VALIDADE_AVISOS_MS, persiste: true, maximo: 1 });
export const tipoDoUsuarioSalvo = criaConsultaSalva<string>({ nome: 'mural-tipo-usuario', validade: () => VALIDADE_PERFIL_MS, persiste: true, maximo: 5 });
