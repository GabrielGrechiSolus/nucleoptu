'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { doc, onSnapshot } from 'firebase/firestore';
import { Headset, Search } from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../AuthContext';
import { podeVerRelatus } from '../chamados/relatusAcesso';
import { ROTULO_FAIXA, type ItemFila } from '../chamados/verificacao/classifica';
import { mesmaPessoa } from '../relatorios/acesso';
import { filaSalva, lerFila } from '../relatorios/dados';
import { ordenaMinhaFila, type OrdemFila } from './minhaFila';

type Trabalho = { tipo?: string; titulo?: string; url?: string };

const COR_FAIXA: Record<string, string> = { vencido: 'rel-tag-error', ate8: 'rel-tag-alert', ate24: 'rel-tag-alert', mais24: 'rel-tag-ok' };

export default function MeusChamados() {
  const { user } = useAuth();
  const comRelatus = podeVerRelatus(user?.email);
  const [atual, setAtual] = useState<Trabalho | null>(null);
  const [fila, setFila] = useState<ItemFila[] | null>(() => filaSalva()?.itens ?? null);
  const [erro, setErro] = useState('');
  const [ordem, setOrdem] = useState<OrdemFila>('tempo');

  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, 'user_presence', user.uid), (s) => setAtual(((s as unknown as { data: () => { workingOn?: Trabalho } | undefined }).data()?.workingOn) ?? null), () => undefined);
  }, [user]);

  useEffect(() => {
    if (!comRelatus) return;
    lerFila().then((r) => setFila(r.itens)).catch((e: Error) => setErro(e.message || 'Não foi possível ler a sua fila no Relatus.'));
  }, [comRelatus]);

  const meus = useMemo(() => ordenaMinhaFila((fila ?? []).filter((i) => mesmaPessoa(i.operador, user?.displayName || '', user?.email || '')), ordem), [fila, user, ordem]);
  const relatus = atual?.tipo === 'Relatus' ? atual : null;
  if (!user || (!relatus && !comRelatus)) return null;

  return (
    <section className="mb-8 rounded-2xl border border-[var(--rel-line)] bg-[var(--rel-surface)] p-5" aria-label="Meus chamados">
      {relatus && (
        <a href={relatus.url} target="_blank" rel="noreferrer" className="mb-4 flex items-center gap-3 rounded-xl border border-[var(--rel-primary)] bg-[var(--rel-primary-soft)] p-3 text-[var(--rel-text)] no-underline">
          <Search size={18} className="shrink-0 text-[var(--rel-primary)]" />
          <span><span className="rel-label block">Chamado que você está consultando no Relatus</span><strong>{relatus.titulo}</strong></span>
        </a>
      )}
      {comRelatus && <>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><Headset size={18} /> Pendentes para mim {fila && <span className="rel-tag rel-tag-info">{meus.length}</span>}</h2>
          <label className="flex items-center gap-2 text-sm"><span className="rel-label">Ordenar por</span><select className="rel-input" value={ordem} onChange={(e) => setOrdem(e.target.value as OrdemFila)}><option value="tempo">Tempo de SLA</option><option value="prioridade">Prioridade</option><option value="dias">Dias aberto</option></select></label>
        </div>
        {erro && <p className="rel-notice rel-notice-alert">{erro}</p>}
        {!fila && !erro && <p className="rel-desc">Lendo a sua fila no Relatus...</p>}
        {fila && !meus.length && <p className="rel-desc">Nenhum chamado pendente com você.</p>}
        {meus.length > 0 && (
          <div className="rel-table-wrap">
            <table className="w-full text-left text-sm">
              <thead><tr className="rel-desc"><th className="px-2 py-1 font-normal">Chamado</th><th className="px-2 py-1 font-normal">Cliente</th><th className="px-2 py-1 font-normal">Status</th><th className="px-2 py-1 font-normal">Prioridade</th><th className="px-2 py-1 font-normal">SLA</th><th className="px-2 py-1 text-right font-normal">Dias aberto</th></tr></thead>
              <tbody>
                {meus.map((i) => (
                  <tr key={i.numero} className="border-t border-[var(--rel-line)]">
                    <td className="px-2 py-1"><Link href={`/chamados?chamado=${i.numero}`} className="rel-link rel-mono">{i.numero}</Link><div className="max-w-[320px] truncate text-xs text-[var(--rel-muted)]">{i.titulo}</div></td>
                    <td className="px-2 py-1">{i.cliente}</td>
                    <td className="px-2 py-1">{i.status || '—'}</td>
                    <td className="px-2 py-1">{i.prioridade || '—'}</td>
                    <td className="px-2 py-1"><span className={`rel-tag ${COR_FAIXA[i.faixa] ?? ''}`}>{ROTULO_FAIXA[i.faixa]}</span></td>
                    <td className="px-2 py-1 text-right rel-mono">{i.dias ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>}
    </section>
  );
}
