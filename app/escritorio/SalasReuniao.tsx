'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, ExternalLink, FolderOpen, MessageCircle, Plus, Trash2, Users } from 'lucide-react';
import { Rosto, corDe, nomeDe, type Pessoa } from './comum';
import { urlSegura } from './url';
import { DIAS_SEMANA, descreveReuniao, emAndamento, proximaOcorrencia, salaDaReuniao, type ReuniaoProgramada } from './planta';

export type SalaAberta = { id: string; anfitriaoNome: string; membros: string[]; criadaEm?: { toDate?: () => Date } };

interface Props {
  programadas: ReuniaoProgramada[];
  abertas: SalaAberta[];
  pessoas: Pessoa[];
  meuUid?: string;
  configurando: boolean;
  salvando: boolean;
  finalizadas?: Record<string, string>;
  onEntrar: (salaId: string, nome: string) => void;
  onSalvar: (reunioes: ReuniaoProgramada[]) => void;
}

const VAZIA = { nome: '', dias: [] as number[], datas: '', inicio: '09:00', fim: '10:00', link: '', gravacoes: '' };

function Mesa({ membros }: { membros: Pessoa[] }) {
  return (
    <div className="reuniao-mesa" aria-hidden="true">
      <span className="reuniao-tampo" />
      {Array.from({ length: 8 }, (_, i) => {
        const p = membros[i];
        return <span key={i} className={`reuniao-cadeira is-${i}`} style={p ? { borderColor: corDe(p) } : undefined}>{p && <Rosto pessoa={p} />}</span>;
      })}
    </div>
  );
}

