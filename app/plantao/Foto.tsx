'use client';

import React, { useState } from 'react';

const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/);
  return `${partes[0]?.[0] ?? '?'}${partes.length > 1 ? partes[partes.length - 1][0] : ''}`.toUpperCase();
};

export default function Foto({ src, nome, tamanho = 40 }: { src?: string; nome: string; tamanho?: number }) {
  const [quebrada, setQuebrada] = useState('');
  const estilo: React.CSSProperties = { width: tamanho, height: tamanho, borderRadius: '50%', objectFit: 'cover', flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: '#00518C', color: '#fff', fontWeight: 700, fontSize: Math.round(tamanho * 0.38), border: '2px solid #fff', boxShadow: '0 0 0 1px #d8dde6' };
  if (src && quebrada !== src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={nome} onError={() => setQuebrada(src)} style={estilo} />;
  }
  return <span role="img" aria-label={nome} style={estilo}>{iniciais(nome)}</span>;
}
