'use client';

import React from 'react';

export interface LinhaBarra {
  nome: string;
  valor: number;
  rotulo?: string;
  tom?: 'ok' | 'alerta' | 'erro';
}

export function Barras({ linhas, maximo, vazio = 'Nenhum dado no período.' }: { linhas: LinhaBarra[]; maximo?: number; vazio?: string }) {
  if (!linhas.length) return <p className="rel-desc">{vazio}</p>;
  const topo = maximo ?? Math.max(1, ...linhas.map((l) => l.valor));
  return (
    <ul className="barras" aria-label="Gráfico de barras">
      {linhas.map((l) => (
        <li key={l.nome} className="barra-linha">
          <span className="barra-nome" title={l.nome}>{l.nome}</span>
          <span className="barra-trilho" role="img" aria-label={`${l.nome}: ${l.rotulo ?? l.valor}`}>
            <span className={`barra-preenchida ${l.tom ? `barra-${l.tom}` : ''}`} style={{ width: `${Math.max(2, Math.min(100, (l.valor / topo) * 100))}%` }} />
          </span>
          <span className="barra-valor rel-mono">{l.rotulo ?? l.valor}</span>
        </li>
      ))}
    </ul>
  );
}

export function Variacao({ atual, anterior, menorEMelhor = false }: { atual: number; anterior: number | null; menorEMelhor?: boolean }) {
  if (anterior === null) return null;
  const d = atual - anterior;
  if (d === 0) return <span className="rel-desc">igual ao período anterior ({anterior})</span>;
  const bom = menorEMelhor ? d < 0 : d > 0;
  return <span className={bom ? 'variacao-boa' : 'variacao-ruim'}>{d > 0 ? '+' : ''}{d} vs período anterior ({anterior})</span>;
}
