'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { TEMAS, temaDaData, type IdTema, type Tema } from './datas';
import './decoracao.css';

type Escolha = IdTema | 'auto' | 'off';

const CHAVE = 'nucleoptu.enfeite';
const EVENTO = 'nucleoptu:enfeite';

const assina = (avisa: () => void) => {
  window.addEventListener(EVENTO, avisa);
  window.addEventListener('storage', avisa);
  return () => {
    window.removeEventListener(EVENTO, avisa);
    window.removeEventListener('storage', avisa);
  };
};

const leEscolha = (): Escolha => {
  const salva = localStorage.getItem(CHAVE);
  return salva === 'off' || (salva && salva in TEMAS) ? (salva as Escolha) : 'auto';
};

const grava = (escolha: Escolha) => {
  localStorage.setItem(CHAVE, escolha);
  window.dispatchEvent(new Event(EVENTO));
};

const temaDeHoje = () => temaDaData(new Date());

const espalha = (i: number, fator: number, faixa: number) => (i * fator) % faixa;

function Particulas({ tema }: { tema: Tema }) {
  return (
    <div className="enf-particulas">
      {Array.from({ length: 48 }, (_, i) => (
        <span
          key={i}
          className={`enf-p enf-p-${tema.particula}`}
          style={{
            left: `${espalha(i, 37, 100)}%`,
            color: tema.cores[i % tema.cores.length],
            fontSize: `${8 + espalha(i, 7, 14)}px`,
            animationDuration: `${7 + espalha(i, 5, 9)}s`,
            animationDelay: `-${espalha(i, 13, 16)}s`,
          }}
        >
          {tema.particula === 'neve' ? (i % 3 ? '❄' : '•') : tema.particula === 'fita' ? '🎗' : ''}
        </span>
      ))}
    </div>
  );
}

function Varal({ luzes }: { luzes: string[] }) {
  return (
    <div className="enf-varal">
      {Array.from({ length: 60 }, (_, i) => (
        <span key={i} className="enf-luz" style={{ '--cor': luzes[i % luzes.length], animationDelay: `${(i % 4) * 0.35}s` } as React.CSSProperties} />
      ))}
    </div>
  );
}

function Arvore() {
  const bolas = [[50, 34, '#e5202e'], [39, 52, '#ffc531'], [61, 56, '#2f8fe8'], [33, 74, '#e5202e'], [52, 70, '#ffffff'], [68, 80, '#ffc531'], [26, 96, '#2f8fe8'], [46, 92, '#e5202e'], [64, 100, '#ffffff'], [76, 98, '#e5202e']] as const;
  return (
    <svg viewBox="0 0 100 130" className="enf-arvore" aria-hidden="true">
      <rect x="44" y="108" width="12" height="14" fill="#7a4a21" />
      <path d="M50 14 72 46H62L82 76H70L92 110H8L30 76H18L38 46H28Z" fill="#14713f" />
      <path d="M50 14 62 32q-12 8-24 0ZM30 70q20 12 40 0M20 102q30 14 60 0" fill="none" stroke="#ffffffcc" strokeWidth="3" strokeLinecap="round" />
      {bolas.map(([x, y, cor], i) => (
        <circle key={i} cx={x} cy={y} r="4" fill={cor} className="enf-bola" style={{ animationDelay: `${(i % 5) * 0.3}s` }} />
      ))}
      <path d="m50 2 3.5 8 8.5 1-6.500 5.500 2 8.500L50 20l-7.500 5 2-8.500L38 11l8.500-1Z" fill="#ffc531" className="enf-estrela" />
      <rect x="10" y="112" width="24" height="16" fill="#e5202e" />
      <path d="M22 112v16M10 118h24" stroke="#ffc531" strokeWidth="3" />
      <rect x="66" y="115" width="20" height="13" fill="#2f8fe8" />
      <path d="M76 115v13M66 120h20" stroke="#ffffff" strokeWidth="2.500" />
    </svg>
  );
}

function Cenario() {
  return (
    <>
      <div className="enf-faixa">🎄 Feliz Natal e um próspero 2027 🎁</div>
      <div className="enf-bolas">
        {['#c8102e', '#ffc531', '#14713f'].map((cor, i) => (
          <span key={cor} style={{ height: 26 + i * 22, animationDelay: `${i * 0.6}s` }}>
            <i style={{ background: cor }} />
          </span>
        ))}
      </div>
      <svg viewBox="0 0 1200 70" preserveAspectRatio="xMidYMax slice" className="enf-chao">
        <path d="M0 48Q150 20 320 46T650 44T940 40T1200 46V70H0Z" fill="#fff" stroke="#bcdcf5" />
        {[170, 205, 430, 720, 752, 1010, 1140].map((x, i) => (
          <path key={x} d={`M${x} ${14 + (i % 3) * 7}l12 18h-6l11 16h-34l11-16h-6Z`} fill={i % 2 ? '#14713f' : '#1f8a50'} />
        ))}
        <g transform="translate(560 6)">
          <circle cx="20" cy="46" r="15" fill="#fff" stroke="#9cc7ee" />
          <circle cx="20" cy="23" r="10" fill="#fff" stroke="#9cc7ee" />
          <path d="M11 30h19l5 9-7 2-3-8H11Z" fill="#c8102e" />
          <path d="M9 15h22v-3H27V2H13v10H9Z" fill="#222" />
          <circle cx="16" cy="21" r="1.6" fill="#222" />
          <circle cx="24" cy="21" r="1.6" fill="#222" />
          <path d="m20 24 11 3-11 2Z" fill="#ff8a1f" />
        </g>
      </svg>
    </>
  );
}

