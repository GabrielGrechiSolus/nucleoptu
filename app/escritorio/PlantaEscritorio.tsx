'use client';

import { Fragment, useMemo } from 'react';
import { Briefcase, Coffee, Home, Minus, Plus, RotateCcw, Trash2, UserX, Users } from 'lucide-react';
import { ativo, chamadoRelatus, corDe, nomeDe, Rosto, type Pessoa } from './comum';
import { agrupaNucleos, situacaoDaPessoa } from './nucleos';
import { MAX_CADEIRAS, NOME_NUCLEO_MAX, assentosDe, type Lado, type MesaPlanta } from './planta';

interface Props {
  mesas: MesaPlanta[];
  pessoas: Pessoa[];
  removidos: Pessoa[];
  meuUid?: string;
  configurando: boolean;
  salvando: boolean;
  resolvidos?: Record<string, number>;
  emReuniao?: Set<string>;
  nomesNucleos?: Record<string, string>;
  onRenomearNucleo?: (nucleoId: string, nome: string) => void;
  onRemoverNucleo?: (nucleoId: string, nome: string) => void;
  onEscolher: (mesaId: string, assentoId: string) => void;
  onCadeiras: (mesaId: string, lado: Lado, passo: number) => void;
  onRemoverMesa: (mesaId: string) => void;
  onEliminar: (pessoa: Pessoa) => void;
  onRestaurar: (uid: string) => void;
}

const SEM_REUNIAO = new Set<string>();

