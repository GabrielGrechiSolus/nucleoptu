'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { useAdmin } from '../admin/useAdmin';
import { ROTULO_FAIXA, type ItemFila } from '../chamados/verificacao/classifica';
import { PERIODOS, resume, type Analise } from './analise';
import { analiseSalva, filaSalva, lerAnalise, lerFila, type PeriodoRelatorio } from './dados';
import { Barras, Variacao } from './Graficos';
import { LIMITE_ATENCAO, assuntosRepetidos, desempenhoPorPessoa, leituras, resumoSla, type ResumoSla } from './indicadores';

export type Visao = 'geral' | 'sla' | 'pessoas' | 'assuntos';

const TITULOS: Record<Visao, { titulo: string; descricao: string }> = {
  geral: { titulo: 'Visão geral', descricao: 'Como está o fluxo de chamados: o que entrou, o que saiu e onde a fila aperta.' },
  sla: { titulo: 'SLA e fechamento', descricao: 'Quanto da fila está no prazo, o que venceu e o que está parado há muito tempo.' },
  pessoas: { titulo: 'Desempenho por pessoa', descricao: 'Chamados em carteira, abertos e fechados no período, por analista.' },
  assuntos: { titulo: 'Assuntos repetidos', descricao: 'Mesmo assunto aparecendo várias vezes: sinal de causa raiz a investigar.' },
};

const data = (iso: string) => iso.split('-').reverse().join('/');
const erroDe = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível ler os dados.');

function Indicador({ valor, rotulo, extra }: { valor: React.ReactNode; rotulo: string; extra?: React.ReactNode }) {
  return (
    <div className="rel-box-flat indicador" style={{ cursor: 'default' }}>
      <strong>{valor}</strong>
      <span>{rotulo}</span>
      {extra}
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rel-box space-y-3">
      <h2 className="rel-strong">{titulo}</h2>
      {children}
    </section>
  );
}

function Geral({ analise, sla }: { analise: Analise; sla: ResumoSla | null }) {
  const r = useMemo(() => resume(analise), [analise]);
  const frases = leituras({ abertosNoPeriodo: r.abertosNoPeriodo, fechadosNoPeriodo: r.fechadosNoPeriodo, abertosAnterior: analise.anterior.abertos, fechadosAnterior: analise.anterior.fechados, semAnalista: r.semAnalista, sla });
  const saldo = r.fechadosNoPeriodo - r.abertosNoPeriodo;
  return (
    <>
      <div className="cartoes-indicadores">
        <Indicador valor={r.pendentes} rotulo="pendentes (todos os abertos)" />
        <Indicador valor={r.abertosNoPeriodo} rotulo="abertos no período" extra={<Variacao atual={r.abertosNoPeriodo} anterior={analise.anterior.abertos} menorEMelhor />} />
        <Indicador valor={r.fechadosNoPeriodo} rotulo="fechados no período" extra={<Variacao atual={r.fechadosNoPeriodo} anterior={analise.anterior.fechados} />} />
        <Indicador valor={`${saldo > 0 ? '+' : ''}${saldo}`} rotulo="saldo (fechados menos abertos)" />
        <Indicador valor={r.semAnalista} rotulo="pendentes sem analista" />
        <Indicador valor={sla?.noPrazo === null || !sla ? '—' : `${sla.noPrazo}%`} rotulo="da fila no prazo do SLA" />
      </div>
      <Secao titulo="O que os números dizem">
        <ul className="leituras">{frases.map((f) => <li key={f}>{f}</li>)}</ul>
      </Secao>
      <div className="grid gap-4 md:grid-cols-2">
        <Secao titulo="Pendentes por cliente (maiores)">
          <Barras linhas={r.porCliente.filter((c) => c.pendentes > 0).sort((a, b) => b.pendentes - a.pendentes).slice(0, 8).map((c) => ({ nome: c.nome, valor: c.pendentes }))} />
        </Secao>
        <Secao titulo="Abertos no período por cliente (maiores)">
          <Barras linhas={r.porCliente.filter((c) => c.doPeriodo > 0).sort((a, b) => b.doPeriodo - a.doPeriodo).slice(0, 8).map((c) => ({ nome: c.nome, valor: c.doPeriodo }))} />
        </Secao>
        <Secao titulo="Pendentes por modalidade">
          <Barras linhas={r.porModalidade.filter((c) => c.pendentes > 0).map((c) => ({ nome: c.nome, valor: c.pendentes }))} />
        </Secao>
        <Secao titulo="Pendentes sem analista, por fila">
          <Barras linhas={r.semAnalistaPorFila.map((c) => ({ nome: c.nome, valor: c.quantidade, tom: 'alerta' as const }))} vazio="Todos os pendentes têm analista." />
        </Secao>
      </div>
    </>
  );
}

