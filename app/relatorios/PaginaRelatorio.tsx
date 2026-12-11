'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { useAdmin } from '../admin/useAdmin';
import { ROTULO_FAIXA, type ItemFila } from '../chamados/verificacao/classifica';
import { resume, type Analise } from './analise';
import { useAuth } from '../AuthContext';
import { analiseSalva, filaSalva, gravaMetas, lerAnalise, lerFila, lerHistorico, lerMetas, type PeriodoRelatorio } from './dados';
import { Barras, Tendencia, Variacao } from './Graficos';
import { baixaCsv, paraCsv } from './csv';
import { METAS_VAZIAS, avaliaEquipe, avaliaPessoas, metaDaPessoa, type Metas, type PontoMensal } from './metas';
import { LIMITE_ATENCAO, assuntosRepetidos, desempenhoPorPessoa, leituras, resumoSla, tempoESlaPorPessoa, type ResumoSla } from './indicadores';

export type Visao = 'geral' | 'sla' | 'pessoas' | 'assuntos' | 'metas';

const TITULOS: Record<Visao, { titulo: string; descricao: string }> = {
  geral: { titulo: 'Visão geral', descricao: 'Como está o fluxo de chamados: o que entrou, o que saiu e onde a fila aperta.' },
  sla: { titulo: 'SLA e fechamento', descricao: 'Quanto da fila está no prazo, o que venceu e o que está parado há muito tempo.' },
  pessoas: { titulo: 'Desempenho por pessoa', descricao: 'Pendentes, fechados no período, tempo médio de atendimento (TMA) e SLA, por analista.' },
  metas: { titulo: 'Metas', descricao: 'Metas batidas por pessoa e pela equipe no período, e a evolução mês a mês.' },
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

function Historico({ pontos, carregando, progresso, onCarregar }: { pontos: PontoMensal[] | null; carregando: boolean; progresso: string; onCarregar: () => void }) {
  return (
    <Secao titulo="Abertos e fechados nos últimos 6 meses">
      {pontos ? <Tendencia pontos={pontos} /> : <p className="rel-desc">Lê um mês por vez no Relatus e guarda no navegador.</p>}
      <button type="button" className="rel-btn rel-btn-sm rel-btn-outline" disabled={carregando} onClick={onCarregar}>{carregando ? progresso || 'Lendo...' : pontos ? 'Atualizar histórico' : 'Carregar histórico'}</button>
    </Secao>
  );
}

function useHistorico() {
  const [pontos, setPontos] = useState<PontoMensal[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [progresso, setProgresso] = useState('');
  const [erro, setErro] = useState('');
  const carregar = async () => {
    setCarregando(true);
    setErro('');
    try {
      setPontos(await lerHistorico(hoje(), 6, (feito, total) => setProgresso(`Lendo mês ${feito} de ${total}...`)));
    } catch (e) {
      setErro(erroDe(e));
    }
    setCarregando(false);
  };
  return { pontos, carregando, progresso, erro, carregar };
}

function Geral({ analise, sla }: { analise: Analise; sla: ResumoSla | null }) {
  const historico = useHistorico();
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
      {historico.erro && <p className="rel-notice rel-notice-error">{historico.erro}</p>}
      <Historico pontos={historico.pontos} carregando={historico.carregando} progresso={historico.progresso} onCarregar={() => void historico.carregar()} />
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

function Pessoas({ analise, itens }: { analise: Analise; itens: ItemFila[] | null }) {
  const { linhas, fechadosEstimado, fechadosForaDoRelatorio } = useMemo(() => desempenhoPorPessoa(analise), [analise]);
  const extra = useMemo(() => tempoESlaPorPessoa(analise, itens ?? []), [analise, itens]);
  const semTma = linhas.every((l) => !extra.get(l.nome)?.medidos);
  const padrinho = (n: string) => analise.padrinhos?.find((p) => p.nome === n);
  const tma = (n: string) => padrinho(n)?.tma || (extra.get(n)?.tmaDias != null ? `${extra.get(n)?.tmaDias} d` : null);
  const prazo = (n: string) => (itens ? extra.get(n)?.noPrazo ?? null : null);
  const venc = (n: string) => extra.get(n)?.vencidos ?? 0;
  const pendentes = linhas.reduce((n, l) => n + l.emCarteira, 0);
  const fechadosTotal = linhas.reduce((n, l) => n + l.fechados, 0) + fechadosForaDoRelatorio;
  const maior = Math.max(1, ...linhas.map((l) => Math.max(l.fechados, l.abertosNoPeriodo)));
  const media = linhas.length ? Math.round((linhas.reduce((n, l) => n + l.fechados, 0) / linhas.length) * 10) / 10 : 0;
  return (
    <>
      {analise.restrito && <p className="rel-notice">Você vê só o seu desempenho. Quem libera os demais é um administrador, no cadastro de usuários.</p>}
      <div className="rel-grid rel-grid-s3">
        <Indicador valor={String(fechadosTotal)} rotulo="fechados no período" />
        <Indicador valor={String(pendentes)} rotulo="pendentes agora" />
        <Indicador valor={String(linhas.reduce((n, l) => n + venc(l.nome), 0))} rotulo="com SLA vencido" />
      </div>
      {fechadosEstimado && <p className="rel-notice rel-notice-alert">O Relatus não liberou o relatório Acompanhamento padrinhos (o mesmo de Estatísticas de atendimentos) para esta conta. Os fechados abaixo são uma estimativa pelos chamados abertos no período e não batem com o Relatus.</p>}
      {fechadosForaDoRelatorio > 0 && <p className="rel-notice rel-notice-alert">O total de fechados do Relatus é {analise.fechadosNoPeriodo}, mas o relatório por analista soma {fechadosTotal - fechadosForaDoRelatorio}. Os {fechadosForaDoRelatorio} restantes foram fechados por quem não aparece nesse relatório (por exemplo, quem saiu da equipe) e não entram nas linhas por pessoa.</p>}
      {!analise.restrito && <p className="rel-desc">Média de {media} fechados por pessoa no período.</p>}
      {analise.padrinhos && analise.padrinhos.length > 0 && (
        <Secao titulo="Estatísticas de atendimentos (Relatus)">
          <table className="w-full text-sm">
            <thead><tr className="rel-desc text-left"><th className="py-1 font-normal">Pessoa</th><th className="py-1 text-right font-normal">Dias na Solus</th><th className="py-1 text-right font-normal">Coeficiente</th><th className="py-1 text-right font-normal">Finalizadas</th><th className="py-1 text-right font-normal">TMA</th><th className="py-1 text-right font-normal">Estourados</th><th className="py-1 text-right font-normal">Encaminhados</th><th className="py-1 text-right font-normal">Devolvidos</th><th className="py-1 text-right font-normal">% pendente cliente</th></tr></thead>
            <tbody>
              {analise.padrinhos.map((p) => (
                <tr key={p.nome} className="border-t border-[var(--rel-line)]">
                  <td className="py-1">{p.nome}</td><td className="py-1 text-right rel-mono">{p.diasSolus}</td><td className="py-1 text-right rel-mono">{p.coeficiente || '—'}</td><td className="py-1 text-right rel-mono">{p.fechados}</td><td className="py-1 text-right rel-mono">{p.tma || '—'}</td><td className="py-1 text-right rel-mono">{p.estourados}</td><td className="py-1 text-right rel-mono">{p.encaminhados}</td><td className="py-1 text-right rel-mono">{p.devolvidos}</td><td className="py-1 text-right rel-mono">{p.pendenteCliente || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Secao>
      )}
      <Secao titulo="Fechados no período">
        <Barras maximo={maior} linhas={linhas.map((l) => ({ nome: l.nome, valor: l.fechados, tom: l.fechados >= media ? ('ok' as const) : ('alerta' as const) }))} />
        {fechadosEstimado && <p className="rel-desc">Contagem pelos chamados abertos no período que já foram fechados, pelo último operador.</p>}
      </Secao>
      <Secao titulo="Detalhe por pessoa">
        <button type="button" className="rel-btn rel-btn-sm rel-btn-outline" onClick={() => baixaCsv(`desempenho-${analise.inicio}-a-${analise.fim}.csv`, paraCsv(['Pessoa', 'Pendentes', 'Abertos no período', 'Fechados no período', 'Saldo', 'TMA (dias)', 'SLA no prazo (%)', 'SLA vencido'], linhas.map((l) => [l.nome, l.emCarteira, l.abertosNoPeriodo, l.fechados, l.saldo, tma(l.nome) ?? '', prazo(l.nome) ?? '', venc(l.nome)])))}>Exportar planilha (CSV)</button>
        {linhas.length ? (
          <table className="w-full text-sm">
            <thead><tr className="rel-desc text-left"><th className="py-1 font-normal">Pessoa</th><th className="py-1 text-right font-normal">Pendentes</th><th className="py-1 text-right font-normal">Abertos no período</th><th className="py-1 text-right font-normal">Fechados no período</th><th className="py-1 text-right font-normal">Saldo</th><th className="py-1 text-right font-normal" title="Tempo médio entre a abertura e o fechamento dos chamados abertos no período e já fechados">TMA</th><th className="py-1 text-right font-normal">SLA no prazo</th><th className="py-1 text-right font-normal">SLA vencido</th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.nome} className="border-t border-[var(--rel-line)]">
                  <td className="py-1">{l.nome}</td><td className="py-1 text-right rel-mono">{l.emCarteira}</td><td className="py-1 text-right rel-mono">{l.abertosNoPeriodo}</td><td className="py-1 text-right rel-mono">{l.fechados}</td>
                  <td className={`py-1 text-right rel-mono ${l.saldo < 0 ? 'variacao-ruim' : ''}`}>{l.saldo > 0 ? '+' : ''}{l.saldo}</td>
                  <td className="py-1 text-right rel-mono">{tma(l.nome) ?? '—'}</td>
                  <td className="py-1 text-right rel-mono">{prazo(l.nome) === null ? '—' : `${prazo(l.nome)}%`}</td>
                  <td className={`py-1 text-right rel-mono ${venc(l.nome) ? 'variacao-ruim' : ''}`}>{venc(l.nome)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="rel-desc">Nenhum dado seu no período.</p>}
        {!analise.padrinhos && semTma && linhas.length > 0 && <p className="rel-desc">O Relatus não devolveu a data de fechamento na listagem; o TMA fica sem valor.</p>}
        {!itens && <p className="rel-desc">SLA por pessoa indisponível: a fila do Relatus não foi lida.</p>}
      </Secao>
    </>
  );
}

function MetasVisao({ analise, sla }: { analise: Analise; sla: ResumoSla | null }) {
  const { user } = useAuth();
  const eu = useAdmin();
  const historico = useHistorico();
  const [metas, setMetas] = useState<Metas>(METAS_VAZIAS);
  const [form, setForm] = useState({ pessoa: '', equipe: '', sla: '' });
  const [aviso, setAviso] = useState('');
  const { linhas } = useMemo(() => desempenhoPorPessoa(analise), [analise]);
  const r = useMemo(() => resume(analise), [analise]);

  useEffect(() => {
    lerMetas().then((m) => {
      setMetas(m);
      setForm({ pessoa: m.fechadosPorPessoa ? String(m.fechadosPorPessoa) : '', equipe: m.fechadosEquipe ? String(m.fechadosEquipe) : '', sla: m.slaMinimo ? String(m.slaMinimo) : '' });
    }).catch(() => setAviso('Não foi possível ler as metas.'));
  }, []);

  const salvar = async () => {
    const novas: Metas = { ...metas, fechadosPorPessoa: Number(form.pessoa) || 0, fechadosEquipe: Number(form.equipe) || 0, slaMinimo: Number(form.sla) || 0 };
    try {
      await gravaMetas(novas, user?.email ?? '');
      setMetas(novas);
      setAviso('Metas salvas.');
    } catch {
      setAviso('Não foi possível salvar as metas. Confira a permissão do administrador no Firestore.');
    }
  };

  const avaliadas = avaliaPessoas(linhas, metas);
  const equipe = avaliaEquipe(r.fechadosNoPeriodo, sla?.noPrazo ?? null, metas);
  const batidas = avaliadas.filter((a) => a.batida).length;
  return (
    <>
      <div className="cartoes-indicadores">
        <Indicador valor={`${batidas} de ${avaliadas.length}`} rotulo="pessoas com a meta batida" />
        <Indicador valor={equipe.meta ? `${equipe.fechados}/${equipe.meta}` : '—'} rotulo={equipe.batida ? 'meta da equipe batida' : 'fechados na meta da equipe'} />
        <Indicador valor={equipe.slaBatido === null ? '—' : `${equipe.noPrazo}%`} rotulo={equipe.slaBatido === null ? 'SLA (defina o mínimo ou leia a fila)' : equipe.slaBatido ? `SLA acima do mínimo de ${equipe.slaMinimo}%` : `SLA abaixo do mínimo de ${equipe.slaMinimo}%`} />
      </div>
      <Secao titulo="Fechados contra a meta, por pessoa">
        <Barras maximo={Math.max(100, ...avaliadas.map((a) => a.percentual))} linhas={avaliadas.map((a) => ({ nome: a.nome, valor: a.percentual, rotulo: `${a.fechados}/${a.meta}`, tom: a.batida ? ('ok' as const) : a.percentual >= 70 ? ('alerta' as const) : ('erro' as const) }))} vazio="Defina uma meta para ver o resultado." />
      </Secao>
      <Historico pontos={historico.pontos} carregando={historico.carregando} progresso={historico.progresso} onCarregar={() => void historico.carregar()} />
      {eu.admin ? (
        <Secao titulo="Definir metas (administrador)">
          <p className="rel-desc">As metas valem para o período escolhido acima: fechados no período. Deixe em branco para não ter meta.</p>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="rel-field rel-label">Fechados por pessoa<input type="number" min={0} value={form.pessoa} onChange={(e) => setForm({ ...form, pessoa: e.target.value })} className="rel-input" /></label>
            <label className="rel-field rel-label">Fechados pela equipe<input type="number" min={0} value={form.equipe} onChange={(e) => setForm({ ...form, equipe: e.target.value })} className="rel-input" /></label>
            <label className="rel-field rel-label">SLA mínimo no prazo (%)<input type="number" min={0} max={100} value={form.sla} onChange={(e) => setForm({ ...form, sla: e.target.value })} className="rel-input" /></label>
          </div>
          {linhas.length > 0 && <p className="rel-desc">Meta individual diferente da padrão: {linhas.filter((l) => metaDaPessoa(metas, l.nome) !== metas.fechadosPorPessoa).map((l) => l.nome).join(', ') || 'nenhuma'}.</p>}
          <button type="button" className="rel-btn rel-btn-primary" onClick={() => void salvar()}>Salvar metas</button>
        </Secao>
      ) : <p className="rel-desc">As metas são definidas por um administrador.</p>}
      {aviso && <p className="rel-notice">{aviso}</p>}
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

const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export default function PaginaRelatorio({ visao }: { visao: Visao }) {
  const eu = useAdmin();
  const [inicial] = useState(() => ({ inicio: `${hoje().slice(0, 8)}01`, fim: hoje() }));
  const [periodo, setPeriodo] = useState<PeriodoRelatorio>({ tipo: 'livre', ...inicial });
  const [de, setDe] = useState(inicial.inicio);
  const [ate, setAte] = useState(inicial.fim);
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [fila, setFila] = useState<{ itens: ItemFila[]; lidoEm: string } | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const precisaFila = visao === 'sla' || visao === 'geral' || visao === 'metas' || visao === 'pessoas';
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
        if (visao !== 'pessoas') setErro((atual) => atual || `SLA indisponível: ${erroDe(e)}`);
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
    if (de > ate) return setErro('A data inicial não pode ser depois da final.');
    setErro('');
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
          <label className="rel-label">De <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="rel-input" /></label>
          <label className="rel-label">Até <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="rel-input" /></label>
          <button type="button" onClick={aplicaDatas} className="rel-btn rel-btn-sm rel-btn-outline">Aplicar período</button>
        </div>
      )}

      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {visao !== 'sla' && analise && <p className="rel-desc">Perfil {analise.perfil} · de {data(analise.inicio)} a {data(analise.fim)} · lido em {new Date(analise.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>}
      {analise?.avisos.map((a) => <p key={a} className="rel-notice rel-notice-alert">{a}</p>)}
      {!analise && !fila && carregando && <p className="rel-box rel-desc">Lendo os chamados no Relatus...</p>}

      {visao === 'geral' && analise && <Geral analise={analise} sla={sla} />}
      {visao === 'sla' && fila && sla && <Sla itens={fila.itens} sla={sla} />}
      {visao === 'pessoas' && analise && <Pessoas analise={analise} itens={fila ? (analise.restrito ? fila.itens.filter((i) => analise.abertos.some((l) => l.operador === i.operador)) : fila.itens) : null} />}
      {visao === 'assuntos' && analise && <Assuntos analise={analise} />}
      {visao === 'metas' && analise && <MetasVisao analise={analise} sla={sla} />}
    </div>
  );
}
