'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import withAuth from '../components/withAuth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { FolderSearch, Upload, FileText, Copy } from 'lucide-react';
import { Chamado, lerPasta, ROTULO_SITUACAO, ROTULO_TIPO } from './parse';
import { CAMPOS_REGRA, MODELO_REGRA } from './modelo';
import { SortTh, sortRows, useSort } from '../components/SortableTable';
import { FILTROS_VAZIOS, filtraChamados, pertenceAba, type Tri } from './filtro';
import FiltrosChamados, { type AbaChamados, type FiltrosTela } from './FiltrosChamados';
import { usePessoa } from '../components/usePessoa';
import { semGitChamado } from './semgit';
import { BmColuna } from './BmPainel';
import { soDigitos, type RegistroBm } from './bmRegistro';
import { lerRegistrosBm } from './bmSync';
import { descartaChamadosSalvos, invalidaChamados, lerChamados } from './chamadosDados';
import BotaoAtualizarDados from '../components/BotaoAtualizarDados';
import DetalheChamado from './DetalheChamado';
import Link from 'next/link';
import TelaDetalhe, { useDetalheNaUrl, useDetalheNoHistorico } from '../components/TelaDetalhe';
import { previsaoDe } from './previsao';
import { EVENTO_DADOS_ATUALIZADOS } from '../components/eventosDados';
import { atencaoDe, concluido, ehReport, reportsAtivos, reportsPorNumero, type CartaoQuadro } from './bmQuadro';
import DetalheCartao from './DetalheCartao';
import PainelFila from './verificacao/PainelFila';
import ConsultasManuais from './consultas/ConsultasManuais';
import PainelAnalise from './analise/PainelAnalise';
import { podeVerRelatus } from './relatusAcesso';
import { useAuth } from '../AuthContext';
import { SITUACOES_LISTA, cartoesSemContexto, linhasDosCartoes, situacaoDaLinha, type LinhaLista } from './regrasSemPr';
import { indiceDoChamado, ondeEncontrou } from './buscaChamado';
import BuscaExterna from '../busca/BuscaExterna';
import { COR_ATENCAO, ROTULO_ATENCAO } from './rotulosCartao';
import { lerQuadroBm } from './bmQuadroSync';
import { usePrevisaoRevisao } from './usePrevisaoRevisao';


const COLECAO = 'chamados';