export default function PlantaEscritorio({ mesas, pessoas, removidos, meuUid, configurando, salvando, resolvidos = {}, emReuniao = SEM_REUNIAO, nomesNucleos, onRenomearNucleo, onRemoverNucleo, onEscolher, onCadeiras, onRemoverMesa, onEliminar, onRestaurar }: Props) {
  const nucleos = useMemo(() => agrupaNucleos(mesas, nomesNucleos), [mesas, nomesNucleos]);
  const hoje = new Date();
  const ocupante = (mesaId: string, assentoId: string) => pessoas.find((p) => p.mesaId === mesaId && p.assentoId === assentoId);

  const balao = (p: Pessoa, lado: Lado) => {
    const s = situacaoDaPessoa(p, emReuniao.has(p.uid), hoje);
    const relatus = chamadoRelatus(p);
    const outro = !relatus && ativo(p) && p.workingOn?.titulo ? p.workingOn : null;
    const Icone = s.tipo === 'copa' ? Coffee : s.tipo === 'reuniao' ? Users : null;
    return (
      <div role="tooltip" className={`pointer-events-none invisible absolute left-1/2 z-30 w-56 -translate-x-1/2 opacity-0 transition group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100 ${lado === 'norte' ? 'bottom-full pb-2' : 'top-full pt-2'}`}>
        <div className="space-y-1.5 rounded-xl border border-[var(--rel-line)] bg-[var(--rel-surface)] p-3 text-left text-xs shadow-xl">
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: corDe(p) }} /><strong className="truncate text-sm text-[var(--rel-text)]">{nomeDe(p)}{p.uid === meuUid ? ' (você)' : ''}</strong></div>
          <div className="flex items-center gap-1.5 text-[var(--rel-muted)]">{Icone && <Icone size={13} />}<span>{s.rotulo}</span></div>
          <div className="flex items-center gap-1.5 text-[var(--rel-muted)]">{s.local === 'Home office hoje' ? <Home size={13} /> : <Briefcase size={13} />}<span>{s.local}</span></div>
          <div className="text-[var(--rel-muted)]">Resolvidos hoje: <b className="text-[var(--rel-text)]">{resolvidos[p.uid] ?? 0}</b></div>
          {relatus ? <a href={relatus.url} target="_blank" rel="noreferrer" className="block truncate rounded-md bg-[var(--rel-primary)] px-2 py-1 text-white no-underline" title={relatus.titulo}>Chamado: {relatus.titulo}</a>
            : outro ? <a href={outro.url} className="block truncate rounded-md bg-[var(--rel-primary-soft)] px-2 py-1 text-[var(--rel-primary)] no-underline" title={outro.titulo}>{outro.tipo}: {outro.titulo}</a>
            : <div className="text-[var(--rel-muted)]">Sem chamado em andamento</div>}
          {configurando && p.uid !== meuUid && <button type="button" onClick={() => onEliminar(p)} aria-label={`Eliminar ${nomeDe(p)} do escritório`} className="rel-btn rel-btn-ghost rel-btn-sm text-[var(--rel-error)]"><UserX size={12} /> Eliminar</button>}
        </div>
      </div>
    );
  };

  const cadeira = (mesa: MesaPlanta, lado: Lado, a: { id: string; nome: string }) => {
    const p = ocupante(mesa.id, a.id);
    if (!p) {
      return (
        <div key={a.id} className="group relative flex w-14 flex-col items-center gap-0.5">
          <button type="button" disabled={salvando} onClick={() => onEscolher(mesa.id, a.id)} title={`Sentar em ${mesa.nome}, lugar ${a.nome}`} className="grid h-11 w-11 place-items-center rounded-full border-2 border-dashed border-[var(--rel-muted)] bg-[var(--rel-surface)] text-[var(--rel-muted)] transition hover:scale-110 hover:border-[var(--rel-primary)] hover:bg-[var(--rel-primary-soft)] hover:text-[var(--rel-primary)] disabled:cursor-wait"><Plus size={16} /></button>
          <span className="text-[0.6rem] text-[var(--rel-muted)]">{a.nome}</span>
        </div>
      );
    }
    const s = situacaoDaPessoa(p, emReuniao.has(p.uid), hoje);
    const circulo = (
      <span className={`relative grid h-11 w-11 place-items-center overflow-hidden rounded-full border-[3px] bg-[var(--rel-primary-soft)] text-sm text-[var(--rel-primary)] shadow transition group-hover:scale-110 ${p.uid === meuUid ? 'ring-2 ring-[var(--rel-primary)] ring-offset-2' : ''} ${s.tipo === 'offline' ? 'opacity-60 grayscale' : ''}`} style={{ borderColor: corDe(p) }}>
        <Rosto pessoa={p} />
      </span>
    );
    return (
      <div key={a.id} className="group relative flex w-14 flex-col items-center gap-0.5">
        {p.uid === meuUid
          ? <span title={`Você · ${mesa.nome}, lugar ${a.nome}`} tabIndex={0} className="rounded-full">{circulo}</span>
          : <a href={`/chat?para=${encodeURIComponent(p.uid)}`} title={`Conversar com ${nomeDe(p)}`} className="rounded-full no-underline">{circulo}</a>}
        <span className="max-w-full truncate text-[0.62rem] font-semibold text-[var(--rel-text)]">{nomeDe(p).split(' ')[0]}</span>
        {s.tipo !== 'livre' && <span className="absolute -right-0.5 top-0 grid h-4 w-4 place-items-center rounded-full bg-[var(--rel-surface)] text-[var(--rel-muted)] shadow">{s.tipo === 'copa' ? <Coffee size={10} /> : s.tipo === 'reuniao' ? <Users size={10} /> : null}</span>}
        {balao(p, lado)}
      </div>
    );
  };

  const linha = (mesa: MesaPlanta, lado: Lado) => <div className="flex justify-around gap-1">{assentosDe(mesa, lado).map((a) => cadeira(mesa, lado, a))}</div>;

  const mesaVisual = (mesa: MesaPlanta) => {
    const colunas = Math.max(mesa.norte, mesa.sul, 1);
    const tela = (lado: Lado) => assentosDe(mesa, lado).map((a) => {
      const p = ocupante(mesa.id, a.id);
      const ligado = !!p && ativo(p) && p.status !== 'pausa';
      return <span key={a.id} aria-hidden="true" className={`block h-2.5 w-6 rounded-sm border border-[var(--rel-text)] ${ligado ? 'bg-[var(--rel-primary)]' : 'bg-[var(--rel-line)]'}`} />;
    });
    return (
      <section key={mesa.id} aria-label={mesa.nome} className="flex flex-col gap-1">
        {linha(mesa, 'norte')}
        <div className="rounded-lg border border-[var(--rel-line)] bg-[var(--rel-surface)] px-2 py-1.5 shadow-sm">
          <div className="flex justify-around" style={{ minWidth: colunas * 56 }}>{tela('norte')}</div>
          <div className="py-1 text-center text-[0.6rem] font-bold uppercase tracking-widest text-[var(--rel-muted)]">{mesa.nome}</div>
          <div className="flex justify-around">{tela('sul')}</div>
        </div>
        {linha(mesa, 'sul')}
        {configurando && (
          <div className="flex flex-wrap justify-center gap-1 pt-1">
            {(['norte', 'sul'] as const).map((lado) => (
              <span key={lado} className="inline-flex items-center gap-1 rounded-md border border-[var(--rel-line)] bg-[var(--rel-surface)] px-1.5 py-0.5 text-[0.65rem]">
                Lado {lado === 'norte' ? 'N' : 'S'}
                <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesa[lado] <= 0} onClick={() => onCadeiras(mesa.id, lado, -1)} aria-label={`Tirar cadeira do lado ${lado} da ${mesa.nome}`}><Minus size={12} /></button>
                <b>{mesa[lado]}</b>
                <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesa[lado] >= MAX_CADEIRAS} onClick={() => onCadeiras(mesa.id, lado, 1)} aria-label={`Pôr cadeira no lado ${lado} da ${mesa.nome}`}><Plus size={12} /></button>
              </span>
            ))}
            <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesas.length <= 1} onClick={() => onRemoverMesa(mesa.id)}><Trash2 size={12} /> Remover mesa</button>
          </div>
        )}
      </section>
    );
  };

  return (
    <>
      <div aria-label="Planta do escritório" className="mt-3 overflow-x-auto rounded-xl border-4 border-[#aeb8c4] bg-[var(--rel-bg)] p-4 [background-image:linear-gradient(90deg,var(--rel-line)_1px,transparent_1px),linear-gradient(var(--rel-line)_1px,transparent_1px)] [background-size:24px_24px]">
        <div className="mx-auto grid w-max gap-6">
          {nucleos.map((n) => (
            <section key={n.id} aria-label={n.nome} className="relative rounded-xl border-2 border-dashed border-[var(--rel-muted)] px-5 pb-4 pt-7">
              {configurando && onRenomearNucleo
                ? <input key={n.nome} aria-label={`Nome do ${n.nome}`} defaultValue={n.nome} maxLength={NOME_NUCLEO_MAX} disabled={salvando} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== n.nome) onRenomearNucleo(n.id, v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="absolute -top-3.5 left-1/2 w-52 -translate-x-1/2 rounded-full border border-[var(--rel-primary)] bg-[var(--rel-surface)] px-3 py-0.5 text-center text-xs font-semibold shadow-sm" />
                : <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full border border-[var(--rel-line)] bg-[var(--rel-surface)] px-3 py-0.5 text-xs font-semibold shadow-sm">{n.nome}</span>}
              {configurando && onRemoverNucleo && <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm absolute right-2 top-1 text-[var(--rel-error)]" disabled={salvando || nucleos.length <= 1} onClick={() => onRemoverNucleo(n.id, n.nome)}><Trash2 size={12} /> Remover núcleo</button>}
              <div className="flex items-start gap-6">{n.mesas.map((m) => <Fragment key={m.id}>{mesaVisual(m)}</Fragment>)}</div>
            </section>
          ))}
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
