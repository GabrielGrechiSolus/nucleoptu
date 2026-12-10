'use client';

import { Coffee, Minus, Plus, RotateCcw, Trash2, UserX } from 'lucide-react';
import { Avatar, ativo, chamadoRelatus, nomeDe, rotuloDe, type Pessoa } from './comum';
import { MAX_CADEIRAS, assentosDe, type Lado, type MesaPlanta } from './planta';

interface Props {
  mesas: MesaPlanta[];
  pessoas: Pessoa[];
  removidos: Pessoa[];
  meuUid?: string;
  configurando: boolean;
  salvando: boolean;
  onEscolher: (mesaId: string, assentoId: string) => void;
  onCadeiras: (mesaId: string, lado: Lado, passo: number) => void;
  onRemoverMesa: (mesaId: string) => void;
  onEliminar: (pessoa: Pessoa) => void;
  onRestaurar: (uid: string) => void;
}

const LEVANTA = '[transform:rotateX(-38deg)] [transform-origin:bottom]';

export default function Planta3D({ mesas, pessoas, removidos, meuUid, configurando, salvando, onEscolher, onCadeiras, onRemoverMesa, onEliminar, onRestaurar }: Props) {
  const ocupante = (mesaId: string, assentoId: string) => pessoas.find((p) => p.mesaId === mesaId && p.assentoId === assentoId);

  const lugar = (mesa: MesaPlanta, lado: Lado, a: { id: string; nome: string }) => {
    const p = ocupante(mesa.id, a.id);
    const cadeira = <span aria-hidden="true" className={`block h-4 w-10 rounded-md border border-[var(--rel-line)] bg-[var(--rel-surface)] shadow-[0_4px_0_var(--rel-line)] transition group-hover:-translate-y-0.5 ${p ? '' : 'group-hover:bg-[var(--rel-primary-soft)]'}`} />;
    if (!p) {
      return (
        <button key={a.id} type="button" disabled={salvando} onClick={() => onEscolher(mesa.id, a.id)} title={`Sentar em ${mesa.nome}, lugar ${a.nome}`} className={`group flex min-h-[88px] w-full items-center gap-1 rounded-lg p-1 text-[0.65rem] text-[var(--rel-muted)] hover:text-[var(--rel-primary)] disabled:cursor-wait ${lado === 'norte' ? 'flex-col justify-end' : 'flex-col-reverse justify-end'}`}>
          <span>{a.nome}</span>{cadeira}
        </button>
      );
    }
    const naCopa = p.status === 'pausa' && ativo(p);
    const relatus = chamadoRelatus(p);
    const corpo = (
      <span className={`flex flex-col items-center gap-0.5 ${LEVANTA}`}>
        {naCopa ? <span className="inline-flex items-center gap-1 rounded-full bg-[var(--rel-alert-soft)] px-2 py-1 text-[0.65rem] text-[var(--rel-alert)]"><Coffee size={13} /> na copa</span> : <Avatar pessoa={p} />}
        <strong className="max-w-[110px] truncate text-[0.72rem] text-[var(--rel-text)]">{nomeDe(p)}{p.uid === meuUid ? ' (você)' : ''}</strong>
        <small className="text-[0.62rem] text-[var(--rel-muted)]">{rotuloDe(p)}</small>
      </span>
    );
    return (
      <div key={a.id} className={`group relative flex min-h-[88px] w-full items-center gap-1 p-1 ${lado === 'norte' ? 'flex-col justify-end' : 'flex-col-reverse justify-end'} ${p.uid === meuUid ? 'rounded-lg ring-2 ring-[var(--rel-primary)]' : ''}`}>
        {relatus && !naCopa && <a href={relatus.url} target="_blank" rel="noreferrer" title={`Consultando no Relatus: ${relatus.titulo}`} className={`max-w-[140px] truncate rounded-md bg-[var(--rel-primary)] px-2 py-0.5 text-[0.62rem] text-white no-underline shadow ${LEVANTA}`}>{relatus.titulo}</a>}
        {p.uid === meuUid ? corpo : <a href={`/chat?para=${encodeURIComponent(p.uid)}`} title={`Conversar com ${nomeDe(p)}`} className="no-underline">{corpo}</a>}
        {cadeira}
        {configurando && p.uid !== meuUid && <button type="button" onClick={() => onEliminar(p)} aria-label={`Eliminar ${nomeDe(p)} do escritório`} className={`rel-btn rel-btn-ghost rel-btn-sm text-[var(--rel-error)] ${LEVANTA}`}><UserX size={12} /> Eliminar</button>}
      </div>
    );
  };

  const monitores = (mesa: MesaPlanta, lado: Lado) => (
    <div className="grid w-full justify-items-center" style={{ gridTemplateColumns: `repeat(${Math.max(mesa.norte, mesa.sul, 1)}, minmax(0, 1fr))` }}>
      {assentosDe(mesa, lado).map((a) => {
        const p = ocupante(mesa.id, a.id);
        const ligado = !!p && ativo(p) && p.status !== 'pausa';
        return <span key={a.id} aria-hidden="true" className={`block h-3 w-7 rounded-sm border-2 border-[var(--rel-text)] ${ligado ? 'bg-[var(--rel-primary)] shadow-[0_0_8px_var(--rel-primary)]' : 'bg-[var(--rel-line)]'}`} />;
      })}
    </div>
  );

  return (
    <>
      <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--rel-line)] bg-[var(--rel-bg)] [perspective:1200px]">
        <div aria-label="Planta do escritório" className="grid gap-8 p-6 [transform-style:preserve-3d] [transform:rotateX(38deg)] [transform-origin:50%_0] [background-image:linear-gradient(90deg,var(--rel-line)_1px,transparent_1px),linear-gradient(var(--rel-line)_1px,transparent_1px)] [background-size:40px_40px]">
          {mesas.map((mesa) => {
            const colunas = { gridTemplateColumns: `repeat(${Math.max(mesa.norte, mesa.sul, 1)}, minmax(84px, 1fr))` };
            return (
              <section key={mesa.id} aria-label={mesa.nome} className="mx-auto grid w-max gap-1 [transform-style:preserve-3d]">
                <div className="grid items-end gap-2" style={colunas}>{assentosDe(mesa, 'norte').map((a) => lugar(mesa, 'norte', a))}</div>
                <div className="grid min-h-[70px] place-items-center gap-1 rounded-lg border border-[var(--rel-line)] bg-[var(--rel-surface)] px-3 py-2 shadow-[0_10px_0_var(--rel-line),0_18px_24px_-8px_rgb(0_0_0/0.35)] [transform:translateZ(12px)]">
                  {monitores(mesa, 'norte')}
                  <span className="text-xs font-bold uppercase tracking-widest text-[var(--rel-muted)]">{mesa.nome}</span>
                  {monitores(mesa, 'sul')}
                </div>
                <div className="grid items-start gap-2" style={colunas}>{assentosDe(mesa, 'sul').map((a) => lugar(mesa, 'sul', a))}</div>
                {configurando && (
                  <div className={`flex flex-wrap justify-center gap-2 pt-2 ${LEVANTA}`}>
                    {(['norte', 'sul'] as const).map((lado) => (
                      <span key={lado} className="inline-flex items-center gap-1 rounded-md border border-[var(--rel-line)] bg-[var(--rel-surface)] px-2 py-1 text-xs">
                        Lado {lado === 'norte' ? 'N' : 'S'}
                        <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesa[lado] <= 0} onClick={() => onCadeiras(mesa.id, lado, -1)} aria-label={`Tirar cadeira do lado ${lado} da ${mesa.nome}`}><Minus size={13} /></button>
                        <b>{mesa[lado]}</b>
                        <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesa[lado] >= MAX_CADEIRAS} onClick={() => onCadeiras(mesa.id, lado, 1)} aria-label={`Pôr cadeira no lado ${lado} da ${mesa.nome}`}><Plus size={13} /></button>
                      </span>
                    ))}
                    <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesas.length <= 1} onClick={() => onRemoverMesa(mesa.id)}><Trash2 size={13} /> Remover mesa</button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
      {configurando && removidos.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rel-label">Eliminados do escritório</span>
          {removidos.map((p) => <span key={p.uid} className="rel-tag">{nomeDe(p)}<button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => onRestaurar(p.uid)}><RotateCcw size={12} /> Restaurar</button></span>)}
        </div>
      )}
    </>
  );
}