const tokenDoLogin = async () => (await (auth.currentUser as unknown as { getIdToken(): Promise<string> } | null)?.getIdToken()) ?? '';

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
  const urlModelo = useDetalheNaUrl('modelo');
  const urlBusca = useDetalheNaUrl('busca');
  const urlAba = useDetalheNaUrl('aba');
  const urlCartao = useDetalheNaUrl('cartao');
  const urlVisao = useDetalheNaUrl('visao');
  const { user } = useAuth();
  const comFila = podeVerRelatus(user?.email);
  const [visao, setVisao] = useState<'contextos' | 'consultas' | 'fila' | 'analise'>('contextos');
  const [quadroLido, setQuadroLido] = useState(false);
  const [agora] = useState(() => Date.now());
  const [previa, setPrevia] = useState<Chamado[] | null>(null);
  const [gravando, setGravando] = useState(false);
  const [substituir, setSubstituir] = useState(false);
  const [msg, setMsg] = useState('');
  const [mostraImportar, setMostraImportar] = useState(false);
  const pastaRef = useRef<HTMLInputElement>(null);
  const [caminho, setCaminho] = useState('C:/RepositorioGit/claude/contextos_prs');
  const [lendo, setLendo] = useState(false);
  const [importPermitido, setImportPermitido] = useState<boolean | null>(null);
  const [importMotivo, setImportMotivo] = useState('');
  const { sort, toggleSort } = useSort({ key: 'publicado', dir: 'desc' });

  useEffect(() => {
    tokenDoLogin()
      .then((token) => fetch('/api/chamados/importar', { headers: { Authorization: `Bearer ${token}` } }))
      .then((r) => r.json())
      .then((j) => {
        setImportPermitido(!!j.permitido);
        setImportMotivo(j.motivo ?? '');
        if (j.pasta) setCaminho(j.pasta);
      })
      .catch(() => {
        setImportPermitido(false);
        setImportMotivo('Não foi possível confirmar se a importação está liberada.');
      });
  }, []);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem('chamados-caminho');
      if (salvo) setCaminho(salvo);
    } catch {}
  }, []);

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
    if (urlVisao.valor === 'consultas' || urlVisao.valor === 'fila' || urlVisao.valor === 'analise') setVisao(urlVisao.valor);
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

  const aoEscolherPasta = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivos = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!arquivos.length) return;
    setMsg('');
    const lidos = await lerPasta(arquivos);
    if (!lidos.length) {
      setMsg('Nenhum chamado encontrado. Escolha a pasta que contém as pastas dos chamados (ou a pasta de um chamado).');
      return;
    }
    setPrevia(lidos);
  };

  const lerDoCaminho = async () => {
    setMsg('');
    setLendo(true);
    try {
      const r = await fetch('/api/chamados/importar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await tokenDoLogin()}` }, body: JSON.stringify({ caminho }) });
      const j = await r.json();
      if (!r.ok) {
        setMsg(j.erro ?? 'Não foi possível ler a pasta.');
        return;
      }
      if (!j.chamados.length) {
        setMsg('Nenhum chamado encontrado nessa pasta.');
        return;
      }
      try {
        localStorage.setItem('chamados-caminho', caminho);
      } catch {}
      setPrevia(j.chamados as Chamado[]);
    } catch {
      setMsg('Não foi possível ler a pasta. Tente novamente.');
    } finally {
      setLendo(false);
    }
  };

  const gravar = async () => {
    if (!previa) return;
    setGravando(true);
    try {
      const por = auth.currentUser?.email ?? '';
      for (let i = 0; i < previa.length; i += 20) {
        const lote = writeBatch(db);
        for (const c of previa.slice(i, i + 20)) lote.set(doc(db, COLECAO, c.id), { ...c, importadoEm: serverTimestamp(), importadoPor: por });
        await lote.commit();
        invalidaChamados();
      }
      // Substituir tudo: remove da coleção os chamados que não estão na importação.
      const sobrando = substituir ? itens.filter((i) => !previa.some((p) => p.id === i.id)) : [];
      for (let i = 0; i < sobrando.length; i += 400) {
        const lote = writeBatch(db);
        for (const c of sobrando.slice(i, i + 400)) lote.delete(doc(db, COLECAO, c.id));
        await lote.commit();
        await descartaChamadosSalvos();
      }
      setMsg(
        `${previa.length} chamado(s) importado(s). Quem já existia foi atualizado.${substituir ? ` ${sobrando.length} chamado(s) que não estavam na pasta foram removidos da lista.` : ''}`,
      );
      setSubstituir(false);
      setPrevia(null);
      await carregar();
    } catch (e) {
      console.error(e);
      const codigo = (e as { code?: string })?.code ?? 'erro desconhecido';
      setItens((atual) => [...previa, ...atual.filter((i) => !previa.some((p) => p.id === i.id))]);
      setPrevia(null);
      setMsg(`Não foi possível gravar no Firestore (${codigo}${codigo === 'permission-denied' ? ': as regras não permitem escrever na coleção chamados' : ''}). Os chamados lidos estão exibidos abaixo, mas não foram salvos e somem ao atualizar a página.`);
    } finally {
      setGravando(false);
    }
  };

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

  const indices = useMemo(
    () => new Map(linhas.map((c: LinhaLista) => [c.id, indiceDoChamado(c, registros[soDigitos(c.numero)], c.cartao ? [c.cartao, ...(reportsDoQuadro.get(c.cartao.numero) ?? [])] : quadroPorNumero.get(soDigitos(c.numero)), semGit)])),
    [linhas, registros, quadroPorNumero, reportsDoQuadro, semGit],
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

  const copiarModelo = async () => {
    try {
      await navigator.clipboard.writeText(MODELO_REGRA);
      setMsg('Modelo copiado. Salve como REGRA.md na pasta do chamado.');
    } catch {
      setMsg('Não foi possível copiar automaticamente; selecione o texto do modelo e copie.');
    }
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
  const mostraModelo = urlModelo.valor === '1';
  const voltarPrevia = useDetalheNoHistorico(!!previa, () => {
    setPrevia(null);
    setSubstituir(false);
  });

  if (((urlChamado.valor || mostraModelo) && carregando) || (urlCartao.valor && !quadroLido)) return <p className="rel-desc">Carregando...</p>;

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

  if (previa) {
    const sobra = itens.filter((i) => !previa.some((p) => p.id === i.id)).length;
    return (
      <TelaDetalhe
        onVoltar={voltarPrevia}
        rotuloVoltar="Voltar à lista"
        cabecalho={
          <div>
            <h1 className="rel-title">Importar {previa.length} chamado(s)</h1>
            <p className="rel-desc">Chamados que já existem serão atualizados com o conteúdo atual das pastas.</p>
          </div>
        }
        rodape={
          <>
            <span className="rel-desc">{previa.length} chamado(s) na pasta escolhida.</span>
            <div className="flex gap-2">
              <button onClick={voltarPrevia} disabled={gravando} className="rel-btn rel-btn-ghost">Cancelar</button>
              <button onClick={gravar} disabled={gravando} className="rel-btn rel-btn-primary">{gravando ? 'Gravando...' : 'Gravar'}</button>
            </div>
          </>
        }
      >
        <section className="rel-box">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={substituir} onChange={(e) => setSubstituir(e.target.checked)} />
            <span>
              <strong>Substituir tudo:</strong> remover da lista os chamados que não estão nesta pasta.{' '}
              {substituir
                ? `Serão removidos ${sobra} chamado(s) da lista do sistema (as pastas no computador não são apagadas).`
                : `${sobra} chamado(s) da lista não estão nesta pasta e serão mantidos.`}
            </span>
          </label>
        </section>
        <section className="rel-box">
          <ul className="rel-list text-sm">
            {previa.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-b border-zinc-800 pb-2 last:border-0">
                <span><span className="rel-mono">{c.numero}</span> {c.cliente} — {c.assunto}</span>
                <span className="rel-desc whitespace-nowrap">{c.temRegra ? 'REGRA.md · ' : ''}{itens.some((i) => i.id === c.id) ? 'atualiza' : 'novo'}</span>
              </li>
            ))}
          </ul>
        </section>
      </TelaDetalhe>
    );
  }

  if (mostraModelo) {
    return (
      <TelaDetalhe
        onVoltar={urlModelo.voltar}
        rotuloVoltar="Voltar à lista"
        cabecalho={
          <>
            <div className="min-w-0">
              <h1 className="rel-title">Modelo de contexto (REGRA.md)</h1>
              <p className="rel-desc">
                Um arquivo <code>REGRA.md</code> dentro da pasta de cada chamado (por exemplo <code>568.361-unimed-limeira/REGRA.md</code>), escrito em linguagem de regra de negócio.
                Depois, use “Importar contextos”.
              </p>
            </div>
            <button onClick={copiarModelo} className="rel-btn rel-btn-primary"><Copy className="h-4 w-4" /> Copiar modelo</button>
          </>
        }
      >
        {msg && <div className="rel-notice">{msg}</div>}
        <section className="rel-box">
          <pre className="rel-pre rel-pre-lg">{MODELO_REGRA}</pre>
        </section>
        <section className="rel-box">
          <h3 className="rel-subtitle">Campos do cabeçalho</h3>
          <div className="rel-table-wrap">
            <table className="w-full text-left text-xs">
              <thead><tr><th className="px-3 py-2">Campo</th><th className="px-3 py-2">Valores</th><th className="px-3 py-2">Descrição</th></tr></thead>
              <tbody>
                {CAMPOS_REGRA.map((c) => (
                  <tr key={c.campo} className="border-t border-zinc-800">
                    <td className="px-3 py-2 font-mono text-sky-300">{c.campo}</td>
                    <td className="px-3 py-2 font-mono text-zinc-300">{c.valores}</td>
                    <td className="px-3 py-2 text-zinc-300">{c.descricao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rel-desc mt-3">
            Sem tabela, rotina, branch, commit ou SQL no texto: a regra precisa entender sem abrir o banco ou o Delphi. Pastas sem REGRA.md continuam aparecendo, mas só com os dados lidos do CONTEXTO.md.
          </p>
        </section>
      </TelaDetalhe>
    );
  }

  return (
    <div className="rel-page mx-auto max-w-7xl">
      <header className="rel-box flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="rel-title"><FolderSearch className="h-5 w-5" /> Contexto de chamados</h1>
          <p className="rel-desc">O que está em correção, o que já foi corrigido (e em qual revision saiu) e as regras que estavam escondidas.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BotaoAtualizarDados
            carregando={carregando}
            onAtualizar={() => {
              void carregar(true);
              lerRegistrosBm(true).then(setRegistros).catch(() => undefined);
              carregaQuadro(true);
            }}
          />
          <Link href={urlModelo.hrefDe('1')} className="rel-btn rel-btn-outline">
            <FileText className="h-4 w-4" /> Modelo de contexto
          </Link>
          {importPermitido ? (
            <button onClick={() => setMostraImportar((v) => !v)} className="rel-btn rel-btn-primary">
              <Upload className="h-4 w-4" /> Importar contextos
            </button>
          ) : (
            importPermitido === false && (
              <span title={importMotivo} className="rel-tag">
                <Upload className="h-4 w-4" /> Importação indisponível
              </span>
            )
          )}
        </div>
      </header>

      <div className="rel-tabs rel-tela-abas" role="group" aria-label="Visão">
        {([['contextos', 'Contextos'], ['consultas', 'Consultas'], ...(comFila ? [['fila', 'Verificação da fila'], ['analise', 'Análise']] : [])] as [typeof visao, string][]).map(([id, rotulo]) => (
          <button key={id} type="button" onClick={() => setVisao(id)} aria-pressed={visao === id} className={`rel-tab ${visao === id ? 'rel-tab-active' : ''}`}>{rotulo}</button>
        ))}
      </div>

      {msg && <div className="rel-notice">{msg}</div>}
      {erro && <div className="rel-notice rel-notice-error">{erro}</div>}

      {mostraImportar && importPermitido && (
        <section className="rel-box space-y-3">
          <div>
            <div className="rel-label mb-1">Escolher a pasta no computador (a que contém as pastas dos chamados)</div>
            <button onClick={() => pastaRef.current?.click()} className="rel-btn rel-btn-outline">
              Escolher pasta...
            </button>
            <input
              ref={pastaRef}
              type="file"
              className="hidden"
              onChange={aoEscolherPasta}
              // @ts-expect-error webkitdirectory não está nos tipos do React
              webkitdirectory=""
              multiple
            />
          </div>
          <label className="rel-field rel-label">
            Ou ler a pasta de contextos do servidor (somente dentro da pasta configurada no servidor)
            <div className="flex flex-wrap gap-2">
              <input
                value={caminho}
                onChange={(e) => setCaminho(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !lendo && lerDoCaminho()}
                placeholder="C:/RepositorioGit/claude/contextos_prs"
                className="rel-input min-w-[240px] flex-1 font-mono"
              />
              <button onClick={lerDoCaminho} disabled={lendo || !caminho.trim()} className="rel-btn rel-btn-primary">
                {lendo ? 'Lendo...' : 'Ler pasta'}
              </button>
            </div>
          </label>
        </section>
      )}

      {visao === 'consultas' ? (
        <ConsultasManuais itens={itens} gitUser={pessoa.gitUser} podeRelatus={comFila} onAtualizou={() => window.dispatchEvent(new Event(EVENTO_DADOS_ATUALIZADOS))} />
      ) : comFila && visao === 'analise' ? (
        <PainelAnalise />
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
                      {linhas.length ? 'Nenhum chamado com esses filtros.' : 'Nenhum contexto importado ainda. Use “Importar contextos”.'}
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
