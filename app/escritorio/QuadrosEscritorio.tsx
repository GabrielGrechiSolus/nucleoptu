'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { CalendarClock, Coffee, Headset } from 'lucide-react';
import { db } from '../../firebase';
import { lerFila } from '../relatorios/dados';
import { mesmaPessoa } from '../relatorios/acesso';
import type { ItemFila } from '../chamados/verificacao/classifica';
import { Avatar, ativo, chamadoRelatus, nomeDe, type Pessoa } from './comum';
import { COLECAO_COPA, LIMITE_COPA_MIN, MARGEM_COPA_MIN, minutosDesde, situacaoCopa } from './copa';
import { emAndamento, salaDaReuniao, type ReuniaoProgramada } from './planta';
import type { SalaAberta } from './SalasReuniao';

export type RegistroCopa = { id: string; uid: string; nome: string; inicioMs: number; fim: unknown; minutos?: number; excedeu?: boolean };

const COR_COPA = { 'no-tempo': 'rel-tag-ok', 'na-margem': 'rel-tag-alert', passou: 'rel-tag-error' } as const;
const ROTULO_COPA = { 'no-tempo': 'no tempo', 'na-margem': 'na margem', passou: 'passou do tempo' } as const;
const EM_ATENDIMENTO = /atendimento|andamento/i;

function Quadro({ titulo, icone, children }: { titulo: string; icone: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--rel-line)] bg-[var(--rel-surface)] p-4">
      <h3 className="mb-3 flex items-center gap-2 font-semibold">{icone}{titulo}</h3>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

const Vazio = ({ texto }: { texto: string }) => <p className="rel-desc">{texto}</p>;

export default function QuadrosEscritorio({ pessoas, programadas, abertas, podeFila, onEntrar }: { pessoas: Pessoa[]; programadas: ReuniaoProgramada[]; abertas: SalaAberta[]; podeFila: boolean; onEntrar: (id: string, nome: string) => void }) {
  const [registros, setRegistros] = useState<RegistroCopa[]>([]);
  const [fila, setFila] = useState<ItemFila[]>([]);
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    const dia = new Date().toLocaleDateString('en-CA');
    const para = onSnapshot(query(collection(db, COLECAO_COPA), where('dia', '==', dia)), (s) => setRegistros(s.docs.map((d) => ({ id: d.id, ...d.data() } as RegistroCopa))), () => undefined);
    const relogio = window.setInterval(() => setAgora(Date.now()), 30_000);
    return () => { para(); window.clearInterval(relogio); };
  }, []);

  useEffect(() => {
    if (!podeFila) return;
    lerFila().then((r) => setFila(r.itens)).catch(() => undefined);
  }, [podeFila]);

  const naCopa = registros.filter((r) => r.fim === null).map((r) => ({ ...r, minutos: minutosDesde(r.inicioMs, agora) })).sort((a, b) => b.minutos - a.minutos);
  const excedidos = registros.filter((r) => r.fim !== null && r.excedeu);
  const ativos = pessoas.filter(ativo);
  const noRelatus = (p: Pessoa) => fila.filter((i) => EM_ATENDIMENTO.test(i.status) && mesmaPessoa(i.operador, nomeDe(p), p.email));
  const reunioes = [
    ...programadas.filter((r) => emAndamento(r, new Date(agora))).map((r) => ({ id: salaDaReuniao(r, new Date(agora)), nome: r.nome, ate: r.fim })),
    ...abertas.filter((s) => !s.id.startsWith('reuniao-')).map((s) => ({ id: s.id, nome: `Sala de ${s.anfitriaoNome}`, ate: '' })),
  ];
  const membros = (id: string) => abertas.find((s) => s.id === id)?.membros.map((uid) => pessoas.find((p) => p.uid === uid)).filter((p): p is Pessoa => !!p) ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Quadro titulo="Copa" icone={<Coffee size={17} />}>
        <p className="rel-desc">Tempo por pessoa: {LIMITE_COPA_MIN} min, com {MARGEM_COPA_MIN} min de margem.</p>
        {naCopa.length ? naCopa.map((r) => {
          const s = situacaoCopa(r.minutos);
          return <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--rel-line)] px-3 py-2"><span className="truncate text-sm font-medium">{r.nome}</span><span className={`rel-tag ${COR_COPA[s]}`}>{r.minutos} min · {ROTULO_COPA[s]}</span></div>;
        }) : <Vazio texto="Ninguém na copa agora." />}
        {excedidos.length > 0 && <div className="mt-1 border-t border-[var(--rel-line)] pt-2"><span className="rel-label">Passaram do tempo hoje</span>{excedidos.map((r) => <p key={r.id} className="text-sm">{r.nome} · {r.minutos} min</p>)}</div>}
      </Quadro>
      <Quadro titulo="Chamados agora" icone={<Headset size={17} />}>
        {ativos.length ? ativos.map((p) => {
          const consulta = chamadoRelatus(p);
          const atendendo = noRelatus(p);
          const standby = p.status === 'pausa';
          return (
            <div key={p.uid} className="flex items-start gap-2 rounded-lg border border-[var(--rel-line)] px-3 py-2">
              <Avatar pessoa={p} tamanho="h-7 w-7" />
              <div className="min-w-0 flex-1 text-sm">
                <strong className="block truncate">{nomeDe(p)}</strong>
                {consulta && <a href={consulta.url} target="_blank" rel="noreferrer" className="rel-link block truncate">{consulta.titulo}</a>}
                {atendendo.map((i) => <span key={i.numero} className="block truncate text-[var(--rel-muted)]">{i.numero} · {i.status}</span>)}
                {!consulta && !atendendo.length && <span className="text-[var(--rel-muted)]">Sem chamado aberto</span>}
              </div>
              {standby && (consulta || atendendo.length > 0) && <span className="rel-tag rel-tag-alert">Em standby</span>}
            </div>
          );
        }) : <Vazio texto="Ninguém com presença recente." />}
      </Quadro>
      <Quadro titulo="Reuniões" icone={<CalendarClock size={17} />}>
        {reunioes.length ? reunioes.map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-lg border border-[var(--rel-line)] px-3 py-2">
            <div className="min-w-0 flex-1 text-sm"><strong className="block truncate">{r.nome}</strong><span className="text-[var(--rel-muted)]">{r.ate ? `até ${r.ate}` : 'aberta'}</span></div>
            <div className="flex -space-x-2">{membros(r.id).slice(0, 5).map((p) => <Avatar key={p.uid} pessoa={p} tamanho="h-6 w-6" />)}</div>
            <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" onClick={() => onEntrar(r.id, r.nome)}>Entrar</button>
          </div>
        )) : <Vazio texto="Nenhuma reunião acontecendo agora." />}
      </Quadro>
    </div>
  );
}
