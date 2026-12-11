'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { addDoc, collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { ClipboardCopy, MessageSquarePlus } from 'lucide-react';
import { db } from '../../../firebase';
import { usePessoa } from '../../components/usePessoa';
import { cabecalhoBm, lerChaveBm } from '../bmChave';
import { lerChamados } from '../chamadosDados';
import { lerRegistrosBm } from '../bmSync';
import { tokenDoLogin } from '../atualizaGit';
import type { Chamado } from '../parse';
import SeletorMultiplo from './SeletorMultiplo';
import { lerPessoas, type PessoaCadastro } from './dadosObservacoes';
import { COLECAO_OBSERVACOES, LIMITE_TEXTO, linhasDeMencoes, textoDoLaudo, uidsMencionados, validaObservacao, type Mencoes, type Observacao } from './modelo';

const digitos = (v: string) => v.replace(/\D/g, '');
const VAZIAS: Mencoes = { pessoas: [], prs: [], chamados: [] };

async function comentaNoBm(cardId: number, chamado: string, texto: string): Promise<void> {
  const r = await fetch('/api/bm/processo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await tokenDoLogin()}`, ...cabecalhoBm() },
    body: JSON.stringify({ acao: 'aplicar', cardId, chamado, mudancas: [{ tipo: 'comentario', texto }], confirmar: true }),
  });
  const j = (await r.json().catch(() => ({}))) as { erro?: string; resultados?: { ok: boolean; erro?: string }[] };
  if (!r.ok) throw new Error(j.erro ?? 'Não foi possível comentar no Businessmap.');
  const falha = j.resultados?.find((x) => !x.ok);
  if (falha) throw new Error(falha.erro ?? 'O Businessmap recusou o comentário.');
}

