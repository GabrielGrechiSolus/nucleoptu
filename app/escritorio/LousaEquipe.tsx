'use client';

import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Cookie, NotebookPen, Plus, Target, Trash2 } from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../AuthContext';
import { carregarUsuariosNucleo } from '../components/PersonalizacaoPresenca';
import { ROTULO_ESCOPO, metasDaSemana, motivoSalgadinho, observacoesAtuais, periodoDe, rotuloPeriodo, salgadinhosPendentes, semanaDe, type Escopo, type RegistroLousa } from './lousa';

type Pessoa = { uid: string; name: string; email?: string };

const ESCOPOS: Escopo[] = ['semana', 'mes', 'ano'];

export default function LousaEquipe() {
  const { user } = useAuth();
  const [registros, setRegistros] = useState<RegistroLousa[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [meta, setMeta] = useState('');
  const [salgadinhoUid, setSalgadinhoUid] = useState('');
  const [salgadinhoMotivo, setSalgadinhoMotivo] = useState('');
  const [escopo, setEscopo] = useState<Escopo>('semana');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const agora = useMemo(() => new Date(), []);

  useEffect(() => {
    if (!user) return;
    void carregarUsuariosNucleo().then(setPessoas).catch(() => setErro('Não foi possível carregar os usuários cadastrados.'));
    return onSnapshot(collection(db, 'office_celebrations'), (snap) => setRegistros(snap.docs.map((d) => ({ id: d.id, ...d.data() } as RegistroLousa))), (e) => setErro(`Não foi possível carregar a lousa (${e.code}).`));
  }, [user]);

  const autor = () => ({ criadoPor: user?.uid, criadoPorNome: user?.displayName || user?.email || 'Usuário', criadoEm: serverTimestamp() });

  const grava = async (acao: () => Promise<unknown>, falha: string) => {
    setSalvando(true);
    setErro('');
    try {
      await acao();
      return true;
    } catch (e) {
      setErro(`${falha} (${(e as { code?: string }).code || 'Firestore'}).`);
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const adicionaMeta = async () => {
    if (await grava(() => addDoc(collection(db, 'office_celebrations'), { tipo: 'meta-semana', texto: meta.trim(), semana: semanaDe(new Date()), concluida: false, ...autor() }), 'Não foi possível escrever a meta')) setMeta('');
  };

  const adicionaSalgadinho = async () => {
    const pessoa = pessoas.find((p) => p.uid === salgadinhoUid);
    if (!pessoa) return;
    if (await grava(() => addDoc(collection(db, 'office_celebrations'), { tipo: 'salgadinho', texto: salgadinhoMotivo.trim(), participanteUid: pessoa.uid, participanteNome: pessoa.name || pessoa.email || 'Pessoa', salgadoPago: false, ...autor() }), 'Não foi possível registrar o salgadinho')) {
      setSalgadinhoUid('');
      setSalgadinhoMotivo('');
    }
  };

  const adicionaObservacao = async () => {
    if (await grava(() => addDoc(collection(db, 'office_celebrations'), { tipo: 'observacao', texto: observacao.trim(), escopo, periodo: periodoDe(escopo, new Date()), ...autor() }), 'Não foi possível escrever a observação')) setObservacao('');
  };

  const altera = (r: RegistroLousa, patch: Record<string, unknown>) => grava(() => updateDoc(doc(db, 'office_celebrations', r.id), patch), 'Não foi possível atualizar a lousa');
  const apaga = (r: RegistroLousa) => grava(() => deleteDoc(doc(db, 'office_celebrations', r.id)), 'Não foi possível apagar da lousa');
  const podeApagar = (r: RegistroLousa) => r.criadoPor === user?.uid;

  const metas = metasDaSemana(registros, agora);
  const pendentes = salgadinhosPendentes(registros, agora);
  const observacoes = observacoesAtuais(registros, escopo, agora);

  return (
    <section className="office-chalkboard-frame" aria-labelledby="lousa-titulo">
      <div className="office-chalkboard">
        <header className="office-chalkboard-head">
          <div>
            <h2 id="lousa-titulo"><NotebookPen size={21} /> Lousa da equipe</h2>
            <p>Metas da semana, salgadinhos pendentes e observações do período.</p>
          </div>
        </header>
        {erro && <p className="office-chalk-error" role="alert">{erro}</p>}
        <div className="office-chalk-columns">
          <section className="office-chalk-group" aria-label="Metas da semana">
            <h3><Target size={16} />Metas da {rotuloPeriodo('semana', semanaDe(agora))}<span>{metas.length}</span></h3>
            {!metas.length && <p className="office-chalk-empty">Nenhuma meta para esta semana.</p>}
            {metas.map((r) => (
              <article key={r.id} className={`office-chalk-record ${r.concluida ? 'is-done' : ''}`}>
                <label className="office-chalk-check">
                  <input type="checkbox" checked={!!r.concluida} onChange={(e) => void altera(r, { concluida: e.target.checked })} aria-label={`Meta cumprida: ${r.texto}`} />
                  <span>{r.texto}</span>
                </label>
                {podeApagar(r) && <button type="button" className="office-chalk-remove" aria-label={`Apagar a meta ${r.texto}`} onClick={() => void apaga(r)}><Trash2 size={13} /></button>}
              </article>
            ))}
            <div className="office-chalk-input-row">
              <input aria-label="Nova meta da semana" placeholder="Nova meta da semana" maxLength={300} value={meta} onChange={(e) => setMeta(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && meta.trim() && void adicionaMeta()} />
              <button type="button" disabled={salvando || !meta.trim()} onClick={() => void adicionaMeta()}><Plus size={14} /> Meta</button>
            </div>
          </section>

          <section className="office-chalk-group" aria-label="Salgadinho pendente">
            <h3><Cookie size={16} />Salgadinho pendente<span>{pendentes.length}</span></h3>
            {!pendentes.length && <p className="office-chalk-empty">Ninguém devendo salgadinho.</p>}
            {pendentes.map((r) => (
              <article key={r.id} className="office-chalk-record">
                <h4>{r.participanteNome || 'Equipe'}</h4>
                <p>{motivoSalgadinho(r)}</p>
                <button type="button" className="office-chalk-action" onClick={() => void altera(r, { salgadoPago: true, pagoPor: user?.displayName || user?.email || 'Usuário', pagoEm: new Date().toISOString() })}><Check size={14} /> Marcar pago</button>
              </article>
            ))}
            <div className="office-chalk-input-row">
              <select aria-label="Quem deve o salgadinho" value={salgadinhoUid} onChange={(e) => setSalgadinhoUid(e.target.value)}>
                <option value="">Quem deve?</option>
                {pessoas.map((p) => <option key={p.uid} value={p.uid}>{p.name || p.email}</option>)}
              </select>
              <input aria-label="Motivo do salgadinho" placeholder="Motivo" maxLength={200} value={salgadinhoMotivo} onChange={(e) => setSalgadinhoMotivo(e.target.value)} />
              <button type="button" disabled={salvando || !salgadinhoUid} onClick={() => void adicionaSalgadinho()}><Plus size={14} /> Pendente</button>
            </div>
          </section>

          <section className="office-chalk-group" aria-label="Observações">
            <h3><NotebookPen size={16} />Observações<span>{observacoes.length}</span></h3>
            <div className="office-chalk-tabs" role="group" aria-label="Período das observações">
              {ESCOPOS.map((e) => <button key={e} type="button" aria-pressed={escopo === e} className={escopo === e ? 'is-active' : ''} onClick={() => setEscopo(e)}>{ROTULO_ESCOPO[e]}</button>)}
            </div>
            <p className="office-chalk-empty">{rotuloPeriodo(escopo, periodoDe(escopo, agora))}</p>
            {observacoes.map((r) => (
              <article key={r.id} className="office-chalk-record">
                <p>{r.texto}</p>
                <small>{r.criadoPorNome}</small>
                {podeApagar(r) && <button type="button" className="office-chalk-remove" aria-label="Apagar a observação" onClick={() => void apaga(r)}><Trash2 size={13} /></button>}
              </article>
            ))}
            <div className="office-chalk-input-row">
              <input aria-label="Nova observação" placeholder={`Observação da ${ROTULO_ESCOPO[escopo].toLowerCase()}`} maxLength={500} value={observacao} onChange={(e) => setObservacao(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && observacao.trim() && void adicionaObservacao()} />
              <button type="button" disabled={salvando || !observacao.trim()} onClick={() => void adicionaObservacao()}><Plus size={14} /> Anotar</button>
            </div>
          </section>
        </div>
        <footer className="office-chalkboard-foot">Lousa digital do escritório <span>✦ Atualizada em tempo real</span></footer>
      </div>
    </section>
  );
}