function Treno() {
  return (
    <svg viewBox="0 0 260 70" className="enf-treno" aria-hidden="true">
      {[150, 205].map((x) => (
        <g key={x} transform={`translate(${x} 14)`} fill="#8a5a2b">
          <ellipse cx="18" cy="22" rx="17" ry="9" />
          <circle cx="37" cy="12" r="7" />
          <path d="M36 6 32-4m2 4-8-2m14 8 6-12m-4 7 8-1M8 28 2 44m14-14-2 15m12-15 6 14m2-17 14 10" stroke="#8a5a2b" strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="44" cy="13" r="3" fill="#e5202e" />
        </g>
      ))}
      <path d="M96 36q40-6 60 0" stroke="#c9a227" strokeWidth="2" fill="none" />
      <path d="M14 30h24q4 14 22 14h24l12-18v24q0 8-10 8H28q-14 0-14-14Z" fill="#b4121b" />
      <path d="M10 62h82q16 0 14-16" stroke="#ffc531" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="56" cy="28" r="14" fill="#e5202e" />
      <circle cx="62" cy="12" r="9" fill="#f6c9a8" />
      <path d="M53 9q8-16 24-2L71 8q-8-4-18 1Z" fill="#e5202e" />
      <circle cx="77" cy="8" r="3.500" fill="#fff" />
      <path d="M55 14q7 16 16 1-7 4-16-1Z" fill="#fff" />
      <circle cx="28" cy="24" r="12" fill="#7a4a21" />
    </svg>
  );
}

function Emblema({ id }: { id: IdTema }) {
  const simbolo = { anonovo: '🎆', carnaval: '🎭', pascoa: '🐰', junina: '🔥', independencia: '🇧🇷', outubrorosa: '🎗️', novembroazul: '🎗️', natal: '🎄' }[id];
  return <span className="enf-emblema" aria-hidden="true">{simbolo}</span>;
}

function Cliques({ cores }: { cores: string[] }) {
  const [estouros, setEstouros] = useState<{ id: number; x: number; y: number }[]>([]);
  useEffect(() => {
    let proximo = 0;
    const toca = (e: PointerEvent) => {
      const id = ++proximo;
      setEstouros((atuais) => [...atuais.slice(-4), { id, x: e.clientX, y: e.clientY }]);
    };
    window.addEventListener('pointerdown', toca);
    return () => window.removeEventListener('pointerdown', toca);
  }, []);
  return (
    <>
      {estouros.map((e) => (
        <span key={e.id} className="enf-estouro" style={{ left: e.x, top: e.y }} onAnimationEnd={() => setEstouros((atuais) => atuais.filter((x) => x.id !== e.id))}>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} style={{ '--angulo': `${i * 45}deg`, background: cores[i % cores.length] } as React.CSSProperties} />
          ))}
        </span>
      ))}
    </>
  );
}

export default function Decoracao() {
  const escolha = useSyncExternalStore(assina, leEscolha, () => 'off' as Escolha);
  const hoje = useSyncExternalStore(assina, temaDeHoje, () => null);
  const [aberto, setAberto] = useState(false);
  const id = escolha === 'auto' ? hoje : escolha === 'off' ? null : escolha;

  useEffect(() => {
    if (!id) return;
    document.documentElement.dataset.tema = id;
    return () => {
      delete document.documentElement.dataset.tema;
    };
  }, [id]);

  if (!id && escolha !== 'off') return null;

  const tema: Tema | null = id ? TEMAS[id] : null;

  return (
    <>
      {tema && id && (
        <div className="enf-camada" aria-hidden="true" data-testid="enfeites">
          <Varal luzes={tema.luzes} />
          <Particulas tema={tema} />
          {id === 'natal' && <Cenario />}
          {id === 'natal' && <Treno />}
          <Cliques cores={tema.luzes} />
        </div>
      )}
      <div className="enf-canto">
        {aberto && (
          <div className="enf-painel" role="dialog" aria-label="Enfeites">
            <strong>{tema ? tema.saudacao : 'Enfeites desligados'}</strong>
            <label>
              Tema
              <select value={escolha} onChange={(e) => grava(e.target.value as Escolha)}>
                <option value="auto">Automático pela data</option>
                {Object.entries(TEMAS).map(([chave, t]) => (
                  <option key={chave} value={chave}>{t.nome}</option>
                ))}
                <option value="off">Desligado</option>
              </select>
            </label>
          </div>
        )}
        <button type="button" className={tema ? 'enf-botao' : 'enf-botao enf-botao-off'} aria-label="Enfeites" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
          {id === 'natal' ? <Arvore /> : id ? <Emblema id={id} /> : '✨'}
        </button>
      </div>
    </>
  );
}
