'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCopy, Download, Eye, FileText, Headset, ImagePlus, Mail, Trash2, X } from 'lucide-react';
import { lerChamados } from '../chamados/chamadosDados';
import SeletorMultiplo from '../chamados/observacoes/SeletorMultiplo';
import type { Chamado } from '../chamados/parse';
import { excluiAtendimento, gravaAtendimento, lerEscala, observaAgenda, observaAtendimentos } from './dados';
import type { Atualizacao } from './modelo';
import Foto from './Foto';
import { useFotos } from './fotos';
import { leImagem, montaEml, montaWord, salvaArquivo, type Anexo } from './mensagem';
import RelatorioVisual from './RelatorioVisual';
import { leDocumentos, montaRelatorio, novoChamado, novoPr, periodoPadrao, textoDosDocumentos, validaAtendimento, type Atendimento } from './relatorio';

const dia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const identidade = (v: string) => v;

type Rascunho = Omit<Atendimento, 'id' | 'uid' | 'analista' | 'documentos'> & { documentos: string };

const vazio = (hoje: string): Rascunho => ({ tipo: 'acionamento', data: hoje, cliente: '', motivo: '', solucao: '', revisaoOrigem: '', revisaoDestino: '', agendada: false, chamados: [], prs: [], documentos: '', pendencia: '', atualizacaoId: '' });

