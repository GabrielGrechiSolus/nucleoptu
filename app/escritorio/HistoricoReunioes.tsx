'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, History, Save, Video } from 'lucide-react';
import { dataBrDoDia, lerRegistros, salvaRegistro, LIMITE_ATA, urlSegura, type RegistroReuniao } from './reunioes';

interface Props {
  usuario: string;
  atualiza: number;
}

function Registro({ r, usuario, aoSalvar }: { r: RegistroReuniao; usuario: string; aoSalvar: () => void }) {
  const [gravacao, setGravacao] = useState(r.gravacao);
  const [ata, setAta] = useState(r.ata);
  const [estado, setEstado] = useState('');
  const mudou = gravacao.trim() !== r.gravacao || ata !== r.ata;
  const invalido = gravacao.trim() !== '' && !urlSegura(gravacao);

  const salvar = async () => {
    setEstado('Salvando...');
    try {
      await salvaRegistro(r.id, { gravacao, ata }, usuario);
      setEstado('Salvo.');
      aoSalvar();
    } catch {
      setEstado('Não foi possível salvar.');
    }
  };

  return (
    <article className="space-y-2 rounded-lg border border-[var(--rel-line)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{r.nome}</strong>
        <span className="rel-desc">{dataBrDoDia(r.dia)}{r.inicio ? ` · ${r.inicio}${r.fim ? ` às ${r.fim}` : ''}` : ''}</span>
      </div>
      <p className="rel-desc">Participantes ({r.participantes.length}): {r.participantes.map((p) => p.nome).join(', ') || '—'}</p>
      <div className="flex flex-wrap gap-2">
        {r.link && <a className="rel-btn rel-btn-outline rel-btn-sm" href={r.link} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Link da reunião</a>}
        {r.gravacao && <a className="rel-btn rel-btn-primary rel-btn-sm" href={r.gravacao} target="_blank" rel="noreferrer"><Video size={13} /> Ver gravação</a>}
      </div>
      <label className="rel-field rel-label">Link da gravação
        <input className="rel-input" value={gravacao} onChange={(e) => setGravacao(e.target.value)} placeholder="https://..." />
      </label>
      {invalido && <p className="rel-notice rel-notice-error">Use um link começando com https://</p>}
      <label className="rel-field rel-label">Ata / decisões
        <textarea className="rel-input" rows={3} maxLength={LIMITE_ATA} value={ata} onChange={(e) => setAta(e.target.value)} placeholder="O que foi decidido e quem ficou com cada ação" />
      </label>
      <div className="flex items-center gap-2">
        <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled={!mudou || invalido} onClick={() => void salvar()}><Save size={13} /> Salvar registro</button>
        {estado && <span className="rel-desc" role="status">{estado}</span>}
      </div>
    </article>
  );
}

export default function HistoricoReunioes({ usuario, atualiza }: Props) {
  const [registros, setRegistros] = useState<RegistroReuniao[] | null>(null);
  const [erro, setErro] = useState('');
  const [versao, setVersao] = useState(0);

  const recarrega = useCallback(() => setVersao((v) => v + 1), []);

  useEffect(() => {
    let cancelado = false;
    lerRegistros().then((r) => { if (!cancelado) setRegistros(r); }).catch(() => { if (!cancelado) setErro('Não foi possível carregar o histórico de reuniões.'); });
    return () => { cancelado = true; };
  }, [atualiza, versao]);

  return (
    <div className="space-y-3">
      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {registros === null && !erro && <p className="rel-desc">Carregando...</p>}
      {registros?.length === 0 && <p className="rel-desc"><History size={14} className="inline" /> Ainda não há reuniões registradas. O registro nasce quando alguém entra na sala.</p>}
      {registros?.map((r) => <Registro key={`${r.id}-${r.gravacao}-${r.ata.length}`} r={r} usuario={usuario} aoSalvar={recarrega} />)}
    </div>
  );
}
