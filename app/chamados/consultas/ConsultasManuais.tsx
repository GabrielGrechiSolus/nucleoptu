'use client';

import React, { useRef, useState } from 'react';
import { Loader2, Play, Square } from 'lucide-react';
import type { Chamado } from '../parse';
import { ORDEM, executaConsulta, type Fonte, type Resultado } from './executaConsultas';
import type { Escopo } from './escopo';

const PASSOS: Record<Fonte, { titulo: string; descricao: string }> = {
  bm: { titulo: '1. Businessmap', descricao: 'Lê só os cartões que mudaram. Chamado concluído e documentado não é lido de novo.' },
  relatus: { titulo: '2. Relatus', descricao: 'Lê o detalhe do chamado. Chamado já concluído no Relatus fica salvo no navegador e não é consultado de novo.' },
  pr: { titulo: '3. PRs', descricao: 'Lê seus PRs no GitHub (salvos por 15 minutos) e grava só os contextos que mudaram.' },
  revision: { titulo: '4. Revision', descricao: 'Consulta a revision só dos PRs mesclados cujo chamado ainda não tem revision.' },
};

type Tipo = Escopo['tipo'];

interface Props {
  itens: Chamado[];
  gitUser: string;
  podeRelatus: boolean;
  onAtualizou: () => void;
}

export default function ConsultasManuais({ itens, gitUser, podeRelatus, onAtualizou }: Props) {
  const [tipo, setTipo] = useState<Tipo>('todos');
  const [numero, setNumero] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [forcar, setForcar] = useState(false);
  const [rodando, setRodando] = useState<Fonte | null>(null);
  const [status, setStatus] = useState('');
  const [resultados, setResultados] = useState<Partial<Record<Fonte, Resultado>>>({});
  const parar = useRef(false);

  const escopo: Escopo = tipo === 'um' ? { tipo, numero } : tipo === 'periodo' ? { tipo, de, ate } : { tipo };

  const roda = async (fontes: Fonte[]) => {
    parar.current = false;
    for (const fonte of fontes) {
      if (parar.current) break;
      setRodando(fonte);
      setStatus('');
      const r = await executaConsulta(fonte, { itens, escopo, gitUser, podeRelatus, forcar, status: setStatus, deveParar: () => parar.current });
      setResultados((atual) => ({ ...atual, [fonte]: r }));
    }
    setRodando(null);
    setStatus('');
    onAtualizou();
  };

  return (
    <section className="rel-box space-y-4" aria-label="Consultas manuais">
      <div>
        <h2 className="rel-title">Consultas manuais</h2>
        <p className="rel-desc">Nada é consultado sozinho. Escolha o escopo e rode cada fonte, na ordem. Só o que está desatualizado é lido de novo.</p>
      </div>

      <fieldset className="flex flex-wrap items-end gap-3" disabled={rodando !== null}>
        <legend className="rel-label mb-1">Escopo</legend>
        {([['um', 'Um chamado'], ['todos', 'Todos'], ['periodo', 'Período']] as const).map(([id, rotulo]) => (
          <label key={id} className="rel-label flex items-center gap-1">
            <input type="radio" name="escopo-consultas" checked={tipo === id} onChange={() => setTipo(id)} />
            {rotulo}
          </label>
        ))}
        {tipo === 'um' && <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Nº do chamado" aria-label="Número do chamado" className="rel-input" style={{ width: 160 }} />}
        {tipo === 'periodo' && (
          <>
            <label className="rel-label">De <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="rel-input" /></label>
            <label className="rel-label">Até <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="rel-input" /></label>
          </>
        )}
        <label className="rel-label flex items-center gap-1" title="Lê de novo mesmo o que já está salvo, inclusive chamados concluídos.">
          <input type="checkbox" checked={forcar} onChange={(e) => setForcar(e.target.checked)} />
          Ignorar o que está salvo
        </label>
      </fieldset>

      <ol className="space-y-3">
        {ORDEM.map((fonte) => {
          const r = resultados[fonte];
          return (
            <li key={fonte} className="rel-box-flat flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-[260px] flex-1">
                <div className="rel-value">{PASSOS[fonte].titulo}</div>
                <p className="rel-desc">{PASSOS[fonte].descricao}</p>
                {rodando === fonte && status && <p className="rel-desc" role="status">{status}</p>}
                {r && rodando !== fonte && <p className={r.erro ? 'rel-value' : 'rel-desc'} style={r.erro ? { color: 'var(--rel-error)' } : undefined}>{r.texto}</p>}
              </div>
              <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled={rodando !== null} onClick={() => void roda([fonte])} aria-label={`Consultar ${PASSOS[fonte].titulo}`}>
                {rodando === fonte ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} Consultar
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="rel-btn rel-btn-primary" disabled={rodando !== null} onClick={() => void roda(ORDEM)}>
          <Play size={14} /> Consultar tudo, em ordem
        </button>
        {rodando !== null && (
          <button type="button" className="rel-btn rel-btn-ghost" onClick={() => { parar.current = true; }}>
            <Square size={14} /> Parar
          </button>
        )}
      </div>
    </section>
  );
}