export default function Atendimentos({ uid, analista, hoje }: { uid: string; analista: string; hoje: string }) {
  const [lista, setLista] = useState<Atendimento[]>([]);
  const [agenda, setAgenda] = useState<Atualizacao[]>([]);
  const [contextos, setContextos] = useState<Chamado[]>([]);
  const [rascunho, setRascunho] = useState(() => vazio(hoje));
  const [editando, setEditando] = useState('');
  const [periodo, setPeriodo] = useState(() => periodoPadrao([], analista, hoje));
  const [outras, setOutras] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [visualizando, setVisualizando] = useState(false);
  const fotos = useFotos([uid, ...lista.map((a) => a.uid)]);
  const fecha = useCallback(() => setVisualizando(false), []);
  const [imagens, setImagens] = useState<Record<string, Anexo[]>>({});

  const anexa = async (id: string, arquivos: File[]) => {
    try {
      const novas = await Promise.all(arquivos.filter((f) => f.type.startsWith('image/')).map(leImagem));
      setImagens((m) => ({ ...m, [id]: [...(m[id] ?? []), ...novas] }));
    } catch {
      setErro('Não foi possível ler a imagem.');
    }
  };

  useEffect(() => observaAtendimentos(setLista, () => setErro('Não foi possível ler os atendimentos.')), []);
  useEffect(() => observaAgenda(setAgenda, () => undefined), []);
  useEffect(() => {
    lerChamados().then(setContextos).catch(() => undefined);
    lerEscala(Number(hoje.slice(0, 4))).then((e) => setPeriodo(periodoPadrao(e.plantoes, analista, hoje))).catch(() => undefined);
  }, [analista, hoje]);

  const chamados = useMemo(() => contextos.map((c) => c.numero.replace(/\D/g, '')).filter(Boolean), [contextos]);
  const prs = useMemo(() => [...new Set(contextos.flatMap((c) => c.prs.filter((p) => p.repo).map((p) => `${p.repo}#${p.numero}`)))], [contextos]);
  const clienteDe = (n: string) => contextos.find((c) => c.numero.replace(/\D/g, '') === n)?.cliente;

  const relatorio = montaRelatorio({ lista, agenda, uid, analista, outras, imagens, ...periodo });

  const muda = (parte: Partial<Rascunho>) => setRascunho((r) => ({ ...r, ...parte }));
  const campo = (chave: 'data' | 'cliente' | 'motivo' | 'solucao' | 'revisaoOrigem' | 'revisaoDestino' | 'documentos' | 'pendencia') => ({ value: rascunho[chave], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => muda({ [chave]: e.target.value }) });

  const escolheAgendada = (id: string) => {
    const a = agenda.find((x) => x.id === id);
    if (!a) return muda({ atualizacaoId: '', agendada: false });
    muda({ atualizacaoId: id, agendada: true, tipo: 'update', data: a.inicio.slice(0, 10), cliente: a.cliente, revisaoOrigem: a.revisaoOrigem, revisaoDestino: a.revisaoDestino, motivo: rascunho.motivo || 'Atualização de sistema', chamados: a.chamado && novoChamado(a.chamado) ? [novoChamado(a.chamado)!] : rascunho.chamados });
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const dono = lista.find((a) => a.id === editando);
    const dados = { ...rascunho, uid: dono?.uid ?? uid, analista: dono?.analista ?? analista, documentos: leDocumentos(rascunho.documentos) };
    const problema = validaAtendimento(dados);
    if (problema) return setErro(problema);
    setErro('');
    setAviso('');
    setSalvando(true);
    try {
      await gravaAtendimento(editando, dados);
      setRascunho(vazio(hoje));
      setEditando('');
    } catch {
      setErro('Não foi possível gravar o atendimento.');
    } finally {
      setSalvando(false);
    }
  };

  const editar = (a: Atendimento) => {
    setRascunho({ tipo: a.tipo, data: a.data, cliente: a.cliente, motivo: a.motivo, solucao: a.solucao, revisaoOrigem: a.revisaoOrigem, revisaoDestino: a.revisaoDestino, agendada: a.agendada, chamados: a.chamados, prs: a.prs, documentos: textoDosDocumentos(a.documentos), pendencia: a.pendencia, atualizacaoId: a.atualizacaoId });
    setEditando(a.id);
  };

  const excluir = async (a: Atendimento) => {
    if (!window.confirm(`Excluir o atendimento de ${a.cliente} em ${dia(a.data)}?`)) return;
    setErro('');
    try {
      await excluiAtendimento(a.id);
      if (editando === a.id) {
        setEditando('');
        setRascunho(vazio(hoje));
      }
    } catch {
      setErro('Não foi possível excluir o atendimento.');
    }
  };

  const copiar = async () => {
    try {
      if (typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([relatorio.html], { type: 'text/html' }), 'text/plain': new Blob([relatorio.texto], { type: 'text/plain' }) })]);
      } else {
        await navigator.clipboard.writeText(relatorio.texto);
      }
      setAviso('Relatório copiado. Cole no documento ou no e-mail.');
    } catch {
      setErro('Não foi possível copiar. Use Baixar.');
    }
  };

  const nomeArquivo = relatorio.assunto.replace(/\//g, '-');

  const baixar = () => {
    const conteudo = Object.values(imagens).some((l) => l.length) ? montaWord(relatorio.html) : `\uFEFF<html><head><meta charset="utf-8"></head><body>${relatorio.html}</body></html>`;
    salvaArquivo(`${nomeArquivo}.doc`, conteudo, 'application/msword');
  };

  const email = () => {
    salvaArquivo(`${nomeArquivo}.eml`, montaEml(relatorio.assunto, relatorio.html), 'message/rfc822');
    setAviso('Rascunho baixado. Abra o arquivo no Outlook, informe o destinatário e envie.');
  };

  return (
    <>
      <section className="rel-box space-y-3" aria-label="Atendimentos do plantão">
        <h2 className="rel-subtitle flex items-center gap-2"><Headset size={16} /> Atendimentos</h2>
        <form onSubmit={(e) => void salvar(e)} className="grid gap-2 md:grid-cols-4" aria-label="Atendimento">
          <label className="rel-field rel-label md:col-span-2">Atualização agendada
            <select className="rel-input" value={rascunho.atualizacaoId} onChange={(e) => escolheAgendada(e.target.value)}>
              <option value="">Não agendado</option>
              {agenda.map((a) => <option key={a.id} value={a.id}>{a.cliente} · {dia(a.inicio)} {a.inicio.slice(11, 16)}</option>)}
            </select>
          </label>
          <label className="rel-field rel-label">Modelo
            <select className="rel-input" value={rascunho.tipo} onChange={(e) => muda({ tipo: e.target.value as Atendimento['tipo'] })}>
              <option value="update">SolusUpdate</option>
              <option value="acionamento">Acionamento comum</option>
            </select>
          </label>
          <label className="rel-field rel-label">Data<input type="date" className="rel-input" {...campo('data')} /></label>
          <label className="rel-field rel-label md:col-span-2">Cliente<input className="rel-input" {...campo('cliente')} /></label>
          <label className="rel-field rel-label">{rascunho.tipo === 'update' ? 'Revisão de origem' : 'Revisão do cliente'}<input className="rel-input" {...campo('revisaoOrigem')} /></label>
          {rascunho.tipo === 'update' && <label className="rel-field rel-label">Revisão de destino<input className="rel-input" {...campo('revisaoDestino')} /></label>}
          <label className="rel-field rel-label md:col-span-4">Motivo do acionamento<textarea rows={2} className="rel-input" {...campo('motivo')} /></label>
          <label className="rel-field rel-label md:col-span-4">Solução aplicada<textarea rows={3} className="rel-input" {...campo('solucao')} /></label>
          <div className="md:col-span-2"><SeletorMultiplo rotulo="Chamados" placeholder="Número ou cliente" opcoes={chamados} escolhidos={rascunho.chamados} chaveDe={identidade} textoDe={(n) => (clienteDe(n) ? `${n} · ${clienteDe(n)}` : n)} criar={novoChamado} onMuda={(v) => muda({ chamados: v })} /></div>
          <div className="md:col-span-2"><SeletorMultiplo rotulo="PRs" placeholder="repositório#número ou link" opcoes={prs} escolhidos={rascunho.prs} chaveDe={identidade} textoDe={identidade} criar={novoPr} onMuda={(v) => muda({ prs: v })} /></div>
          <label className="rel-field rel-label md:col-span-4">Documentos (um por linha: descrição e link https)<textarea rows={2} className="rel-input" {...campo('documentos')} /></label>
          <label className="rel-field rel-label md:col-span-4">Pendência para depois<input className="rel-input" {...campo('pendencia')} /></label>
          <div className="flex gap-2 md:col-span-4">
            <button type="submit" className="rel-btn rel-btn-primary rel-btn-sm" disabled={salvando}>{salvando ? 'Gravando...' : editando ? 'Salvar alteração' : 'Registrar atendimento'}</button>
            {editando && <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => { setEditando(''); setRascunho(vazio(hoje)); }}>Cancelar</button>}
          </div>
        </form>
        {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
        <ul className="space-y-2" aria-label="Atendimentos registrados">
          {lista.map((a) => (
            <li key={a.id} className="rel-box-flat flex flex-wrap items-start justify-between gap-2">
              <Foto src={fotos[a.uid]} nome={a.analista} />
              <div className="min-w-0 flex-1">
                <strong>{dia(a.data)} · {a.cliente}</strong>
                <div className="rel-desc">{a.analista} · {a.agendada ? 'agendado' : 'não agendado'}{a.chamados.length ? ` · chamados ${a.chamados.join(', ')}` : ''}{a.prs.length ? ` · ${a.prs.join(', ')}` : ''}</div>
                <p className="rel-value">{a.motivo}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(imagens[a.id] ?? []).map((i, n) => (
                    <span key={n} className="relative inline-block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={i.url} alt={i.nome} title={i.nome} className="h-14 w-20 rounded border object-cover" />
                      <button type="button" className="absolute -right-2 -top-2 rounded-full border bg-[var(--rel-surface)] p-0.5" aria-label={`Remover imagem ${i.nome}`} onClick={() => setImagens((m) => ({ ...m, [a.id]: m[a.id].filter((_, k) => k !== n) }))}><X size={11} /></button>
                    </span>
                  ))}
                  <label className="rel-btn rel-btn-ghost rel-btn-sm cursor-pointer">
                    <ImagePlus size={14} /> Anexar imagens
                    <input type="file" accept="image/*" multiple className="sr-only" aria-label={`Anexar imagens de ${a.cliente}`} onChange={(e) => { void anexa(a.id, Array.from(e.target.files ?? [])); e.target.value = ''; }} />
                  </label>
                </div>
              </div>
              <div className="flex gap-1">
                <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => editar(a)}>Editar</button>
                <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" aria-label={`Excluir atendimento de ${a.cliente}`} onClick={() => void excluir(a)}><Trash2 size={14} /> Excluir</button>
              </div>
            </li>
          ))}
          {!lista.length && <li className="rel-desc">Nenhum atendimento registrado.</li>}
        </ul>
      </section>

      <section className="rel-box space-y-3" aria-label="Relatório do plantão">
        <h2 className="rel-subtitle flex items-center gap-2"><FileText size={16} /> Relatório do plantão</h2>
        <div className="grid gap-2 md:grid-cols-4">
          <label className="rel-field rel-label">De<input type="date" className="rel-input" value={periodo.inicio} onChange={(e) => setPeriodo((p) => ({ ...p, inicio: e.target.value }))} /></label>
          <label className="rel-field rel-label">Até<input type="date" className="rel-input" value={periodo.fim} onChange={(e) => setPeriodo((p) => ({ ...p, fim: e.target.value }))} /></label>
          <label className="rel-field rel-label md:col-span-4">Outras informações relevantes<textarea rows={2} className="rel-input" value={outras} onChange={(e) => setOutras(e.target.value)} /></label>
        </div>
        <p className="rel-desc">Assunto do e-mail: <strong>{relatorio.assunto}</strong> · {relatorio.total} ocorrência(s) sua(s) no período.</p>
        {relatorio.semRegistro.length > 0 && <p className="rel-notice rel-notice-alert">Agendadas sem atendimento registrado: {relatorio.semRegistro.join('; ')}.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" onClick={() => setVisualizando(true)}><Eye size={13} /> Visualizar relatório</button>
          <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => void copiar()}><ClipboardCopy size={13} /> Copiar relatório</button>
          <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={baixar}><Download size={13} /> Baixar (Word)</button>
          <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={email}><Mail size={13} /> Enviar por e-mail</button>
        </div>
        <p className="rel-desc">Imagens anexadas ficam só nesta página e somem ao atualizar.</p>
        {aviso && <p className="rel-notice rel-notice-ok">{aviso}</p>}
        <details>
          <summary className="rel-label cursor-pointer">Ver o texto</summary>
          <pre className="rel-box-flat whitespace-pre-wrap break-words text-sm">{relatorio.texto}</pre>
        </details>
      </section>

      {visualizando && <RelatorioVisual analista={analista} assunto={relatorio.assunto} inicio={periodo.inicio} fim={periodo.fim} outras={outras} ocorrencias={relatorio.ocorrencias} fotos={fotos} imagens={imagens} onEmail={email} onBaixarWord={baixar} onFechar={fecha} />}
    </>
  );
}
