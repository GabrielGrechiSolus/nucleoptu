'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, History } from 'lucide-react';
import { lerChamados } from './chamadosDados';
import { obtemRelatus, type ConsultaSalva } from './relatusCache';
import type { Chamado } from './parse';

export default function ChamadoAnterior({ numero }: { numero: string }) {
  const [contexto, setContexto] = useState<Chamado | null>(null);
  const [relatus, setRelatus] = useState<ConsultaSalva | null>(null);

  useEffect(() => {
    let ativo = true;
    lerChamados().then((lista) => { if (ativo) setContexto(lista.find((c) => c.id === numero) ?? null); }).catch(() => undefined);
    obtemRelatus(numero).then((r) => { if (ativo) setRelatus(r); }).catch(() => undefined);
    return () => { ativo = false; };
  }, [numero]);

  const dados = relatus?.dados;
  const links = [...(contexto?.evidencias ?? []).map((l) => ({ ...l, tipo: 'Evidência' })), ...(contexto?.planosTeste ?? []).map((l) => ({ ...l, tipo: 'Plano de testes' })), ...(dados?.documentos ?? []).map((d) => ({ texto: d.nome, url: d.url, tipo: 'Documento' }))];

  return (
    <section className="rel-notice rel-notice-alert space-y-2" aria-label="Chamado anterior">
      <p className="flex flex-wrap items-center gap-2"><History size={15} /><strong>Chamado complementar.</strong> Os dados abaixo são do chamado anterior <Link href={`/chamados?chamado=${numero}`} className="rel-link rel-mono">{numero}</Link>{dados?.status ? ` (${dados.status})` : ''}.</p>
      {dados?.titulo && <p className="rel-desc">Do chamado anterior: {dados.titulo}</p>}
      <div className="flex flex-wrap gap-2">
        {contexto?.prs.length ? contexto.prs.map((p) => p.url
          ? <a key={`${p.repo}${p.numero}`} href={p.url} target="_blank" rel="noreferrer" className="rel-tag rel-tag-info">PR do chamado anterior: {p.repo} #{p.numero} <ExternalLink className="h-3 w-3" /></a>
          : <span key={`${p.repo}${p.numero}`} className="rel-tag">PR do chamado anterior: #{p.numero}</span>)
          : <span className="rel-desc">{contexto ? 'O chamado anterior não tem PR.' : 'O chamado anterior não está na lista de chamados.'}</span>}
        {contexto?.revision && <span className="rel-tag">Revision do anterior: {contexto.revision}</span>}
      </div>
      {links.length > 0 && <ul className="rel-list text-sm">{links.map((l) => <li key={`${l.tipo}${l.url}`}><a href={l.url} target="_blank" rel="noreferrer" className="rel-link inline-flex items-center gap-1">{l.tipo} do chamado anterior: {l.texto} <ExternalLink className="h-3 w-3" /></a></li>)}</ul>}
    </section>
  );
}
