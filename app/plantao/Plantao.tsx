'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, PhoneCall, RefreshCw, Trash2 } from 'lucide-react';
import { criaAtualizacao, excluiAtualizacao, lerEscala, mudaSituacao, observaAgenda, type Escala } from './dados';
import { SITUACOES, TIPOS, agoraEProximo, conflitosDaAgenda, semanasPorPessoa, validaAtualizacao, type Atualizacao } from './modelo';

const dia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const momento = (iso: string) => `${dia(iso)} ${iso.slice(11, 16)}`;

const VAZIA: Omit<Atualizacao, 'id'> = { cliente: '', tipo: 'banco', revisaoOrigem: '', revisaoDestino: '', inicio: '', fim: '', responsavel: '', chamado: '', status: 'agendada', observacao: '' };

export default function Plantao({ uid, hoje }: { uid: string; hoje: string }) {
  const ano = Number(hoje.slice(0, 4));
  const [escala, setEscala] = useState<Escala | null>(null);
  const [agenda, setAgenda] = useState<Atualizacao[]>([]);
  const [nova, setNova] = useState(VAZIA);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [lendo, setLendo] = useState(false);

  useEffect(() => {
    lerEscala(ano).then(setEscala).catch(() => setEscala({ plantoes: [], atualizadaEm: '', aviso: 'Não foi possível ler a escala.' }));
  }, [ano]);

  useEffect(() => observaAgenda(setAgenda, () => setErro('Não foi possível ler a agenda de atualizações.')), []);

  const atualiza = useCallback(async () => {
    setLendo(true);
    setEscala(await lerEscala(ano, true));
    setLendo(false);
  }, [ano]);

  const campo = (chave: keyof typeof VAZIA) => ({ value: nova[chave], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setNova((n) => ({ ...n, [chave]: e.target.value })) });

  const agendar = async (e: React.FormEvent) => {
    e.preventDefault();
    const problema = validaAtualizacao(nova);
    if (problema) return setErro(problema);
    setErro('');
    setSalvando(true);
    try {
      await criaAtualizacao(nova, uid);
      setNova(VAZIA);
    } catch {
      setErro('Não foi possível gravar a atualização.');
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async (a: Atualizacao) => {
    if (!window.confirm(`Excluir a atualização de ${a.cliente} em ${momento(a.inicio)}?`)) return;
    setErro('');
    try {
      await excluiAtualizacao(a.id);
    } catch {
      setErro('Não foi possível excluir a atualização.');
    }
  };

  const plantoes = escala?.plantoes ?? [];
  const { agora, proximos } = agoraEProximo(plantoes, hoje);
  const avisos = conflitosDaAgenda(agenda, plantoes);

  return (
    <>
      <section className="rel-box space-y-3" aria-label="Escala de plantão">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="rel-subtitle flex items-center gap-2"><PhoneCall size={16} /> Escala de {ano}</h2>
          <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled={lendo} onClick={() => void atualiza()}><RefreshCw size={13} /> {lendo ? 'Lendo...' : 'Ler de novo no Relatus'}</button>
        </div>
        {!escala && <p className="rel-desc">Lendo o Cronograma...</p>}
        {escala?.aviso && <p className="rel-notice rel-notice-alert">{escala.aviso}</p>}
        {escala && !plantoes.length && !escala.aviso && <p className="rel-desc">Nenhum compromisso com a palavra &quot;plantão&quot; no Cronograma deste ano.</p>}
        {plantoes.length > 0 && <>
          <p><strong>De plantão hoje:</strong> {agora.map((p) => p.nome).join(', ') || 'ninguém na escala'}{proximos.length > 0 && <> · <strong>Próximo:</strong> {proximos.map((p) => `${p.nome} em ${dia(p.inicio)}`).join(', ')}</>}</p>
          <div className="flex flex-wrap gap-1" aria-label="Semanas por pessoa">
            {semanasPorPessoa(plantoes).map((s) => <span key={s.nome} className="rel-tag">{s.nome}: {s.semanas} {s.semanas === 1 ? 'semana' : 'semanas'}</span>)}
          </div>
          <details>
            <summary className="rel-label cursor-pointer">Ver a escala completa ({plantoes.length})</summary>
            <div className="rel-table-wrap">
              <table className="w-full text-left text-sm">
                <thead><tr className="rel-desc"><th className="px-2 py-1 font-normal">Período</th><th className="px-2 py-1 font-normal">Analista</th><th className="px-2 py-1 font-normal">Equipe</th><th className="px-2 py-1 font-normal">No Cronograma</th></tr></thead>
                <tbody>
                  {plantoes.map((p, i) => <tr key={`${p.nome}-${p.inicio}-${i}`} className="border-t border-[var(--rel-line)]"><td className="px-2 py-1">{dia(p.inicio)} a {dia(p.fim)}</td><td className="px-2 py-1">{p.nome}</td><td className="px-2 py-1">{p.equipe || '—'}</td><td className="px-2 py-1">{p.descricao}</td></tr>)}
                </tbody>
              </table>
            </div>
          </details>
        </>}
      </section>

      <section className="rel-box space-y-3" aria-label="Agenda de atualizações">
        <h2 className="rel-subtitle flex items-center gap-2"><CalendarClock size={16} /> Agenda de atualizações</h2>
        <form onSubmit={(e) => void agendar(e)} className="grid gap-2 md:grid-cols-4" aria-label="Nova atualização">
          <label className="rel-field rel-label">Cliente<input className="rel-input" {...campo('cliente')} /></label>
          <label className="rel-field rel-label">Tipo<select className="rel-input" {...campo('tipo')}>{Object.entries(TIPOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label className="rel-field rel-label">Revision atual<input className="rel-input" {...campo('revisaoOrigem')} /></label>
          <label className="rel-field rel-label">Revision nova<input className="rel-input" {...campo('revisaoDestino')} /></label>
          <label className="rel-field rel-label">Início da janela<input type="datetime-local" className="rel-input" {...campo('inicio')} /></label>
          <label className="rel-field rel-label">Fim da janela<input type="datetime-local" className="rel-input" {...campo('fim')} /></label>
          <label className="rel-field rel-label">Responsável<input className="rel-input" list="plantonistas" {...campo('responsavel')} /></label>
          <label className="rel-field rel-label">Chamado<input className="rel-input" {...campo('chamado')} /></label>
          <label className="rel-field rel-label md:col-span-4">Observação<textarea rows={2} maxLength={2000} className="rel-input" placeholder="O que foi analisado, o que falta" {...campo('observacao')} /></label>
          <datalist id="plantonistas">{[...new Set(plantoes.map((p) => p.nome))].map((n) => <option key={n} value={n} />)}</datalist>
          <div className="md:col-span-4"><button type="submit" className="rel-btn rel-btn-primary rel-btn-sm" disabled={salvando}>{salvando ? 'Gravando...' : 'Agendar atualização'}</button></div>
        </form>
        {erro && <p className="rel-notice rel-notice-error">{erro}</p>}

        <ul className="space-y-2" aria-label="Atualizações agendadas">
          {agenda.map((a) => (
            <li key={a.id} className="rel-box-flat space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{a.cliente} · {TIPOS[a.tipo] ?? a.tipo}{a.revisaoDestino ? ` · ${a.revisaoOrigem || '?'} → ${a.revisaoDestino}` : ''}</strong>
                <div className="flex items-center gap-2">
                <select className="rel-input" aria-label={`Situação de ${a.cliente}`} value={a.status} onChange={(e) => void mudaSituacao(a.id, e.target.value as Atualizacao['status'], uid).catch(() => setErro('Não foi possível mudar a situação.'))}>
                  {Object.entries(SITUACOES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
                <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" aria-label={`Excluir atualização de ${a.cliente}`} onClick={() => void excluir(a)}><Trash2 size={14} /> Excluir</button>
                </div>
              </div>
              <div className="rel-desc">{momento(a.inicio)} até {momento(a.fim)} · {a.responsavel}{a.chamado ? ` · chamado ${a.chamado}` : ''}</div>
              {a.observacao && <p className="rel-value whitespace-pre-wrap">{a.observacao}</p>}
              {(avisos.get(a.id) ?? []).map((t) => <p key={t} className="rel-notice rel-notice-alert">{t}</p>)}
            </li>
          ))}
          {!agenda.length && <li className="rel-desc">Nenhuma atualização agendada.</li>}
        </ul>
      </section>
    </>
  );
}
