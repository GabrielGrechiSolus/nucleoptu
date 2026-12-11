'use client';

import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { ExternalLink, FolderOpen, LockKeyhole, RotateCcw, Trash2, Users } from 'lucide-react';
import { db } from '../../firebase';
import { lePlanta } from '../escritorio/planta';
import { resolveSala } from './sala';

type Instantaneo = { exists: () => boolean; data: () => Record<string, unknown> | undefined };

interface Props {
  salaId: string;
  uid: string;
  nomeUsuario: string;
  aoMudarEncerrada: (encerrada: boolean) => void;
}

export default function CabecalhoSala({ salaId, uid, nomeUsuario, aoMudarEncerrada }: Props) {
  const router = useRouter();
  const [dados, setDados] = useState<Record<string, unknown> | undefined>();
  const [existe, setExiste] = useState<boolean | null>(null);
  const [reunioes, setReunioes] = useState<ReturnType<typeof lePlanta>['reunioes']>([]);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const a = onSnapshot(doc(db, 'office_meetings', salaId), (snap) => { const s = snap as unknown as Instantaneo; setExiste(s.exists()); setDados(s.data()); }, () => setErro('Não foi possível ler a reunião.'));
    const b = onSnapshot(doc(db, 'office_layout', 'planta'), (snap) => setReunioes(lePlanta((snap as unknown as Instantaneo).data()).reunioes), () => undefined);
    return () => { a(); b(); };
  }, [salaId]);

  const sala = useMemo(() => resolveSala(salaId, dados, reunioes), [salaId, dados, reunioes]);
  const ehAnfitriao = !!uid && sala.anfitriaoUid === uid;

  useEffect(() => { aoMudarEncerrada(sala.encerrada); }, [sala.encerrada, aoMudarEncerrada]);

  const executa = async (acao: () => Promise<void>, falha: string) => {
    setOcupado(true);
    setErro('');
    try { await acao(); } catch (e) { setErro(`${falha} (${(e as { code?: string })?.code ?? 'erro'}).`); }
    setOcupado(false);
  };

  const encerrar = () => executa(async () => {
    await updateDoc(doc(db, 'office_meetings', salaId), { status: 'encerrada', encerradaEm: serverTimestamp(), encerradaPor: nomeUsuario });
    await addDoc(collection(db, 'chat_messages'), { uid, autor: nomeUsuario, texto: 'Reunião encerrada.', tipo: 'mensagem', salaId, refs: [], createdAt: serverTimestamp() });
  }, 'Não foi possível encerrar a reunião');

  const reabrir = () => executa(async () => {
    await updateDoc(doc(db, 'office_meetings', salaId), { status: 'aberta', encerradaEm: null, encerradaPor: null });
  }, 'Não foi possível reabrir a reunião');

  const excluir = () => executa(async () => {
    if (!window.confirm(`Excluir a reunião "${sala.nome}" e todas as mensagens dela? Isso não pode ser desfeito.`)) return;
    const mensagens = await getDocs(query(collection(db, 'chat_messages'), where('salaId', '==', salaId)));
    await Promise.allSettled(mensagens.docs.map((m) => deleteDoc(m.ref)));
    await deleteDoc(doc(db, 'office_meetings', salaId));
    router.push('/escritorio');
  }, 'Não foi possível excluir a reunião');

  return (
    <div className="space-y-2 border-b border-[var(--rel-line)] px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><Users size={17} /> {sala.nome}{sala.encerrada && <span className="rel-tag rel-tag-alert">Encerrada</span>}</h2>
          <p className="rel-desc">{existe === false && !sala.programada ? 'Esta reunião foi excluída.' : sala.anfitriaoNome ? `Reunião de ${sala.anfitriaoNome} · conversa dos participantes` : 'Conversa dos participantes desta sala'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {sala.link && <a className="rel-btn rel-btn-primary rel-btn-sm" href={sala.link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Entrar na reunião</a>}
          {sala.gravacoes && <a className="rel-btn rel-btn-outline rel-btn-sm" href={sala.gravacoes} target="_blank" rel="noreferrer"><FolderOpen size={14} /> Gravações</a>}
          {existe && (sala.encerrada
            ? <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled={ocupado} onClick={() => void reabrir()}><RotateCcw size={14} /> Reabrir</button>
            : <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled={ocupado} onClick={() => void encerrar()}><LockKeyhole size={14} /> Encerrar reunião</button>)}
          {existe && ehAnfitriao && <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm text-[var(--rel-error)]" disabled={ocupado} onClick={() => void excluir()}><Trash2 size={14} /> Excluir reunião</button>}
        </div>
      </div>
      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
    </div>
  );
}
