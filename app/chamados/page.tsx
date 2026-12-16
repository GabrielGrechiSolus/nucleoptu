'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import withAuth from '../components/withAuth';
import { Chamado, ROTULO_SITUACAO, ROTULO_TIPO } from './parse';
import { SortTh, sortRows, useSort } from '../components/SortableTable';
import { FILTROS_VAZIOS, filtraChamados, pertenceAba, type Tri } from './filtro';
import FiltrosChamados, { type AbaChamados, type FiltrosTela } from './FiltrosChamados';
import { usePessoa } from '../components/usePessoa';
import { semGitChamado } from './semgit';
import { BmColuna } from './BmPainel';
import { soDigitos, type RegistroBm } from './bmRegistro';
import { lerRegistrosBm } from './bmSync';
import { lerChamados } from './chamadosDados';
import DetalheChamado from './DetalheChamado';
import Link from 'next/link';
import { useDetalheNaUrl } from '../components/TelaDetalhe';
import { previsaoDe } from './previsao';
import { EVENTO_DADOS_ATUALIZADOS } from '../components/eventosDados';
import { atencaoDe, concluido, ehReport, reportsAtivos, reportsPorNumero, type CartaoQuadro } from './bmQuadro';
import DetalheCartao from './DetalheCartao';
import PainelFila from './verificacao/PainelFila';
import ConsultasManuais from './consultas/ConsultasManuais';
import { podeVerRelatus } from './relatusAcesso';
import { consultasSalvas, type ConsultaSalva } from './relatusCache';
import { useAuth } from '../AuthContext';
import { SITUACOES_LISTA, cartoesSemContexto, linhasDosCartoes, situacaoDaLinha, type LinhaLista } from './regrasSemPr';
import { indiceDoChamado, ondeEncontrou } from './buscaChamado';
import BuscaExterna from '../busca/BuscaExterna';
import { COR_ATENCAO, ROTULO_ATENCAO } from './rotulosCartao';
import { lerQuadroBm } from './bmQuadroSync';
import { usePrevisaoRevisao } from './usePrevisaoRevisao';


const dataParaNumero = (d: string) => {
  const m = d.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? Number(`${m[3]}${m[2]}${m[1]}`) : 0;
};

const formataIso = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '');

const estiloSituacao: Record<string, string> = {
  'em-correcao': 'rel-tag-alert',
  corrigido: 'rel-tag-ok',
  encerrado: '',
};

function Selo({ ok }: { ok: boolean }) {
  return (
    <span className={`rel-tag ${ok ? 'rel-tag-ok' : ''}`}>
      {ok ? 'Sim' : 'Não'}
    </span>
  );
}

