'use client';

import { useEffect, useState } from 'react';
import { concluido, ehReport, type CartaoQuadro } from './bmQuadro';
import { lerQuadroBm } from './bmQuadroSync';

const soDigitos = (v: string) => v.replace(/\D/g, '');

export function useQuadroPorNumero(): Map<string, CartaoQuadro> {
  const [mapa, setMapa] = useState<Map<string, CartaoQuadro>>(new Map());
  useEffect(() => {
    let ativo = true;
    lerQuadroBm().then(({ cartoes }) => { if (ativo) setMapa(new Map(cartoes.filter((c) => c.numero && !ehReport(c)).map((c) => [soDigitos(c.numero), c]))); }).catch(() => undefined);
    return () => { ativo = false; };
  }, []);
  return mapa;
}

export default function SituacaoBm({ cartao }: { cartao?: CartaoQuadro }) {
  if (!cartao) return null;
  const fechado = concluido(cartao);
  return <span title={`Coluna no BM: ${cartao.coluna}`} className={`rel-tag ${fechado ? 'rel-tag-ok' : 'rel-tag-info'}`}>{fechado ? `Concluído · ${cartao.coluna}` : cartao.coluna}</span>;
}
