import { NextResponse } from 'next/server';
import { nivelDe } from '../../../relatorios/acesso';
import { ehAdminBase, listaAdmins } from '../../../admin/validacao';
import { contasDoAmbiente } from '../../_contas';
import { verificaFirebase } from '../../_servidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const v = await verificaFirebase(req);
  const configuradoBase = !!(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
  if (!v.ok) return NextResponse.json({ admin: false, configurado: configuradoBase, motivo: v.motivo }, { status: 401 });

  let admin = ehAdminBase(v.email, listaAdmins(process.env.ADMIN_EMAILS));
  let atributos: Record<string, unknown> = {};
  if (v.uid) {
    try {
      atributos = (await contasDoAmbiente()?.buscar(v.uid))?.atributos ?? {};
      admin = admin || atributos.admin === true;
    } catch {
      atributos = {};
    }
  }
  return NextResponse.json({ admin, relatorios: nivelDe(atributos, admin), configurado: configuradoBase, email: v.email ?? '' });
}
