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

export function Tendencia({ pontos }: { pontos: { mes: string; abertos: number; fechados: number }[] }) {
  if (pontos.length < 2) return <p className="rel-desc">Sem dados suficientes.</p>;
  const largura = 320;
  const altura = 130;
  const margem = 18;
  const topo = Math.max(1, ...pontos.flatMap((p) => [p.abertos, p.fechados]));
  const x = (i: number) => margem + (i * (largura - 2 * margem)) / (pontos.length - 1);
  const y = (v: number) => altura - 22 - (v / topo) * (altura - 40);
  const linha = (chave: 'abertos' | 'fechados') => pontos.map((p, i) => `${x(i)},${y(p[chave])}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${largura} ${altura}`} width="100%" role="img" aria-label="Chamados abertos e fechados por mês">
        <title>Abertos e fechados por mês</title>
        <line x1={margem} y1={altura - 22} x2={largura - margem} y2={altura - 22} stroke="var(--rel-line)" />
        <polyline fill="none" stroke="var(--rel-primary)" strokeWidth="2" points={linha('abertos')} />
        <polyline fill="none" stroke="#1d9e75" strokeWidth="2" points={linha('fechados')} />
        {pontos.map((p, i) => (
          <g key={p.mes}>
            <circle cx={x(i)} cy={y(p.abertos)} r="3" fill="var(--rel-primary)"><title>{`${p.mes}: ${p.abertos} abertos`}</title></circle>
            <circle cx={x(i)} cy={y(p.fechados)} r="3" fill="#1d9e75"><title>{`${p.mes}: ${p.fechados} fechados`}</title></circle>
            <text x={x(i)} y={altura - 6} fontSize="10" textAnchor="middle" fill="var(--rel-muted)">{p.mes.slice(5)}/{p.mes.slice(2, 4)}</text>
          </g>
        ))}
      </svg>
      <div className="rel-desc"><span style={{ color: 'var(--rel-primary)' }}>Abertos</span> · <span style={{ color: '#1d7a5a' }}>Fechados</span></div>
    </div>
  );
}