// Renderização mínima de markdown (títulos, listas e negrito) para o REGRA.md.
function Md({ texto }: { texto: string }) {
  const blocos: React.ReactNode[] = [];
  let lista: string[] = [];
  const negrito = (t: string) =>
    t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <React.Fragment key={i}>{p}</React.Fragment>));
  const fechaLista = () => {
    if (lista.length) {
      blocos.push(
        <ul key={`ul${blocos.length}`} className="ml-5 list-disc space-y-1 text-sm text-zinc-200">
          {lista.map((l, i) => <li key={i}>{negrito(l)}</li>)}
        </ul>,
      );
      lista = [];
    }
  };
  for (const linha of texto.split('\n')) {
    const t = linha.trim();
    if (/^#{1,6}\s/.test(t)) {
      fechaLista();
      blocos.push(<h3 key={`h${blocos.length}`} className="mt-4 text-base font-semibold text-[#00518C]">{t.replace(/^#{1,6}\s+/, '')}</h3>);
    } else if (/^[-*]\s+/.test(t)) {
      lista.push(t.replace(/^[-*]\s+/, ''));
    } else if (t) {
      fechaLista();
      blocos.push(<p key={`p${blocos.length}`} className="text-sm leading-relaxed text-zinc-200">{negrito(t)}</p>);
    } else {
      fechaLista();
    }
  }
  fechaLista();
  return <div className="space-y-2">{blocos}</div>;
}

function ChamadosPage() {
  const [itensBrutos, setItens] = useState<Chamado[]>([]);
  const pessoa = usePessoa();
  const previsaoGlobal = usePrevisaoRevisao();
  const [quadro, setQuadro] = useState<CartaoQuadro[]>([]);
  const reportsDoQuadro = useMemo(() => reportsPorNumero(quadro), [quadro]);
  const semGit = pessoa.semGit;
  // Perfil Sustentação: sem links, PRs nem branches do Git (evidência, plano e análise continuam visíveis).
  const itens = useMemo(() => (semGit ? itensBrutos.map(semGitChamado) : itensBrutos), [itensBrutos, semGit]);
  const [carregando, setCarregando] = useState(true);
  // Dados do BM gravados no banco (coleção chamados_bm): todos leem; só quem tem a chave do BM sincroniza.
  const [registros, setRegistros] = useState<Record<string, RegistroBm>>({});
  const [msgBm, setMsgBm] = useState('');

  useEffect(() => {
    lerRegistrosBm()
      .then(setRegistros)
      .catch((e) => {
        console.error(e);
        const codigo = (e as { code?: string })?.code ?? 'erro desconhecido';
        setMsgBm(`Não foi possível ler os dados do BM gravados no banco (${codigo}).${codigo === 'permission-denied' ? ' Libere a leitura e a escrita da coleção chamados_bm nas regras do Firestore.' : ''}`);
      });
  }, []);

  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  const [aba, setAba] = useState<AbaChamados>('todos');
  const [fPr, setFPr] = useState<Tri>('todos');
  const [fEvid, setFEvid] = useState<Tri>('todos');
  const [fPlano, setFPlano] = useState<Tri>('todos');
  const [fRegra, setFRegra] = useState<Tri>('todos');
  const [fSituacao, setFSituacao] = useState('');
  const [fCliente, setFCliente] = useState('');
  const [fModulo, setFModulo] = useState('');
  const [fAutor, setFAutor] = useState('');
  const [fRevision, setFRevision] = useState('');
  const urlChamado = useDetalheNaUrl('chamado');
  const urlBusca = useDetalheNaUrl('busca');
  const urlAba = useDetalheNaUrl('aba');
  const urlCartao = useDetalheNaUrl('cartao');
  const urlVisao = useDetalheNaUrl('visao');
  const { user } = useAuth();
  const comFila = podeVerRelatus(user?.email);
  const [visao, setVisao] = useState<'contextos' | 'consultas' | 'fila'>('contextos');
  const [quadroLido, setQuadroLido] = useState(false);
  const [agora] = useState(() => Date.now());
  const { sort, toggleSort } = useSort({ key: 'publicado', dir: 'desc' });


  const carregar = useCallback(async (atualizar = false) => {
    setCarregando(true);
    setErro('');
    try {
      setItens(await lerChamados(atualizar));
    } catch (e) {
      console.error(e);
      const codigo = (e as { code?: string })?.code ?? 'erro desconhecido';
      setErro(`Não foi possível carregar os chamados do Firestore (${codigo}).${codigo === 'permission-denied' ? ' As regras do Firestore não permitem ler a coleção chamados.' : ''}`);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    if (!urlBusca.valor) return;
    setBusca(urlBusca.valor);
  }, [urlBusca.valor]);

  useEffect(() => {
    if (urlAba.valor === 'regras') setAba('regras');
  }, [urlAba.valor]);

  useEffect(() => {
    if (urlVisao.valor === 'consultas' || urlVisao.valor === 'fila') setVisao(urlVisao.valor);
  }, [urlVisao.valor]);

  const carregaQuadro = useCallback((atualizar = false) => {
    lerQuadroBm(atualizar)
      .then((q) => setQuadro(q.cartoes))
      .catch(() => undefined)
      .finally(() => setQuadroLido(true));
  }, []);

  useEffect(() => {
    carregaQuadro();
  }, [carregaQuadro]);

  useEffect(() => {
    const recarrega = () => {
      carregar();
      lerRegistrosBm().then(setRegistros).catch(() => undefined);
      carregaQuadro();
    };
    window.addEventListener(EVENTO_DADOS_ATUALIZADOS, recarrega);
    return () => window.removeEventListener(EVENTO_DADOS_ATUALIZADOS, recarrega);
  }, [carregar, carregaQuadro]);


  const clientes = useMemo(() => [...new Set(itens.map((i) => i.cliente).filter(Boolean))].sort(), [itens]);
  const modulos = useMemo(() => [...new Set(itens.map((i) => i.modulo).filter(Boolean))].sort(), [itens]);
  const autoresLista = useMemo(() => [...new Set(itens.flatMap((i) => i.autores ?? []))].sort(), [itens]);
  const revisions = useMemo(() => [...new Set(itens.map((i) => i.revision).filter(Boolean))].sort().reverse(), [itens]);

  const quadroPorNumero = useMemo(() => {
    const mapa = new Map<string, CartaoQuadro[]>();
    for (const c of quadro) if (c.numero && !ehReport(c)) mapa.set(c.numero, [...(mapa.get(c.numero) ?? []), c]);
    for (const [numero, lista] of reportsDoQuadro) mapa.set(numero, [...(mapa.get(numero) ?? []), ...lista]);
    return mapa;
  }, [quadro, reportsDoQuadro]);

  const cartoesSemPr = useMemo(() => linhasDosCartoes(cartoesSemContexto(quadro, itens), reportsDoQuadro, agora), [quadro, itens, reportsDoQuadro, agora]);
  // Cartão sem número de chamado só aparece quando a busca o procura.
  const linhas: LinhaLista[] = useMemo(() => [...itens, ...cartoesSemPr.filter((c) => c.numero || busca.trim())], [itens, cartoesSemPr, busca]);
  const idsComContexto = useMemo(() => new Set(itens.map((c) => soDigitos(c.numero))), [itens]);

  const [relatus, setRelatus] = useState<Record<string, ConsultaSalva>>({});

  useEffect(() => {
    if (!comFila) return;
    let ativo = true;
    void consultasSalvas(linhas.map((c) => soDigitos(c.numero))).then((salvas) => {
      if (ativo) setRelatus(salvas);
    });
    return () => {
      ativo = false;
    };
  }, [comFila, linhas, visao, urlChamado.valor]);

  const indices = useMemo(
    () => new Map(linhas.map((c: LinhaLista) => [c.id, indiceDoChamado(c, registros[soDigitos(c.numero)], c.cartao ? [c.cartao, ...(reportsDoQuadro.get(c.cartao.numero) ?? [])] : quadroPorNumero.get(soDigitos(c.numero)), semGit, comFila ? relatus[soDigitos(c.numero)] : undefined)])),
    [linhas, registros, quadroPorNumero, reportsDoQuadro, semGit, comFila, relatus],
  );

  const contagem = useMemo(
    () => ({
      todos: linhas.length,
      'em-correcao': linhas.filter((c) => pertenceAba(c, 'em-correcao')).length,
      corrigidos: linhas.filter((c) => pertenceAba(c, 'corrigidos')).length,
      regras: linhas.filter((c) => pertenceAba(c, 'regras')).length,
    }),
    [linhas],
  );

  // Sem useMemo: a lista é pequena e assim nenhum filtro fica de fora das dependências (o filtro de autor já ficou).
  const filtrados = sortRows(
    filtraChamados(linhas, { busca, aba, pr: fPr, evidencia: fEvid, plano: fPlano, regra: fRegra, situacao: fSituacao, cliente: fCliente, modulo: fModulo, autor: fAutor, revision: fRevision }, indices),
    sort,
    {
    numero: (c) => c.id,
    assunto: (c) => c.assunto,
    tipo: (c) => c.cartao?.tipo ?? (ROTULO_TIPO[c.tipo ?? ''] === '—' ? '' : ROTULO_TIPO[c.tipo ?? '']),
    situacao: situacaoDaLinha,
    modulo: (c) => c.modulo,
    autor: (c) => c.cartao?.responsavel ?? (c.autores ?? []).join(', '),
    revision: (c) => c.revision,
    publicado: (c) => c.publicadoEm || '',
    prs: (c) => c.prs.length,
    evidencia: (c) => c.temEvidencia,
    plano: (c) => c.temPlano,
    bm: (c) => c.cartao?.coluna ?? registros[soDigitos(c.numero)]?.resumo?.coluna ?? '',
    atualizado: (c) => dataParaNumero(c.atualizadoEm),
    },
  );

  const limpar = () => {
    setBusca('');
    setFPr('todos');
    setFEvid('todos');
    setFPlano('todos');
    setFRegra('todos');
    setFSituacao('');
    setFCliente('');
    setFModulo('');
    setFAutor('');
    setFRevision('');
    setAba('todos');
  };

  const buscaEmTudo = useMemo(() => (busca.trim() ? filtraChamados(linhas, { ...FILTROS_VAZIOS, busca }, indices).length : 0), [linhas, busca, indices]);

  const verTudo = () => {
    const texto = busca;
    limpar();
    setBusca(texto);
  };


  const mudaFiltro = <K extends keyof FiltrosTela>(campo: K, valor: FiltrosTela[K]) => {
    const define: { [C in keyof FiltrosTela]: (v: FiltrosTela[C]) => void } = {
      busca: setBusca,
      situacao: setFSituacao,
      cliente: setFCliente,
      modulo: setFModulo,
      autor: setFAutor,
      revision: setFRevision,
      pr: setFPr,
      evidencia: setFEvid,
      plano: setFPlano,
      regra: setFRegra,
    };
    (define[campo] as (v: FiltrosTela[K]) => void)(valor);
  };

  const aberto = useMemo(() => (urlChamado.valor ? itens.find((c) => c.id === urlChamado.valor) ?? null : null), [itens, urlChamado.valor]);

  if ((urlChamado.valor && carregando) || (urlCartao.valor && !quadroLido)) return <p className="rel-desc">Carregando...</p>;

  const cartaoAberto = urlCartao.valor ? quadro.find((c) => String(c.cardId) === urlCartao.valor) : undefined;
  if (cartaoAberto) {
    return <DetalheCartao key={cartaoAberto.cardId} cartao={cartaoAberto} reports={cartaoAberto.numero ? reportsDoQuadro.get(cartaoAberto.numero) : undefined} agora={agora} onVoltar={urlCartao.voltar} />;
  }

  if (aberto) {
    return (
      <DetalheChamado
        key={aberto.id}
        c={aberto}
        previsao={previsaoDe(aberto, previsaoGlobal)}
        semGit={semGit}
        registro={registros[soDigitos(aberto.numero)]}
        onVoltar={urlChamado.voltar}
        Md={Md}
      />
    );
  }

  return (
    <div className="rel-page mx-auto max-w-7xl">

      <div className="rel-tabs rel-tela-abas" role="group" aria-label="Visão">
        {([['contextos', 'Chamados'], ['consultas', 'Consultas'], ...(comFila ? [['fila', 'Verificação da fila']] : [])] as [typeof visao, string][]).map(([id, rotulo]) => (
          <button key={id} type="button" onClick={() => setVisao(id)} aria-pressed={visao === id} className={`rel-tab ${visao === id ? 'rel-tab-active' : ''}`}>{rotulo}</button>
        ))}
      </div>

      {erro && <div className="rel-notice rel-notice-error">{erro}</div>}

      {visao === 'consultas' ? (
        <ConsultasManuais itens={itens} gitUser={pessoa.gitUser} podeRelatus={comFila} onAtualizou={() => window.dispatchEvent(new Event(EVENTO_DADOS_ATUALIZADOS))} />
      ) : comFila && visao === 'fila' ? (
        <PainelFila contextos={itens} cartoes={quadro} hrefDoContexto={urlChamado.hrefDe} />
      ) : (
        <>
          <FiltrosChamados
            filtros={{ busca, situacao: fSituacao, cliente: fCliente, modulo: fModulo, autor: fAutor, revision: fRevision, pr: fPr, evidencia: fEvid, plano: fPlano, regra: fRegra }}
            onMuda={mudaFiltro}
            onLimpar={limpar}
            aba={aba}
            onAba={setAba}
            contagem={contagem}
            opcoes={{ situacoes: SITUACOES_LISTA.filter((s) => linhas.some((l) => situacaoDaLinha(l) === s)), clientes, modulos, autores: autoresLista, revisions }}
            exibidos={filtrados.length}
            total={linhas.length}
            semGit={semGit}
          />

          {buscaEmTudo > filtrados.length && (
            <div className="rel-notice flex flex-wrap items-center justify-between gap-2">
              <span>Há mais {buscaEmTudo - filtrados.length} chamado(s) com esse texto em outras abas ou escondidos pelos filtros.</span>
              <button type="button" onClick={verTudo} className="rel-btn rel-btn-sm rel-btn-outline">Ver todos os {buscaEmTudo}</button>
            </div>
          )}

          {msgBm && <p className="rel-notice rel-notice-alert">Businessmap: {msgBm}</p>}
          <section className="rel-table-wrap">
            <table className="w-full text-left text-sm">
              <thead className="text-xs">
                <tr>
                  <SortTh label="Chamado" k="numero" sort={sort} onSort={toggleSort} />
                  <SortTh label="Assunto" k="assunto" sort={sort} onSort={toggleSort} />
                  <SortTh label="Tipo" k="tipo" sort={sort} onSort={toggleSort} className="hidden md:table-cell" />
                  <SortTh label="Situação" k="situacao" sort={sort} onSort={toggleSort} />
                  <SortTh label="Coluna no BM" k="bm" sort={sort} onSort={toggleSort} className="hidden md:table-cell" />
                  <SortTh label="Autor" k="autor" sort={sort} onSort={toggleSort} className="hidden sm:table-cell" />
                  <SortTh label="Módulo" k="modulo" sort={sort} onSort={toggleSort} className="hidden lg:table-cell" />
                  <SortTh label="Revision" k="revision" sort={sort} onSort={toggleSort} className="hidden sm:table-cell" />
                  <SortTh label="Publicado em" k="publicado" sort={sort} onSort={toggleSort} className="hidden md:table-cell" />
                  {!semGit && <SortTh label="PRs" k="prs" sort={sort} onSort={toggleSort} className="hidden lg:table-cell" />}
                  <SortTh label="Evidência" k="evidencia" sort={sort} onSort={toggleSort} className="hidden xl:table-cell" />
                  <SortTh label="Plano" k="plano" sort={sort} onSort={toggleSort} className="hidden xl:table-cell" />
                </tr>
              </thead>
              <tbody>
                {carregando && <tr><td colSpan={semGit ? 11 : 12} className="rel-empty">Carregando...</td></tr>}
                {!carregando && !filtrados.length && (
                  <tr>
                    <td colSpan={semGit ? 11 : 12} className="rel-empty">
                      {linhas.length ? 'Nenhum chamado com esses filtros.' : 'Nenhum chamado importado ainda. Use “Importar chamados”.'}
                    </td>
                  </tr>
                )}
                {filtrados.map((c) => {
                  const abre = () => (c.cartao ? urlCartao.abrir(String(c.cartao.cardId)) : urlChamado.abrir(c.id));
                  const href = c.cartao ? urlCartao.hrefDe(String(c.cartao.cardId)) : urlChamado.hrefDe(c.id);
                  const atencao = c.cartao ? atencaoDe(c.cartao, reportsDoQuadro.get(c.cartao.numero), agora) : [];
                  return (
                  <tr key={c.id} onClick={abre} className="rel-row">
                    <td className="rel-mono whitespace-nowrap px-3 py-2"><Link href={href} onClick={(e) => e.stopPropagation()} className="rel-link">{c.numero || 'sem número'}</Link></td>
                    <td className="max-w-[360px] px-3 py-2">
                      <div className="rel-strong">{c.assunto}</div>
                      <div className="rel-desc">{c.cartao ? 'Cartão do BM sem PR' : c.cliente || '—'}</div>
                      {atencao.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {atencao.map((a) => <span key={a} className={`rel-tag ${COR_ATENCAO[a]}`}>{ROTULO_ATENCAO[a]}</span>)}
                        </div>
                      )}
                      {busca.trim() && indices.has(c.id) && ondeEncontrou(indices.get(c.id)!, busca).length > 0 && (
                        <div className="rel-tag mt-1">Encontrado em: {ondeEncontrou(indices.get(c.id)!, busca).join(', ')}</div>
                      )}
                    </td>
                    <td className="hidden px-3 py-2 text-zinc-300 md:table-cell">{c.cartao ? c.cartao.tipo || '—' : ROTULO_TIPO[c.tipo ?? '']}</td>
                    <td className="px-3 py-2">
                      {c.cartao ? <span className={`rel-tag ${concluido(c.cartao) ? 'rel-tag-ok' : 'rel-tag-alert'}`}>{concluido(c.cartao) ? 'Concluído no BM' : 'Sem PR'}</span> : c.situacao ? <span className={`rel-tag ${estiloSituacao[c.situacao]}`}>{ROTULO_SITUACAO[c.situacao]}</span> : <span className="text-zinc-600">—</span>}
                    </td>
                    <td className="hidden px-3 py-2 md:table-cell">{c.cartao ? <span className="rel-tag rel-tag-info">{c.cartao.coluna || '—'}</span> : <BmColuna r={registros[soDigitos(c.numero)]?.resumo} />}{reportsAtivos(reportsDoQuadro.get(soDigitos(c.numero))).length > 0 && <span className="rel-tag rel-tag-error mt-1">Report</span>}</td>
                    <td className="hidden px-3 py-2 text-zinc-300 sm:table-cell">{c.cartao ? c.cartao.responsavel || 'Sem responsável' : (c.autores ?? []).join(', ') || '—'}</td>
                    <td className="hidden px-3 py-2 text-zinc-300 lg:table-cell">{c.modulo || '—'}</td>
                    <td className="hidden px-3 py-2 text-zinc-300 sm:table-cell">{c.revision || (previsaoDe(c, previsaoGlobal) ? `previsão ${previsaoDe(c, previsaoGlobal)}` : c.situacao === 'em-correcao' ? 'ainda não saiu' : '—')}</td>
                    <td className="hidden whitespace-nowrap px-3 py-2 text-zinc-400 md:table-cell">{formataIso(c.publicadoEm) || '—'}</td>
                    <td className={semGit ? 'hidden' : 'hidden px-3 py-2 lg:table-cell'}>
                      <div className="flex flex-wrap gap-1">
                        {c.prs.length ? c.prs.slice(0, 3).map((p) => (
                          <span key={p.numero} className="rel-tag rel-tag-info">#{p.numero}</span>
                        )) : <span className="text-xs text-zinc-600">—</span>}
                        {c.prs.length > 3 && <span className="text-xs text-zinc-500">+{c.prs.length - 3}</span>}
                      </div>
                    </td>
                    <td className="hidden px-3 py-2 xl:table-cell"><Selo ok={c.temEvidencia} /></td>
                    <td className="hidden px-3 py-2 xl:table-cell"><Selo ok={c.temPlano} /></td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <BuscaExterna consulta={busca} semGit={semGit} idsComContexto={idsComContexto} hrefDoChamado={urlChamado.hrefDe} />
        </>
      )}
    </div>
  );
}

export default withAuth(ChamadosPage);
