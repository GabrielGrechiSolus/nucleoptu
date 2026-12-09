import { ehAdminBase, listaAdmins } from '../admin/validacao';
import { nivelDe, type NivelRelatorios } from '../relatorios/acesso';
import { contasDoAmbiente } from './_contas';

export async function nivelDoUsuario(uid: string, email: string): Promise<{ nivel: NivelRelatorios; nome: string }> {
  const base = ehAdminBase(email, listaAdmins(process.env.ADMIN_EMAILS));
  try {
    const conta = uid ? await contasDoAmbiente()?.buscar(uid) : null;
    return { nivel: nivelDe(conta?.atributos, base || conta?.atributos.admin === true), nome: conta?.nome ?? '' };
  } catch {
    return { nivel: base ? 'todos' : 'nenhum', nome: '' };
  }
}
