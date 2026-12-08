'use client';

import React, { useState } from 'react';
import { tokenDoLogin } from '../chamados/atualizaGit';
import { limpaDadosSalvos } from '../chamados/dadosSalvos';
import { limpaRelatusSalvo } from '../chamados/relatusCache';
import { gravaSessaoRelatus, lerSessaoRelatus } from '../chamados/relatusSessao';

export default function RelatusTab() {
  const [sessao, setSessao] = useState(lerSessaoRelatus);
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [desafio, setDesafio] = useState('');
  const [codigo, setCodigo] = useState('');
  const [msg, setMsg] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  const conectado = !!sessao;

  const troca = (nova: Parameters<typeof gravaSessaoRelatus>[0]) => {
    gravaSessaoRelatus(nova);
    limpaRelatusSalvo();
    limpaDadosSalvos();
    setSessao(nova);
  };

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEntrando(true);
    setErro('');
    setMsg('');
    try {
      const corpo = desafio ? { tokenDesafio: desafio, codigo: codigo.trim() } : { login: login.trim(), senha };
      const r = await fetch('/api/relatus/login', { method: 'POST', headers: { Authorization: `Bearer ${await tokenDoLogin()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErro(j.erro ?? 'O Relatus não aceitou o login.');
        return;
      }
      if (j.tokenDesafio) {
        setDesafio(j.tokenDesafio);
        setMsg('Informe o código de verificação do Relatus.');
        return;
      }
      troca({ token: j.token, renovacao: j.renovacao, nome: j.nome });
      setSenha('');
      setDesafio('');
      setCodigo('');
      setMsg('Conectado ao Relatus neste navegador.');
    } catch {
      setErro('Não foi possível entrar no Relatus agora.');
    } finally {
      setEntrando(false);
    }
  };

  const sair = () => {
    troca(null);
    setMsg('Sessão do Relatus removida deste navegador.');
    setErro('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="rel-title">Relatus</h3>
        <p className="rel-desc">
          Entre com o seu usuário do Relatus para ver os chamados conforme a sua permissão. A senha não é gravada: só a sessão fica neste navegador e é apagada ao sair do sistema. Em outro navegador ou computador, entre de novo.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`rel-tag ${conectado ? 'rel-tag-ok' : ''}`}>{conectado ? 'Conectado neste navegador' : 'Não conectado neste navegador'}</span>
        {sessao?.nome && <span className="rel-desc">{sessao.nome}</span>}
        {conectado && <button type="button" onClick={sair} className="rel-btn rel-btn-ghost rel-btn-sm">Sair do Relatus</button>}
      </div>
      <form onSubmit={entrar} className="flex flex-col gap-2 sm:flex-row">
        {desafio ? (
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="Código de verificação" aria-label="Código de verificação" className="rel-input flex-1" />
        ) : (
          <>
            <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" placeholder="Login do Relatus" aria-label="Login do Relatus" className="rel-input flex-1" />
            <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" placeholder="Senha do Relatus" aria-label="Senha do Relatus" className="rel-input flex-1" />
          </>
        )}
        <button type="submit" disabled={entrando || (desafio ? !codigo.trim() : !login.trim() || !senha)} className="rel-btn rel-btn-primary">
          {entrando ? 'Entrando...' : desafio ? 'Confirmar' : conectado ? 'Entrar com outro usuário' : 'Entrar'}
        </button>
      </form>
      {msg && <p className="rel-notice rel-notice-ok">{msg}</p>}
      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
    </div>
  );
}
