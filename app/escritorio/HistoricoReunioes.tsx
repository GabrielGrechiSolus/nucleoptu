'use client';

import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ExternalLink, FolderOpen, History, MessageCircle } from 'lucide-react';
import { db } from '../../firebase';
import { nomeDe, type Pessoa } from './comum';
import { dataBrDoDia, entradaDoHistorico, type EntradaHistorico } from './reunioes';

export default function HistoricoReunioes({ pessoas }: { pessoas: Pessoa[] }) {
  const [entradas, setEntradas] = useState<EntradaHistorico[] | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    return onSnapshot(query(collection(db, 'office_meetings'), orderBy('criadaEm', 'desc'), limit(40)), (snap) => {
      setEntradas(snap.docs.map((d) => entradaDoHistorico(d.id, d.data() as Record<string, unknown>)).filter((e): e is EntradaHistorico => !!e));
    }, () => setErro('Não foi possível carregar o histórico de reuniões.'));
  }, []);

  const nomes = (uids: string[]) => uids.map((u) => { const p = pessoas.find((x) => x.uid === u); return p ? nomeDe(p) : ''; }).filter(Boolean);

  return (
    <div className="space-y-3">
      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {entradas === null && !erro && <p className="rel-desc">Carregando...</p>}
      {entradas?.length === 0 && <p className="rel-desc"><History size={14} className="inline" /> Nenhuma reunião iniciada ainda.</p>}
      {entradas?.map((e) => (
        <article key={e.id} className="space-y-2 rounded-lg border border-[var(--rel-line)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>{e.nome} <span className={`rel-tag ${e.status === 'aberta' ? 'rel-tag-ok' : 'rel-tag-info'}`}>{e.status === 'aberta' ? 'Em andamento' : 'Encerrada'}</span></strong>
            <span className="rel-desc">{dataBrDoDia(e.dia)}{e.inicio ? ` · ${e.inicio}${e.fim ? ` às ${e.fim}` : ''}` : ''}</span>
          </div>
          <p className="rel-desc">Participantes ({e.membros.length}): {nomes(e.membros).join(', ') || '—'}</p>
          {e.ata && <p className="whitespace-pre-wrap text-sm">{e.ata}</p>}
          <div className="flex flex-wrap gap-2">
            <a className="rel-btn rel-btn-primary rel-btn-sm" href={`/chat?sala=${encodeURIComponent(e.id)}`}><MessageCircle size={13} /> Abrir sala e registro</a>
            {e.link && <a className="rel-btn rel-btn-outline rel-btn-sm" href={e.link} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Link da reunião</a>}
            {e.gravacoes && <a className="rel-btn rel-btn-outline rel-btn-sm" href={e.gravacoes} target="_blank" rel="noreferrer"><FolderOpen size={13} /> Gravações</a>}
          </div>
        </article>
      ))}
    </div>
  );
}
