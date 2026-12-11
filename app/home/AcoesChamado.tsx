'use client';

import { useState } from 'react';
import Link from 'next/link';
import { consultaRelatus, enviaRelatus } from '../chamados/relatusApi';
import { lerSessaoRelatus } from '../chamados/relatusSessao';
import ObservacoesChamado from '../chamados/observacoes/ObservacoesChamado';

interface Contato { id: number; nome: string; email: string }
interface Classificacao { id: number; nome: string; template: string }
type Painel = 'teams' | 'complementar' | 'fechar' | 'observacoes' | null;

export const linkTeams = (email: string, numero: string) => `https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(email)}&message=${encodeURIComponent(`Olá! Sobre o chamado ${numero}: `)}`;

export default function AcoesChamado({ numero, urlBm, onFechado }: { numero: string; urlBm?: string; onFechado: () => void }) {
  const [painel, setPainel] = useState<Painel>(null);
  const [dados, setDados] = useState<{ contatos: Contato[]; classificacoes: Classificacao[] } | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [tipo, setTipo] = useState<'E' | 'L'>('E');
  const [classificacao, setClassificacao] = useState('');
  const [contato, setContato] = useState('');
  const [continuar, setContinuar] = useState(false);
  const [texto, setTexto] = useState('');
  const comSessao = Boolean(lerSessaoRelatus());

  const abre = (qual: Painel) => {
    setErro('');
    setAviso('');
    setPainel(painel === qual ? null : qual);
    if (qual !== 'fechar' && qual !== 'observacoes' && !dados) consultaRelatus<{ contatos: Contato[]; classificacoes: Classificacao[] }>('acao', { numero }).then(setDados).catch((e: Error) => setErro(e.message));
  };

  const envia = async (corpo: Record<string, unknown>, sucesso: string) => {
    setEnviando(true);
    setErro('');
    try {
      await enviaRelatus('acao', { numero }, corpo);
      setAviso(sucesso);
      setTexto('');
      setPainel(null);
      if (corpo.acao === 'fechar') onFechado();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const laudar = () => {
    setTipo('L');
    if (painel !== 'complementar') abre('complementar');
  };

  const escolheClassificacao = (id: string) => {
    setClassificacao(id);
    const modelo = dados?.classificacoes.find((c) => String(c.id) === id)?.template;
    if (modelo && !texto.trim()) setTexto(modelo);
  };

  const comEmail = (dados?.contatos ?? []).filter((c) => c.email);
  const precisaEntrar = <p className="rel-notice rel-notice-alert">Para agir no chamado, entre no Relatus com o seu usuário em <Link href="/profile" className="rel-link">Perfil &gt; Relatus</Link>. A ação fica registrada no seu nome.</p>;

  return (
    <div className="mt-1">
      <div className="flex flex-wrap gap-1">
        <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => abre('teams')}>Chamar cliente no Teams</button>
        {urlBm ? <a href={urlBm} target="_blank" rel="noreferrer" className="rel-btn rel-btn-outline rel-btn-sm no-underline">Abrir BM</a> : <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled>Abrir BM</button>}
        <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => abre('observacoes')}>Observações</button>
        <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={laudar}>Laudar</button>
        <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => { setTipo('E'); abre('complementar'); }}>Complementar</button>
        <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => abre('fechar')}>Fechar chamado</button>
      </div>
      {aviso && <p className="rel-notice rel-notice-ok mt-1">{aviso}</p>}
      {erro && <p className="rel-notice rel-notice-alert mt-1">{erro}</p>}

      {painel === 'observacoes' && <div className="mt-2"><ObservacoesChamado contexto={{ numero }} /></div>}

      {painel === 'teams' && (
        <div className="mt-2 rounded-lg border border-[var(--rel-line)] p-2">
          {!dados && !erro && <p className="rel-desc">Lendo os contatos do cliente no Relatus...</p>}
          {dados && !comEmail.length && <p className="rel-desc">O Relatus não tem contato com e-mail para este cliente.</p>}
          <div className="flex flex-wrap gap-1">
            {comEmail.map((c) => <a key={c.id} href={linkTeams(c.email, numero)} target="_blank" rel="noreferrer" className="rel-btn rel-btn-outline rel-btn-sm no-underline">{c.nome || c.email}</a>)}
          </div>
          {comEmail.length > 0 && <p className="rel-desc mt-1">Abre o chat do Teams com o contato e uma mensagem inicial; nada é enviado até você mandar.</p>}
        </div>
      )}

      {painel === 'complementar' && (
        <div className="mt-2 grid gap-2 rounded-lg border border-[var(--rel-line)] p-2">
          {!comSessao ? precisaEntrar : <>
            <div className="flex flex-wrap gap-2">
              <select className="rel-input" value={tipo} onChange={(e) => setTipo(e.target.value as 'E' | 'L')}>
                <option value="E">Enviar mensagem ao cliente</option>
                <option value="L">Incluir laudo interno</option>
              </select>
              {tipo === 'E' && <>
                <select className="rel-input" value={classificacao} onChange={(e) => escolheClassificacao(e.target.value)} aria-label="Classificação">
                  <option value="">Classificação...</option>
                  {(dados?.classificacoes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
                <select className="rel-input" value={contato} onChange={(e) => setContato(e.target.value)} aria-label="A/C">
                  <option value="">A/C (contato)...</option>
                  {(dados?.contatos ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}{c.email ? ` (${c.email})` : ''}</option>)}
                </select>
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={continuar} onChange={(e) => setContinuar(e.target.checked)} /> Continuar o atendimento (não passar a pendência para o cliente)</label>
              </>}
            </div>
            <textarea className="rel-input" rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Digite o texto..." />
            <p className="rel-desc">{tipo === 'E' ? 'Fica registrada no chamado e vai ao cliente, como no Relatus.' : 'Laudo interno: não vai ao cliente.'}</p>
            <div><button type="button" className="rel-btn rel-btn-primary rel-btn-sm" disabled={enviando || !texto.trim() || (tipo === 'E' && !classificacao)} onClick={() => envia({ acao: 'mensagem', tipo, texto, classificacaoId: tipo === 'E' ? Number(classificacao) : null, contatoId: contato ? Number(contato) : null, continuarAtendimento: continuar }, 'Mensagem gravada no Relatus.')}>{enviando ? 'Gravando...' : 'Gravar'}</button></div>
          </>}
        </div>
      )}

      {painel === 'fechar' && (
        <div className="mt-2 grid gap-2 rounded-lg border border-[var(--rel-line)] p-2">
          {!comSessao ? precisaEntrar : <>
            <p>Deseja realmente finalizar o chamado {numero}? Ele será reatribuído a você e o Relatus registra uma mensagem de conclusão, visível ao cliente.</p>
            <textarea className="rel-input" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Observação (opcional)" />
            <div className="flex gap-2">
              <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => setPainel(null)}>Cancelar</button>
              <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" disabled={enviando} onClick={() => envia({ acao: 'fechar', texto }, `Chamado ${numero} fechado no Relatus.`)}>{enviando ? 'Fechando...' : 'Sim, finalizar chamado'}</button>
            </div>
          </>}
        </div>
      )}
    </div>
  );
}
