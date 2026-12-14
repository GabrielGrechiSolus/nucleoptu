'use client';

import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { filtraOpcoes } from './modelo';

interface Props<T> {
  rotulo: string;
  placeholder: string;
  opcoes: T[];
  escolhidos: T[];
  chaveDe: (item: T) => string;
  textoDe: (item: T) => string;
  onMuda: (itens: T[]) => void;
  criar?: (busca: string) => T | null;
}

export default function SeletorMultiplo<T>({ rotulo, placeholder, opcoes, escolhidos, chaveDe, textoDe, onMuda, criar }: Props<T>) {
  const [busca, setBusca] = useState('');
  const marcados = useMemo(() => new Set(escolhidos.map(chaveDe)), [escolhidos, chaveDe]);
  const sugestoes = useMemo(() => filtraOpcoes(opcoes.filter((o) => !marcados.has(chaveDe(o))), busca, textoDe), [opcoes, marcados, busca, chaveDe, textoDe]);
  const digitado = criar?.(busca) ?? null;
  const novo = digitado && !marcados.has(chaveDe(digitado)) && !sugestoes.some((o) => chaveDe(o) === chaveDe(digitado)) ? digitado : null;
  const opcoesVisiveis = novo ? [novo, ...sugestoes] : sugestoes;
  return (
    <div className="rel-field">
      <span className="rel-label">{rotulo}</span>
      <div className="flex flex-wrap gap-1">
        {escolhidos.map((e) => (
          <span key={chaveDe(e)} className="rel-tag-info inline-flex items-center gap-1">
            {textoDe(e)}
            <button type="button" aria-label={`Remover ${textoDe(e)}`} onClick={() => onMuda(escolhidos.filter((x) => chaveDe(x) !== chaveDe(e)))}><X size={12} /></button>
          </span>
        ))}
      </div>
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={placeholder} aria-label={`Buscar ${rotulo.toLowerCase()}`} className="rel-input" />
      {busca.trim() !== '' && (
        <ul className="rel-box-flat" role="listbox" aria-label={`Opções de ${rotulo.toLowerCase()}`} style={{ margin: 0, padding: 4, listStyle: 'none' }}>
          {opcoesVisiveis.length ? opcoesVisiveis.map((o) => (
            <li key={chaveDe(o)}>
              <button type="button" role="option" aria-selected={false} className="rel-btn rel-btn-ghost rel-btn-sm" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => { onMuda([...escolhidos, o]); setBusca(''); }}>{textoDe(o)}</button>
            </li>
          )) : <li className="rel-desc" style={{ padding: 6 }}>Nada encontrado.</li>}
        </ul>
      )}
    </div>
  );
}
