'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Coffee } from 'lucide-react';
import { Personagem, nomeDe, type Pessoa } from './comum';

const CHEGADA_MS = 2600;

export default function Copa({ pessoas, meuUid, naCopa, onAlternar }: { pessoas: Pessoa[]; meuUid?: string; naCopa: boolean; onAlternar: () => void }) {
  const vistos = useRef<Set<string> | null>(null);
  const [chegando, setChegando] = useState<string[]>([]);

  useEffect(() => {
    const atuais = new Set(pessoas.map((p) => p.uid));
    if (vistos.current) {
      const novos = [...atuais].filter((uid) => !vistos.current!.has(uid));
      if (novos.length) {
        setChegando((c) => [...c, ...novos]);
        window.setTimeout(() => setChegando((c) => c.filter((uid) => !novos.includes(uid))), CHEGADA_MS);
      }
    }
    vistos.current = atuais;
  }, [pessoas]);

  return (
    <div className="copa" aria-label="Copa">
      <div className="copa-parede">
        <span className="copa-janela" />
        <span className="copa-armario" /><span className="copa-armario" />
        <span className="copa-relogio" aria-hidden="true" />
      </div>
      <div className="copa-balcao">
        <span className="copa-cafeteira"><i className="copa-vapor" /><i className="copa-vapor is-2" /><i className="copa-vapor is-3" /></span>
        <span className="copa-xicara" /><span className="copa-xicara is-2" />
        <span className="copa-pia" />
      </div>
      <span className="copa-geladeira" aria-hidden="true" />
      <span className="copa-porta" aria-hidden="true" />
      <div className="copa-mesa" aria-hidden="true"><span className="copa-mesa-tampo" /><span className="copa-mesa-pe" /></div>
      <div className="copa-pessoas">
        {pessoas.map((p, i) => (
          <div key={p.uid} className={`copa-pessoa ${chegando.includes(p.uid) ? 'is-chegando' : ''}`} style={{ '--posicao': i } as CSSProperties}>
            <Personagem pessoa={p} andando={chegando.includes(p.uid)} />
            <span className="copa-nome">{nomeDe(p)}{p.uid === meuUid ? ' (você)' : ''}</span>
            {!chegando.includes(p.uid) && <span className="copa-cafe" aria-hidden="true">☕</span>}
          </div>
        ))}
      </div>
      {!pessoas.length && <p className="copa-vazia">A copa está tranquila. Convide alguém para um café.</p>}
      <button type="button" className="copa-botao rel-btn rel-btn-sm" onClick={onAlternar}><Coffee size={15} />{naCopa ? 'Voltar à mesa' : 'Ir para a copa'}</button>
    </div>
  );
}
