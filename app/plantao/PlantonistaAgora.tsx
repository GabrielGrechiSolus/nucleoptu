'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PhoneCall } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { podeVerRelatus } from '../chamados/relatusAcesso';
import { dataBr } from '../escritorio/nucleos';
import { lerEscala } from './dados';
import { agoraEProximo, type Plantao } from './modelo';

const hojeIso = () => new Date().toLocaleDateString('sv-SE');
const dia = (iso: string) => dataBr(new Date(`${iso}T12:00:00`)).slice(0, 5);
const linha = (lista: Plantao[]) => lista.map((p) => `${p.nome} (${dia(p.inicio)} a ${dia(p.fim)})`).join(', ');

export default function PlantonistaAgora() {
  const { user } = useAuth();
  const liberado = podeVerRelatus(user?.email);
  const [escala, setEscala] = useState<Plantao[] | null>(null);

  useEffect(() => {
    if (!liberado) return;
    lerEscala(Number(hojeIso().slice(0, 4))).then((e) => setEscala(e.plantoes)).catch(() => setEscala([]));
  }, [liberado]);

  if (!liberado || !escala?.length) return null;
  const { agora, proximos } = agoraEProximo(escala, hojeIso());

  return (
    <Link href="/plantao" aria-label="Plantão" className="mb-4 flex items-center gap-3 rounded-xl border border-[var(--rel-line)] bg-[var(--rel-surface)] p-3 text-sm text-[var(--rel-text)] no-underline">
      <PhoneCall size={18} className="shrink-0 text-[var(--rel-primary)]" />
      <span>
        <strong>{agora.length ? `De plantão: ${linha(agora)}` : 'Ninguém na escala de hoje'}</strong>
        {proximos.length > 0 && <span className="block text-[var(--rel-muted)]">Próximo: {linha(proximos)}</span>}
      </span>
    </Link>
  );
}
