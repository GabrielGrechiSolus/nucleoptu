'use client';

import type { CSSProperties } from 'react';
import { Coffee, Minus, Plus, RotateCcw, Search, Trash2, UserX } from 'lucide-react';
import CenaImersiva from './CenaImersiva';
import { Personagem, ativo, chamadoRelatus, nomeDe, rotuloDe, type Pessoa } from './comum';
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

export default function Planta3D({ mesas, pessoas, removidos, meuUid, configurando, salvando, onEscolher, onCadeiras, onRemoverMesa, onEliminar, onRestaurar }: Props) {
  const ocupante = (mesaId: string, assentoId: string) => pessoas.find((p) => p.mesaId === mesaId && p.assentoId === assentoId);

  const assento = (mesa: MesaPlanta, lado: Lado, a: { id: string; nome: string }) => {
    const p = ocupante(mesa.id, a.id);
    if (!p) {
      return (
        <button key={a.id} type="button" className={`mesa3d-lugar is-vazio is-${lado}`} disabled={salvando} onClick={() => onEscolher(mesa.id, a.id)} title={`Sentar em ${mesa.nome}, lugar ${a.nome}`}>
          <span className="mesa3d-cadeira" aria-hidden="true" />
          <small>{a.nome}</small>
        </button>
      );
    }
    const naCopa = p.status === 'pausa' && ativo(p);
    const relatus = chamadoRelatus(p);
    const conteudo = (
      <>
        <span className="mesa3d-cadeira" aria-hidden="true" />
        {naCopa ? <span className="mesa3d-ausente"><Coffee size={16} /> na copa</span> : <Personagem pessoa={p} sentado />}
        <strong>{nomeDe(p)}{p.uid === meuUid ? ' (você)' : ''}</strong>
        <small>{rotuloDe(p)}</small>
      </>
    );
    return (
      <div key={a.id} className={`mesa3d-lugar is-${lado} ${p.uid === meuUid ? 'is-meu' : ''}`}>
        {p.uid === meuUid ? conteudo : <a href={`/chat?para=${encodeURIComponent(p.uid)}`} title={`Conversar com ${nomeDe(p)}`}>{conteudo}</a>}
        {relatus && <a className="mesa3d-balao" href={relatus.url} target="_blank" rel="noreferrer" title={`Consultando no Relatus: ${relatus.titulo}`}><Search size={11} />{relatus.titulo}</a>}
        {configurando && p.uid !== meuUid && <button type="button" className="mesa3d-eliminar" onClick={() => onEliminar(p)} aria-label={`Eliminar ${nomeDe(p)} do escritório`}><UserX size={12} /> Eliminar</button>}
      </div>
    );
  };

  const monitores = (mesa: MesaPlanta, lado: Lado) => assentosDe(mesa, lado).map((a) => {
    const p = ocupante(mesa.id, a.id);
    const ligado = !!p && ativo(p) && p.status !== 'pausa';
    return <span key={a.id} className={`mesa3d-monitor ${ligado ? 'is-ligado' : ''}`}>{p && chamadoRelatus(p) ? <i /> : null}</span>;
  });

  return (
    <>
      <CenaImersiva>
        <div className="mesa3d-sala" aria-label="Planta do escritório">
          <div className="mesa3d-parede"><span className="mesa3d-janela" /><span className="mesa3d-janela" /><span className="mesa3d-janela" /><span className="mesa3d-planta">🌿</span></div>
          <div className="mesa3d-mesas">
            {mesas.map((mesa) => (
              <section key={mesa.id} className="mesa3d" aria-label={mesa.nome} style={{ '--lugares': Math.max(mesa.norte, mesa.sul, 1) } as CSSProperties}>
                <div className="mesa3d-fila">{assentosDe(mesa, 'norte').map((a) => assento(mesa, 'norte', a))}</div>
                <div className="mesa3d-tampo">
                  <div className="mesa3d-monitores">{monitores(mesa, 'norte')}</div>
                  <span className="mesa3d-nome">{mesa.nome}</span>
                  <div className="mesa3d-monitores is-sul">{monitores(mesa, 'sul')}</div>
                  <span className="mesa3d-perna is-1" /><span className="mesa3d-perna is-2" /><span className="mesa3d-perna is-3" /><span className="mesa3d-perna is-4" />
                </div>
                <div className="mesa3d-fila">{assentosDe(mesa, 'sul').map((a) => assento(mesa, 'sul', a))}</div>
                {configurando && (
                  <div className="mesa3d-config">
                    {(['norte', 'sul'] as const).map((lado) => (
                      <span key={lado} className="mesa3d-contador">
                        Lado {lado === 'norte' ? 'N' : 'S'}
                        <button type="button" disabled={salvando || mesa[lado] <= 0} onClick={() => onCadeiras(mesa.id, lado, -1)} aria-label={`Tirar cadeira do lado ${lado} da ${mesa.nome}`}><Minus size={13} /></button>
                        <b>{mesa[lado]}</b>
                        <button type="button" disabled={salvando || mesa[lado] >= MAX_CADEIRAS} onClick={() => onCadeiras(mesa.id, lado, 1)} aria-label={`Pôr cadeira no lado ${lado} da ${mesa.nome}`}><Plus size={13} /></button>
                      </span>
                    ))}
                    <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando || mesas.length <= 1} onClick={() => onRemoverMesa(mesa.id)}><Trash2 size={13} /> Remover mesa</button>
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      </CenaImersiva>
      {configurando && removidos.length > 0 && (
        <div className="mesa3d-removidos">
          <span className="rel-label">Eliminados do escritório</span>
          {removidos.map((p) => <span key={p.uid} className="rel-tag">{nomeDe(p)}<button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => onRestaurar(p.uid)}><RotateCcw size={12} /> Restaurar</button></span>)}
        </div>
      )}
    </>
  );
}
