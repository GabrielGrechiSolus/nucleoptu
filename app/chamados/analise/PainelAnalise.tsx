'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { criaConsultaSalva } from '../dadosSalvos';
import { consultaRelatus } from '../relatusApi';
import { PERIODOS, resume, type Analise, type Contagem, type Meses } from './calcula';

const consulta = criaConsultaSalva<Analise>({ nome: 'analise-chamados', validade: () => 10 * 60_000, persiste: true, maximo: 4 });

const data = (iso: string) => iso.split('-').reverse().join('/');

function Variacao({ atual, anterior }: { atual: number; anterior: number | null }) {
  if (anterior === null) return null;
  const diferenca = atual - anterior;
  return <span className="rel-desc">{diferenca === 0 ? 'igual ao' : `${diferenca > 0 ? '+' : ''}${diferenca} em relação ao`} período anterior ({anterior})</span>;
}

function Tabela({ titulo, linhas, nota }: { titulo: string; linhas: Contagem[]; nota?: string }) {
  return (
    <section className="rel-box space-y-2">
      <h3 className="rel-strong">{titulo}</h3>
      {nota && <p className="rel-desc">{nota}</p>}
      {linhas.length ? (
        <table className="w-full text-sm">
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome} className="border-t border-[var(--rel-line)]">
                <td className="py-1">{l.nome}</td>
                <td className="py-1 text-right rel-mono">{l.quantidade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="rel-desc">Nenhum chamado.</p>}
    </section>
  );
}

function Cruzada({ titulo, linhas }: { titulo: string; linhas: { nome: string; pendentes: number; doPeriodo: number }[] }) {
  return (
    <section className="rel-box space-y-2">
      <h3 className="rel-strong">{titulo}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="rel-desc text-left">
            <th className="py-1 font-normal">Nome</th>
            <th className="py-1 text-right font-normal">Pendentes</th>
            <th className="py-1 text-right font-normal">Abertos no período</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.nome} className="border-t border-[var(--rel-line)]">
              <td className="py-1">{l.nome}</td>
              <td className="py-1 text-right rel-mono">{l.pendentes}</td>
              <td className="py-1 text-right rel-mono">{l.doPeriodo}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function PainelAnalise() {
  const [meses, setMeses] = useState<Meses>(1);
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const carrega = useCallback(async (alvo: Meses, atualizar = false) => {
    setCarregando(true);
    setErro('');
    setAnalise(consulta.ultimo(String(alvo)) ?? null);
    try {
      setAnalise(await consulta.obtem(String(alvo), () => consultaRelatus<Analise>('analise', { meses: String(alvo) }), atualizar));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carrega(meses);
  }, [carrega, meses]);

  const resumo = useMemo(() => (analise ? resume(analise) : null), [analise]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="rel-tabs" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button key={p.meses} type="button" onClick={() => setMeses(p.meses)} aria-pressed={meses === p.meses} className={`rel-tab ${meses === p.meses ? 'rel-tab-active' : ''}`}>{p.rotulo}</button>
          ))}
        </div>
        <button type="button" onClick={() => carrega(meses, true)} disabled={carregando} className="rel-btn rel-btn-sm rel-btn-outline">
          <RefreshCw size={14} className={carregando ? 'animate-spin' : ''} />{carregando ? 'Lendo o Relatus...' : 'Atualizar'}
        </button>
      </div>

      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {!analise && carregando && <p className="rel-box rel-desc">Lendo os chamados abertos e os do período no Relatus...</p>}

      {analise && resumo && (
        <>
          <p className="rel-desc">Perfil {analise.perfil} · abertos de {data(analise.inicio)} a {data(analise.fim)} · lido em {new Date(analise.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>
          {analise.avisos.map((a) => <p key={a} className="rel-notice rel-notice-alert">{a}</p>)}

          <div className="cartoes-indicadores">
            <div className="rel-box-flat indicador"><strong>{resumo.pendentes}</strong><span>pendentes (todos os abertos)</span></div>
            <div className="rel-box-flat indicador"><strong>{resumo.semAnalista}</strong><span>pendentes sem analista</span></div>
            <div className="rel-box-flat indicador"><strong>{resumo.abertosNoPeriodo}</strong><span>abertos no período</span><Variacao atual={resumo.abertosNoPeriodo} anterior={analise.anterior.abertos} /></div>
            <div className="rel-box-flat indicador"><strong>{resumo.fechadosNoPeriodo}</strong><span>{analise.fechadosNoPeriodo === null ? 'fechados entre os abertos no período' : 'fechados no período'}</span><Variacao atual={resumo.fechadosNoPeriodo} anterior={analise.anterior.fechados} /></div>
            <div className="rel-box-flat indicador"><strong>{resumo.aindaAbertosDoPeriodo}</strong><span>abertos no período que seguem pendentes</span></div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Tabela titulo="Fechados por analista" linhas={resumo.fechadosPorAnalista} nota={resumo.fechadosPorAnalistaEstimado ? 'Contagem pelos chamados abertos no período que já foram fechados, pelo último operador.' : undefined} />
            <Tabela titulo="Pendentes sem analista, por fila" linhas={resumo.semAnalistaPorFila} />
            <Cruzada titulo="Por cliente" linhas={resumo.porCliente} />
            <Cruzada titulo="Por modalidade" linhas={resumo.porModalidade} />
          </div>
        </>
      )}
    </div>
  );
}
