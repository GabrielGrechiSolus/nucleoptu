'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { AlertTriangle, CalendarClock, Coffee } from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../AuthContext';
import { avisosImportantes, leAvisos, leTipoDoUsuario, type AvisoMural } from '../notice-board/avisosSalvos';
import { emAndamento, lePlanta, salaDaReuniao, type ReuniaoProgramada } from '../escritorio/planta';

type Convite = { id: string; anfitriaoNome: string; mensagem?: string; aceitaram?: string[]; recusaram?: string[] };

export default function AvisosConvites() {
  const { user } = useAuth();
  const [avisos, setAvisos] = useState<AvisoMural[]>([]);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [reunioes, setReunioes] = useState<ReuniaoProgramada[]>([]);
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    if (!user) return;
    let cancelado = false;
    void Promise.all([leAvisos(), leTipoDoUsuario(user.uid).catch(() => 'todos')])
      .then(([lista, tipo]) => { if (!cancelado) setAvisos(avisosImportantes(lista, user.email || '', tipo || 'todos')); })
      .catch(() => undefined);
    const paraConvites = onSnapshot(query(collection(db, 'office_coffee_invites'), where('convidados', 'array-contains', user.uid)), (s) => setConvites(s.docs.map((d) => ({ id: d.id, ...d.data() } as Convite))), () => undefined);
    const paraPlanta = onSnapshot(doc(db, 'office_layout', 'planta'), (s) => setReunioes(lePlanta((s as unknown as { data: () => Record<string, unknown> | undefined }).data()).reunioes), () => undefined);
    const relogio = window.setInterval(() => setAgora(new Date()), 60_000);
    return () => { cancelado = true; paraConvites(); paraPlanta(); window.clearInterval(relogio); };
  }, [user]);

  const pendentes = convites.filter((c) => !c.aceitaram?.includes(user?.uid || '') && !c.recusaram?.includes(user?.uid || ''));
  const agoraReunioes = reunioes.filter((r) => emAndamento(r, agora));
  if (!avisos.length && !pendentes.length && !agoraReunioes.length) return null;

  return (
    <section className="mb-8 grid gap-3 rounded-2xl border border-[var(--rel-line)] bg-[var(--rel-surface)] p-5" aria-label="Avisos e convites">
      {avisos.map((a) => (
        <Link key={a.id} href={`/notice-board/${a.id}`} className="flex items-start gap-3 rounded-xl border border-red-400/50 bg-red-500/10 p-3 text-[var(--rel-text)] hover:border-red-400">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-400" />
          <span><strong className="block">{a.title}</strong>{a.description && <span className="text-sm text-[var(--rel-muted)]">{a.description}</span>}</span>
        </Link>
      ))}
      {agoraReunioes.map((r) => (
        <Link key={r.id} href={`/chat?sala=${encodeURIComponent(salaDaReuniao(r, agora))}`} className="flex items-center gap-3 rounded-xl border border-emerald-400/50 bg-emerald-500/10 p-3 text-[var(--rel-text)] hover:border-emerald-400">
          <CalendarClock size={18} className="shrink-0 text-emerald-400" />
          <span><strong>{r.nome}</strong> está acontecendo agora, até {r.fim}. Entrar na sala.</span>
        </Link>
      ))}
      {pendentes.map((c) => (
        <Link key={c.id} href="/escritorio" className="flex items-center gap-3 rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-[var(--rel-text)] hover:border-amber-400">
          <Coffee size={18} className="shrink-0 text-amber-500" />
          <span><strong>{c.anfitriaoNome}</strong> chamou você para um café{c.mensagem ? `: ${c.mensagem}` : '.'} Responder no escritório.</span>
        </Link>
      ))}
    </section>
  );
}