export default function SalasReuniao({ programadas, abertas, pessoas, meuUid, configurando, salvando, finalizadas = {}, onEntrar, onSalvar }: Props) {
  const [agora, setAgora] = useState(() => new Date());
  const [nova, setNova] = useState(VAZIA);

  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const membrosDe = (id: string) => (abertas.find((s) => s.id === id)?.membros ?? []).map((uid) => pessoas.find((p) => p.uid === uid)).filter((p): p is Pessoa => !!p);
  const avulsas = abertas.filter((s) => !s.id.startsWith('reuniao-'));
  const datas = nova.datas.split(/[\s,;]+/).map((d) => d.split('/').reverse().join('-')).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const linkOk = (v: string) => !v.trim() || !!urlSegura(v);
  const valida = nova.nome.trim() && (nova.dias.length || datas.length) && nova.inicio < nova.fim && linkOk(nova.link) && linkOk(nova.gravacoes);
  const atualiza = (id: string, campo: 'link' | 'gravacoes', valor: string) => {
    if (!linkOk(valor)) return;
    onSalvar(programadas.map((x) => (x.id === id ? { ...x, [campo]: urlSegura(valor) } : x)));
  };

  const adiciona = () => {
    if (!valida) return;
    onSalvar([...programadas, { id: String(Date.now()), nome: nova.nome.trim(), dias: nova.dias, datas, inicio: nova.inicio, fim: nova.fim, link: urlSegura(nova.link), gravacoes: urlSegura(nova.gravacoes) }]);
    setNova(VAZIA);
  };

  return (
    <div className="space-y-3">
      <div className="reuniao-salas">
        {programadas.map((r) => {
          const sala = salaDaReuniao(r, agora);
          const fim = finalizadas[sala];
          const ativa = emAndamento(r, agora) && !fim;
          const membros = ativa ? membrosDe(sala) : [];
          const proxima = proximaOcorrencia(r, agora);
          return (
            <article key={r.id} className={`reuniao-sala ${ativa ? 'is-ativa' : ''}`}>
              <Mesa membros={membros} />
              <div className="reuniao-info">
                <strong>{r.nome}</strong>
                <span>{descreveReuniao(r)}</span>
                <span className={ativa ? 'reuniao-agora' : ''}>{ativa ? `Em andamento · ${membros.length} na sala` : proxima ? `Próxima: ${proxima.toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : 'Sem próximas datas'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {r.link && <a className="rel-btn rel-btn-outline rel-btn-sm" href={r.link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Link da reunião</a>}
                {r.gravacoes && <a className="rel-btn rel-btn-ghost rel-btn-sm" href={r.gravacoes} target="_blank" rel="noreferrer"><FolderOpen size={14} /> Gravações</a>}
              </div>
              {configurando && (
                <div className="grid w-full gap-1">
                  <input className="rel-input" aria-label={`Link da reunião ${r.nome}`} defaultValue={r.link} placeholder="Link da reunião (https://...)" onBlur={(e) => { if (e.target.value.trim() !== r.link) atualiza(r.id, 'link', e.target.value); }} />
                  <input className="rel-input" aria-label={`Link das gravações ${r.nome}`} defaultValue={r.gravacoes} placeholder="Link da pasta de gravações (https://...)" onBlur={(e) => { if (e.target.value.trim() !== r.gravacoes) atualiza(r.id, 'gravacoes', e.target.value); }} />
                </div>
              )}
              {fim === 'encerrada' && emAndamento(r, agora) && <a className="rel-btn rel-btn-outline rel-btn-sm" href={`/chat?sala=${encodeURIComponent(sala)}`}>Encerrada · ver sala</a>}
              {ativa && <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" onClick={() => onEntrar(sala, r.nome)}><MessageCircle size={15} />{membros.some((p) => p.uid === meuUid) ? 'Voltar à sala' : 'Entrar'}</button>}
              {configurando && <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" disabled={salvando} onClick={() => onSalvar(programadas.filter((x) => x.id !== r.id))} aria-label={`Remover a reunião ${r.nome}`}><Trash2 size={14} /></button>}
            </article>
          );
        })}
        {avulsas.map((s) => {
          const membros = membrosDe(s.id);
          return (
            <article key={s.id} className="reuniao-sala is-ativa">
              <Mesa membros={membros} />
              <div className="reuniao-info">
                <strong>Reunião chamada por {s.anfitriaoNome}</strong>
                <span className="reuniao-agora">{membros.length} na sala{s.criadaEm?.toDate ? ` · desde ${s.criadaEm.toDate().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
                <span>{membros.map(nomeDe).join(', ')}</span>
              </div>
              <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" onClick={() => onEntrar(s.id, '')}><MessageCircle size={15} />{s.membros.includes(meuUid || '') ? 'Voltar à sala' : 'Entrar'}</button>
            </article>
          );
        })}
        {!programadas.length && !avulsas.length && <p className="office-zone-empty"><Users size={18} /> Nenhuma reunião programada. Configure os horários em “Configurar escritório”.</p>}
      </div>
      {configurando && (
        <fieldset className="reuniao-form">
          <legend><CalendarClock size={15} /> Nova reunião programada</legend>
          <input className="rel-input" aria-label="Nome da reunião" placeholder="Ex.: Daily do Núcleo" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} />
          <div className="reuniao-dias" role="group" aria-label="Dias da semana">
            {DIAS_SEMANA.map((d, i) => (
              <label key={d}><input type="checkbox" checked={nova.dias.includes(i)} onChange={(e) => setNova({ ...nova, dias: e.target.checked ? [...nova.dias, i] : nova.dias.filter((x) => x !== i) })} />{d}</label>
            ))}
          </div>
          <input className="rel-input" aria-label="Datas avulsas" placeholder="Datas avulsas (dd/mm/aaaa, separadas por vírgula)" value={nova.datas} onChange={(e) => setNova({ ...nova, datas: e.target.value })} />
          <label className="rel-label">Início <input type="time" className="rel-input" value={nova.inicio} onChange={(e) => setNova({ ...nova, inicio: e.target.value })} /></label>
          <label className="rel-label">Fim <input type="time" className="rel-input" value={nova.fim} onChange={(e) => setNova({ ...nova, fim: e.target.value })} /></label>
          <input className="rel-input" aria-label="Link da reunião" placeholder="Link da reunião (https://...)" value={nova.link} onChange={(e) => setNova({ ...nova, link: e.target.value })} />
          <input className="rel-input" aria-label="Link das gravações" placeholder="Link da pasta de gravações (https://...)" value={nova.gravacoes} onChange={(e) => setNova({ ...nova, gravacoes: e.target.value })} />
          {(!linkOk(nova.link) || !linkOk(nova.gravacoes)) && <p className="rel-notice rel-notice-error">Os links precisam começar com https://</p>}
          <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" disabled={salvando || !valida} onClick={adiciona}><Plus size={14} /> Programar</button>
        </fieldset>
      )}
    </div>
  );
}
