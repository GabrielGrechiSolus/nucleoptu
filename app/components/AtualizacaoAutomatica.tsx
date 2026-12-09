'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { usePessoa } from './usePessoa';
import { EVENTO_DADOS_ATUALIZADOS } from './eventosDados';
import { lerChaveBm } from '../chamados/bmChave';
import { lerChamados } from '../chamados/chamadosDados';
import { podeVerRelatus } from '../chamados/relatusAcesso';
import { executaConsulta, type Fonte } from '../chamados/consultas/executaConsultas';
import { estaNaHora, fontesDisponiveis, travaAtiva, type MarcaAutomatica } from '../chamados/consultas/ritmoAutomatico';
import { exigeVerificacaoEmail } from '../verificacao-email';

const NOMES: Record<Fonte, string> = { bm: 'Businessmap', relatus: 'Relatus', pr: 'PRs', revision: 'Revision' };

interface Estado {
  texto: string;
  tipo: 'info' | 'ok' | 'erro';
}

const lerMarca = (chave: string): Partial<MarcaAutomatica> => {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? '{}') as Partial<MarcaAutomatica>;
  } catch {
    return {};
  }
};

export default function AtualizacaoAutomatica() {
  const { user } = useAuth();
  const pessoa = usePessoa();
  const [estado, setEstado] = useState<Estado | null>(null);
  const rodando = useRef(false);

  const executa = useCallback(async (): Promise<boolean> => {
    const fontes = fontesDisponiveis({ chaveBm: !!lerChaveBm(), podeRelatus: podeVerRelatus(user?.email), gitUser: pessoa.gitUser, semGit: pessoa.semGit });
    if (!fontes.length) return true;
    const partes: string[] = [];
    let erro = false;
    for (const fonte of fontes) {
      setEstado({ texto: `Atualizando ${NOMES[fonte]}...`, tipo: 'info' });
      const itens = await lerChamados(true);
      const r = await executaConsulta(fonte, {
        itens,
        escopo: { tipo: 'todos' },
        gitUser: pessoa.gitUser,
        podeRelatus: true,
        forcar: false,
        soAbertos: true,
        status: (texto) => setEstado({ texto, tipo: 'info' }),
        deveParar: () => false,
      });
      partes.push(`${NOMES[fonte]}: ${r.texto}`);
      if (r.erro) erro = true;
    }
    window.dispatchEvent(new Event(EVENTO_DADOS_ATUALIZADOS));
    setEstado({ texto: partes.join(' '), tipo: erro ? 'erro' : 'ok' });
    return !erro;
  }, [user?.email, pessoa.gitUser, pessoa.semGit]);

  useEffect(() => {
    if (!user || !pessoa.carregado) return;
    if (exigeVerificacaoEmail({ emailVerificado: user.emailVerified, criadoEm: user.metadata?.creationTime })) return;
    const marcaKey = `nucleoptu.auto.${user.uid}`;
    const travaKey = `${marcaKey}.trava`;
    let cancelado = false;

    const verifica = async () => {
      if (cancelado || rodando.current || document.visibilityState !== 'visible' || !navigator.onLine) return;
      const agora = Date.now();
      const marca = lerMarca(marcaKey);
      if (!estaNaHora(marca, agora)) return;
      try {
        if (travaAtiva(Number(localStorage.getItem(travaKey) || 0), agora)) return;
        localStorage.setItem(travaKey, String(agora));
        localStorage.setItem(marcaKey, JSON.stringify({ ...marca, tentativaEm: agora }));
      } catch {
        // sem armazenamento local a atualização ainda roda na sessão
      }
      rodando.current = true;
      try {
        const ok = await executa();
        if (ok) localStorage.setItem(marcaKey, JSON.stringify({ tentativaEm: agora, sucessoEm: Date.now() } satisfies MarcaAutomatica));
      } catch (e) {
        console.error('Falha na atualização automática:', e);
        setEstado({ texto: 'Não foi possível atualizar agora. Tentaremos de novo em alguns minutos.', tipo: 'erro' });
      } finally {
        rodando.current = false;
        try { localStorage.removeItem(travaKey); } catch { /* opcional */ }
      }
    };

    const timer = window.setInterval(() => void verifica(), 60_000);
    const aoVoltar = () => void verifica();
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', aoVoltar);
    window.addEventListener('online', aoVoltar);
    void verifica();
    return () => {
      cancelado = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', aoVoltar);
      window.removeEventListener('online', aoVoltar);
    };
  }, [user, pessoa.carregado, executa]);

  useEffect(() => {
    if (!estado || estado.tipo === 'info') return;
    const t = setTimeout(() => setEstado(null), estado.tipo === 'erro' ? 15000 : 8000);
    return () => clearTimeout(t);
  }, [estado]);

  if (!estado) return null;
  return (
    <div className="rel-box-flat" role="status" style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 60, maxWidth: 420, boxShadow: 'var(--rel-shadow)' }}>
      <div className="flex items-start gap-3">
        {estado.tipo === 'info' ? <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" style={{ color: 'var(--rel-primary)' }} /> : null}
        <p className={estado.tipo === 'erro' ? 'rel-value' : 'rel-desc'} style={estado.tipo === 'erro' ? { color: 'var(--rel-error)' } : undefined}>{estado.texto}</p>
        <button type="button" onClick={() => setEstado(null)} aria-label="Fechar" className="rel-btn rel-btn-icon" style={{ width: 24, height: 24 }}><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