function Sla({ itens, sla }: { itens: ItemFila[]; sla: ResumoSla }) {
  const vencidos = itens.filter((i) => i.faixa === 'vencido').sort((a, b) => (a.horas ?? 0) - (b.horas ?? 0)).slice(0, 15);
  return (
    <>
      <div className="cartoes-indicadores">
        <Indicador valor={sla.noPrazo === null ? '—' : `${sla.noPrazo}%`} rotulo="com relógio e no prazo" />
        <Indicador valor={sla.vencidos} rotulo="SLA vencido" />
        <Indicador valor={sla.ate8} rotulo="vencem em até 8 h" />
        <Indicador valor={sla.ate24} rotulo="vencem em 8 a 24 h" />
        <Indicador valor={sla.pausados} rotulo="pausados (aguardam o cliente)" />
        <Indicador valor={sla.antigos} rotulo="abertos há mais de 30 dias" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Secao titulo="Fila por faixa de SLA">
          <Barras linhas={[
            { nome: ROTULO_FAIXA.vencido, valor: sla.vencidos, tom: 'erro' },
            { nome: ROTULO_FAIXA.ate8, valor: sla.ate8, tom: 'erro' },
            { nome: ROTULO_FAIXA.ate24, valor: sla.ate24, tom: 'alerta' },
            { nome: ROTULO_FAIXA.mais24, valor: sla.mais24, tom: 'ok' },
            { nome: ROTULO_FAIXA.pausado, valor: sla.pausados },
            { nome: ROTULO_FAIXA.sem, valor: sla.semRelogio },
          ]} />
        </Secao>
        <Secao titulo="Vencidos por analista">
          <Barras linhas={sla.vencidosPorPessoa.map((c) => ({ nome: c.nome, valor: c.quantidade, tom: 'erro' as const }))} vazio="Nenhum vencido com analista." />
        </Secao>
      </div>
      <Secao titulo="Chamados vencidos (os 15 mais atrasados)">
        {vencidos.length ? (
          <table className="w-full text-sm">
            <thead><tr className="rel-desc text-left"><th className="py-1 font-normal">Chamado</th><th className="py-1 font-normal">Cliente</th><th className="py-1 font-normal">Analista</th><th className="py-1 text-right font-normal">Dias abertos</th></tr></thead>
            <tbody>
              {vencidos.map((i) => (
                <tr key={i.numero} className="border-t border-[var(--rel-line)]">
                  <td className="py-1 rel-mono">{i.numero}</td><td className="py-1">{i.cliente}</td><td className="py-1">{i.operador}</td><td className="py-1 text-right rel-mono">{i.dias ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="rel-desc">Nenhum chamado vencido.</p>}
      </Secao>
    </>
  );
}

function Pessoas({ analise }: { analise: Analise }) {
  const { linhas, fechadosEstimado } = useMemo(() => desempenhoPorPessoa(analise), [analise]);
  const maior = Math.max(1, ...linhas.map((l) => Math.max(l.fechados, l.abertosNoPeriodo)));
  const media = linhas.length ? Math.round((linhas.reduce((n, l) => n + l.fechados, 0) / linhas.length) * 10) / 10 : 0;
  return (
    <>
      {analise.restrito && <p className="rel-notice">Você vê só o seu desempenho. Quem libera os demais é um administrador, no cadastro de usuários.</p>}
      {!analise.restrito && <p className="rel-desc">Média de {media} fechados por pessoa no período.</p>}
      <Secao titulo="Fechados no período">
        <Barras maximo={maior} linhas={linhas.map((l) => ({ nome: l.nome, valor: l.fechados, tom: l.fechados >= media ? ('ok' as const) : ('alerta' as const) }))} />
        {fechadosEstimado && <p className="rel-desc">Contagem pelos chamados abertos no período que já foram fechados, pelo último operador.</p>}
      </Secao>
      <Secao titulo="Detalhe por pessoa">
        {linhas.length ? (
          <table className="w-full text-sm">
            <thead><tr className="rel-desc text-left"><th className="py-1 font-normal">Pessoa</th><th className="py-1 text-right font-normal">Em carteira</th><th className="py-1 text-right font-normal">Abertos no período</th><th className="py-1 text-right font-normal">Fechados</th><th className="py-1 text-right font-normal">Saldo</th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.nome} className="border-t border-[var(--rel-line)]">
                  <td className="py-1">{l.nome}</td><td className="py-1 text-right rel-mono">{l.emCarteira}</td><td className="py-1 text-right rel-mono">{l.abertosNoPeriodo}</td><td className="py-1 text-right rel-mono">{l.fechados}</td>
                  <td className={`py-1 text-right rel-mono ${l.saldo < 0 ? 'variacao-ruim' : ''}`}>{l.saldo > 0 ? '+' : ''}{l.saldo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="rel-desc">Nenhum dado seu no período.</p>}
      </Secao>
    </>
  );
}

function Assuntos({ analise }: { analise: Analise }) {
  const lista = useMemo(() => assuntosRepetidos(analise), [analise]);
  return (
    <>
      <p className="rel-desc">Considera os chamados abertos agora e os abertos no período. Aparece quem repete {LIMITE_ATENCAO} vezes ou mais.</p>
      {lista.length ? lista.map((a) => (
        <Secao key={a.assunto} titulo={`${a.assunto} (${a.total})`}>
          <span className={`tag-gravidade tag-${a.gravidade}`}>{a.gravidade === 'investigar' ? 'investigar a causa' : a.gravidade === 'atencao' ? 'atenção' : 'normal'}</span>
          <div className="grid gap-4 md:grid-cols-2">
            <div><div className="rel-desc mb-1">Por pessoa</div><Barras linhas={a.porPessoa.map((p) => ({ nome: p.nome, valor: p.quantidade, tom: p.quantidade >= LIMITE_ATENCAO ? ('alerta' as const) : undefined }))} /></div>
            <div><div className="rel-desc mb-1">Por cliente</div><Barras linhas={a.porCliente.slice(0, 8).map((p) => ({ nome: p.nome, valor: p.quantidade }))} /></div>
          </div>
        </Secao>
      )) : <p className="rel-box rel-desc">Nenhum assunto se repete o bastante neste período.</p>}
    </>
  );
}

export default function PaginaRelatorio({ visao }: { visao: Visao }) {
  const eu = useAdmin();
  const [periodo, setPeriodo] = useState<PeriodoRelatorio>({ tipo: 'meses', meses: 1 });
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [fila, setFila] = useState<{ itens: ItemFila[]; lidoEm: string } | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const precisaFila = visao === 'sla' || visao === 'geral';
  const liberado = eu.carregado && (eu.relatorios === 'todos' || (eu.relatorios === 'proprio' && visao === 'pessoas'));

  const carrega = useCallback(async (alvo: PeriodoRelatorio, atualizar = false) => {
    setCarregando(true);
    setErro('');
    setAnalise(analiseSalva(alvo) ?? null);
    try {
      setAnalise(await lerAnalise(alvo, atualizar));
    } catch (e) {
      setErro(erroDe(e));
    }
    if (precisaFila) {
      setFila(filaSalva() ?? null);
      try {
        setFila(await lerFila(atualizar));
      } catch (e) {
        setErro((atual) => atual || `SLA indisponível: ${erroDe(e)}`);
      }
    }
    setCarregando(false);
  }, [precisaFila]);

  useEffect(() => {
    if (liberado) void carrega(periodo);
  }, [carrega, periodo, liberado]);

  const sla = useMemo(() => (fila ? resumoSla(fila.itens) : null), [fila]);
  const aplicaDatas = () => {
    if (!de || !ate) return setErro('Informe a data inicial e a final.');
    setPeriodo({ tipo: 'livre', inicio: de, fim: ate });
  };

  if (eu.carregado && !liberado) {
    return (
      <div className="rel-page mx-auto max-w-3xl">
        <section className="rel-box"><h1 className="rel-title">Sem acesso</h1><p className="rel-desc">Você não tem acesso a este relatório. Peça a um administrador, no cadastro de usuários.</p></section>
      </div>
    );
  }

  const cabecalho = TITULOS[visao];
  return (
    <div className="rel-page mx-auto max-w-7xl space-y-4">
      <header className="rel-box flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BarChart3 className="h-6 w-6" style={{ color: 'var(--rel-primary)' }} />
          <div>
            <h1 className="rel-title" style={{ marginBottom: 0 }}>{cabecalho.titulo}</h1>
            <p className="rel-desc">{cabecalho.descricao}</p>
          </div>
        </div>
        <button type="button" onClick={() => void carrega(periodo, true)} disabled={carregando} className="rel-btn rel-btn-sm rel-btn-outline">
          <RefreshCw size={14} className={carregando ? 'animate-spin' : ''} />{carregando ? 'Lendo o Relatus...' : 'Atualizar'}
        </button>
      </header>

      {visao !== 'sla' && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="rel-tabs" role="group" aria-label="Período">
            {PERIODOS.map((p) => (
              <button key={p.meses} type="button" onClick={() => setPeriodo({ tipo: 'meses', meses: p.meses })} aria-pressed={periodo.tipo === 'meses' && periodo.meses === p.meses} className={`rel-tab ${periodo.tipo === 'meses' && periodo.meses === p.meses ? 'rel-tab-active' : ''}`}>{p.rotulo}</button>
            ))}
          </div>
          <label className="rel-label">De <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="rel-input" /></label>
          <label className="rel-label">Até <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="rel-input" /></label>
          <button type="button" onClick={aplicaDatas} className="rel-btn rel-btn-sm rel-btn-outline">Aplicar datas</button>
        </div>
      )}

      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {visao !== 'sla' && analise && <p className="rel-desc">Perfil {analise.perfil} · de {data(analise.inicio)} a {data(analise.fim)} · lido em {new Date(analise.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>}
      {analise?.avisos.map((a) => <p key={a} className="rel-notice rel-notice-alert">{a}</p>)}
      {!analise && !fila && carregando && <p className="rel-box rel-desc">Lendo os chamados no Relatus...</p>}

      {visao === 'geral' && analise && <Geral analise={analise} sla={sla} />}
      {visao === 'sla' && fila && sla && <Sla itens={fila.itens} sla={sla} />}
      {visao === 'pessoas' && analise && <Pessoas analise={analise} />}
      {visao === 'assuntos' && analise && <Assuntos analise={analise} />}
    </div>
  );
}
