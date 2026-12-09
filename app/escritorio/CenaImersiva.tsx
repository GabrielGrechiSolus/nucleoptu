'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Maximize2, Minus, Plus, Square } from 'lucide-react';
import { ajustaZoom, inclinacaoDoPonteiro, type Inclinacao } from './cena';

const SEM_INCLINACAO: Inclinacao = { x: 0, y: 0 };

export default function CenaImersiva({ children }: { children: React.ReactNode }) {
  const palco = useRef<HTMLDivElement>(null);
  const quadro = useRef(0);
  const [tridimensional, setTridimensional] = useState(true);
  const [inclinacao, setInclinacao] = useState<Inclinacao>(SEM_INCLINACAO);
  const [zoom, setZoom] = useState(1);
  const [luz, setLuz] = useState({ x: 50, y: 30 });
  const [reduzido, setReduzido] = useState(false);

  useEffect(() => {
    const consulta = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!consulta) return;
    const atualiza = () => setReduzido(consulta.matches);
    atualiza();
    consulta.addEventListener?.('change', atualiza);
    return () => consulta.removeEventListener?.('change', atualiza);
  }, []);

  useEffect(() => () => cancelAnimationFrame(quadro.current), []);

  const aoMover = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !palco.current) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(() => {
      const r = palco.current?.getBoundingClientRect();
      if (!r) return;
      setLuz({ x: Math.round(((clientX - r.left) / r.width) * 100), y: Math.round(((clientY - r.top) / r.height) * 100) });
      if (tridimensional && !reduzido) setInclinacao(inclinacaoDoPonteiro(clientX, clientY, r));
    });
  }, [tridimensional, reduzido]);

  const aoSair = () => {
    cancelAnimationFrame(quadro.current);
    setInclinacao(SEM_INCLINACAO);
  };

  const ativa = tridimensional && !reduzido;
  const estilo = {
    '--cena-x': `${inclinacao.x}deg`,
    '--cena-y': `${inclinacao.y}deg`,
    '--cena-zoom': zoom,
    '--luz-x': `${luz.x}%`,
    '--luz-y': `${luz.y}%`,
  } as React.CSSProperties;

  return (
    <div className="cena" data-3d={ativa ? 'sim' : 'nao'}>
      <div className="cena-controles" role="group" aria-label="Controles da planta">
        <button type="button" className="cena-botao" aria-pressed={tridimensional} onClick={() => { setTridimensional((v) => !v); setInclinacao(SEM_INCLINACAO); }} title={tridimensional ? 'Voltar para a visão plana' : 'Ativar a visão em perspectiva'}>
          {tridimensional ? <Square size={15} /> : <Box size={15} />}{tridimensional ? '2D' : '3D'}
        </button>
        <button type="button" className="cena-botao" aria-label="Afastar" onClick={() => setZoom((z) => ajustaZoom(z, -0.1))}><Minus size={15} /></button>
        <button type="button" className="cena-botao" aria-label="Aproximar" onClick={() => setZoom((z) => ajustaZoom(z, 0.1))}><Plus size={15} /></button>
        <button type="button" className="cena-botao" aria-label="Restaurar visão" onClick={() => { setZoom(1); setInclinacao(SEM_INCLINACAO); }}><Maximize2 size={15} /></button>
      </div>
      <div ref={palco} className="cena-palco" onPointerMove={aoMover} onPointerLeave={aoSair}>
        <div className="cena-mundo" style={estilo}>
          {children}
          <span className="cena-luz" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