export default function ObservacoesChamado({ contexto }: { contexto: Pick<Chamado, 'numero'> }) {
  const pessoa = usePessoa();
  const chamado = digitos(contexto.numero);
  const [lista, setLista] = useState<Observacao[]>([]);
  const [texto, setTexto] = useState('');
  const [mencoes, setMencoes] = useState<Mencoes>(VAZIAS);
  const [enviaBm, setEnviaBm] = useState(true);
  const [contextos, setContextos] = useState<Chamado[]>([]);
  const [pessoas, setPessoas] = useState<PessoaCadastro[]>([]);
  const [cardId, setCardId] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const comBm = !!lerChaveBm() && cardId !== null;

  const le = useCallback(async (): Promise<Observacao[]> => {
    const snap = await getDocs(query(collection(db, COLECAO_OBSERVACOES), where('chamado', '==', chamado)));
    return snap.docs.map((d) => ({ ...(d.data() as Observacao), id: d.id })).sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1));
  }, [chamado]);

  useEffect(() => {
    le().then(setLista).catch(() => setErro('Não foi possível carregar as observações.'));
    lerChamados().then(setContextos).catch(() => undefined);
    lerPessoas().then(setPessoas).catch(() => undefined);
    lerRegistrosBm().then((r) => setCardId(r[chamado]?.cardId ?? null)).catch(() => undefined);
  }, [le, chamado]);

  const prsDisponiveis = useMemo(() => contextos.flatMap((c) => c.prs.map((p) => ({ chave: `${p.repo ?? 'banco'}#${p.numero}`, chamado: c.numero }))), [contextos]);
  const chamadosDisponiveis = useMemo(() => contextos.filter((c) => digitos(c.numero) !== chamado), [contextos, chamado]);

  const salvar = async () => {
    const problema = validaObservacao(texto);
    if (problema) return setErro(problema);
    setErro('');
    setAviso('');
    setSalvando(true);
    try {
      const agora = new Date().toISOString();
      const dados = { chamado, texto: texto.trim(), autorUid: pessoa.uid, autorNome: pessoa.nome, autorEmail: pessoa.email, criadoEm: agora, mencoes, mencionadosUids: uidsMencionados(mencoes) };
      const ref = await addDoc(collection(db, COLECAO_OBSERVACOES), dados);
      setTexto('');
      setMencoes(VAZIAS);
      if (enviaBm && comBm && cardId !== null) {
        try {
          await comentaNoBm(cardId, chamado, textoDoLaudo(dados));
          await updateDoc(doc(db, COLECAO_OBSERVACOES, ref.id), { bmEnviadoEm: new Date().toISOString() });
        } catch (e) {
          setAviso(`Observação salva, mas não foi enviada ao Businessmap: ${(e as Error).message}`);
        }
      }
      setLista(await le());
    } catch (e) {
      console.error(e);
      setErro(`Não foi possível salvar a observação (${(e as { code?: string })?.code ?? 'erro'}).`);
    } finally {
      setSalvando(false);
    }
  };

  const copiar = async (o: Observacao) => {
    try {
      await navigator.clipboard.writeText(textoDoLaudo(o));
      setAviso('Texto copiado. Cole no laudo do chamado no Relatus.');
    } catch {
      setAviso('Não foi possível copiar. Selecione o texto da observação e copie.');
    }
  };

  return (
    <section className="rel-box space-y-3" aria-label="Observações do chamado">
      <h3 className="rel-subtitle">Observações do laudo</h3>
      <p className="rel-desc">Qualquer pessoa pode registrar uma ou mais observações. Elas ficam no chamado{comBm ? ' e vão como comentário no cartão do Businessmap' : ''}; para o laudo do Relatus, use Copiar.</p>

      <label className="rel-field rel-label">
        Nova observação
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={LIMITE_TEXTO} rows={3} className="rel-input" placeholder="Ex.: aplicar a correção no cliente antes da próxima revision" />
      </label>

      <div>
        <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => setTexto((t) => (t.trim() ? t : 'O que analisei:\n\nO que falta:\n'))}>Usar modelo: o que analisei / o que falta</button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <SeletorMultiplo rotulo="Pessoas" placeholder="Buscar pessoa" opcoes={pessoas} escolhidos={mencoes.pessoas.map((p) => pessoas.find((x) => x.uid === p.uid) ?? { ...p, gitUser: '' })} chaveDe={(p) => p.uid} textoDe={(p) => p.nome} onMuda={(itens) => setMencoes((m) => ({ ...m, pessoas: itens.map(({ uid, nome, email }) => ({ uid, nome, email })) }))} />
        <SeletorMultiplo rotulo="PRs" placeholder="Buscar PR (repositório#número)" opcoes={prsDisponiveis} escolhidos={mencoes.prs.map((p) => prsDisponiveis.find((x) => x.chave === p) ?? { chave: p, chamado: '' })} chaveDe={(p) => p.chave} textoDe={(p) => (p.chamado ? `${p.chave} (${p.chamado})` : p.chave)} onMuda={(itens) => setMencoes((m) => ({ ...m, prs: itens.map((i) => i.chave) }))} />
        <SeletorMultiplo rotulo="Chamados" placeholder="Buscar chamado ou cliente" opcoes={chamadosDisponiveis} escolhidos={mencoes.chamados.map((n) => chamadosDisponiveis.find((c) => c.numero === n) ?? ({ numero: n, cliente: '', assunto: '' } as Chamado))} chaveDe={(c) => c.numero} textoDe={(c) => (c.cliente ? `${c.numero} · ${c.cliente}` : c.numero)} onMuda={(itens) => setMencoes((m) => ({ ...m, chamados: itens.map((i) => i.numero) }))} />
      </div>

      {comBm && (
        <label className="rel-label flex items-center gap-2">
          <input type="checkbox" checked={enviaBm} onChange={(e) => setEnviaBm(e.target.checked)} /> Enviar também como comentário no cartão do Businessmap
        </label>
      )}

      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {aviso && <p className="rel-notice">{aviso}</p>}
      <button type="button" className="rel-btn rel-btn-primary" disabled={salvando} onClick={() => void salvar()}>
        <MessageSquarePlus size={14} /> {salvando ? 'Salvando...' : 'Adicionar observação'}
      </button>

      <ul className="space-y-2" aria-label="Observações registradas">
        {lista.map((o) => (
          <li key={o.id} className="rel-box-flat space-y-1">
            <div className="rel-desc">{o.autorNome || o.autorEmail} · {new Date(o.criadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}{o.bmEnviadoEm ? ' · enviada ao BM' : ''}</div>
            <p className="rel-value whitespace-pre-wrap">{o.texto}</p>
            {linhasDeMencoes(o.mencoes).map((l) => <div key={l} className="rel-desc">{l}</div>)}
            <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => void copiar(o)}><ClipboardCopy size={13} /> Copiar para o laudo do Relatus</button>
          </li>
        ))}
        {!lista.length && <li className="rel-desc">Nenhuma observação ainda.</li>}
      </ul>
    </section>
  );
}
