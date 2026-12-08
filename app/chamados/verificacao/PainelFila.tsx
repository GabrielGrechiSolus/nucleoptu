'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bomb, ExternalLink, RefreshCw } from 'lucide-react';
import { corresponde } from '../../busca/motor';
import CampoBusca from '../../components/CampoBusca';
import { criaConsultaSalva } from '../dadosSalvos';
import type { Chamado } from '../parse';
import type { CartaoQuadro } from '../bmQuadro';
import { DIAS_ANTIGO, LIMITE_FILA, ROTULO_BOMBA, bombasDe, fechadosNoBm, soNoBm, type Bomba } from './bombas';
import { consultaRelatus } from '../relatusApi';
import { COR_FAIXA, DESTAQUE_RELATUS, ROTULO_FAIXA, ROTULO_LOCAL, agrupa, assuntoDe, gruposRepetidos, type Agrupamento, type ItemFila } from './classifica';

interface Fila {
  perfil: string;
  operadores?: number;
  lidoEm: string;
  sla?: boolean;
  avisos: string[];
  itens: ItemFila[];
}

type Modo = 'repetidos' | Agrupamento;

const MODOS: { id: Modo; rotulo: string }[] = [
  { id: 'repetidos', rotulo: 'Assuntos repetidos' },
  { id: 'operador', rotulo: 'Analista ou fila' },
  { id: 'cliente', rotulo: 'Cliente' },
  { id: 'local', rotulo: 'Situação na fila' },
  { id: 'faixa', rotulo: 'SLA' },
  { id: 'assunto', rotulo: 'Todos os assuntos' },
  { id: 'modalidade', rotulo: 'Modalidade' },
];

const FILTROS_VAZIOS = { busca: '', operador: '', cliente: '', local: '', faixa: '', modalidade: '' };

const consulta = criaConsultaSalva<Fila>({ nome: 'fila-suporte-v2', validade: () => 10 * 60_000, persiste: true, maximo: 1 });

const horas = (h: number) => {
  const total = Math.round(Math.abs(h) * 60);
  return `${h < 0 ? '-' : ''}${Math.floor(total / 60)}h${String(total % 60).padStart(2, '0')}`;
};

const distintos = (itens: ItemFila[], campo: 'operador' | 'cliente' | 'modalidade') => [...new Set(itens.map((i) => i[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export default function PainelFila({ contextos, cartoes = [], hrefDoContexto }: { contextos: Chamado[]; cartoes?: CartaoQuadro[]; hrefDoContexto: (id: string) => string }) {
  const [fila, setFila] = useState<Fila | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [modo, setModo] = useState<Modo>('repetidos');
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [bomba, setBomba] = useState<Bomba | 'so-bm' | ''>('');
  const [diasAntigo, setDiasAntigo] = useState(30);
  const [grupoFoco, setGrupoFoco] = useState('');

  const carrega = useCallback(async (atualizar = false) => {
    setCarregando(true);
    setErro('');
    setFila(consulta.ultimo('atual') ?? null);
    try {
      setFila(await consulta.obtem('atual', () => consultaRelatus<Fila>('fila', {}), atualizar));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carrega();
  }, [carrega]);

  const todos = useMemo(() => fila?.itens ?? [], [fila]);
  const comSla = fila?.sla !== false;
  const porNumero = useMemo(() => new Map(contextos.map((c) => [c.id, c])), [contextos]);
  const correcoes = useMemo(() => {
    const mapa = new Map<string, Chamado[]>();
    for (const c of contextos) {
      const assunto = c.temPr && c.situacao === 'corrigido' ? assuntoDe(c.assunto) : '';
      if (assunto) mapa.set(assunto, [...(mapa.get(assunto) ?? []), c]);
    }
    for (const lista of mapa.values()) lista.sort((a, b) => b.id.localeCompare(a.id));
    return mapa;
  }, [contextos]);

  const fechados = useMemo(() => fechadosNoBm(cartoes), [cartoes]);
  const apenasBm = useMemo(() => soNoBm(cartoes, todos), [cartoes, todos]);

  const filtrados = todos.filter((i) =>
    (!bomba || (bomba !== 'so-bm' && bombasDe(i, diasAntigo, fechados).includes(bomba)))
    && (!filtros.operador || i.operador === filtros.operador)
    && (!filtros.cliente || i.cliente === filtros.cliente)
    && (!filtros.local || i.local === filtros.local)
    && (!filtros.faixa || (filtros.faixa === 'urgente' ? i.faixa === 'vencido' || i.faixa === 'ate8' : i.faixa === filtros.faixa))
    && (!filtros.modalidade || i.modalidade === filtros.modalidade)
    && corresponde([i.numero, i.titulo, i.cliente, i.operador, i.assunto, i.status, i.triagem], filtros.busca));
  const grupos = modo === 'repetidos' ? gruposRepetidos(filtrados) : agrupa(filtrados, modo);
  const filtrando = Object.values(filtros).some(Boolean) || Boolean(bomba) || Boolean(grupoFoco);
  const focado = grupos.some((g) => g.nome === grupoFoco) ? grupoFoco : '';
  const visiveis = focado ? grupos.filter((g) => g.nome === focado) : grupos;
  const bombasDoGrupo = (itens: ItemFila[]) => itens.filter((i) => bombasDe(i, diasAntigo, fechados).length > 0).length;
  const alternaBomba = (alvo: Bomba | 'so-bm') => {
    setGrupoFoco('');
    setBomba((atual) => (atual === alvo ? '' : alvo));
    if (alvo !== 'so-bm') setModo('operador');
  };
  const limpa = () => {
    setFiltros(FILTROS_VAZIOS);
    setBomba('');
    setGrupoFoco('');
  };
  const conta = (alvo: Bomba) => todos.filter((i) => bombasDe(i, diasAntigo, fechados).includes(alvo)).length;
  const paineis: { id: Bomba | 'so-bm'; rotulo: string; valor: number }[] = [
    ...(comSla ? [{ id: 'estourado' as const, rotulo: 'SLA estourado', valor: conta('estourado') }] : []),
    { id: 'antigo', rotulo: `Aberto há mais de ${diasAntigo} dias`, valor: conta('antigo') },
    { id: 'fechado-bm', rotulo: 'Fechado no BM, aberto no Relatus', valor: conta('fechado-bm') },
    { id: 'so-bm', rotulo: 'Aberto no BM, fora do Relatus', valor: apenasBm.length },
  ];
  const muda = (campo: keyof typeof FILTROS_VAZIOS, valor: string) => setFiltros((f) => ({ ...f, [campo]: valor }));

  const indicadores: { rotulo: string; valor: number; aplica: () => void }[] = [
    { rotulo: 'chamados abertos', valor: todos.length, aplica: () => { setFiltros(FILTROS_VAZIOS); setModo('operador'); } },
    { rotulo: 'em análise com o time', valor: todos.filter((i) => i.local === 'mesa' && !i.aguardandoCliente).length, aplica: () => { setFiltros({ ...FILTROS_VAZIOS, local: 'mesa' }); setModo('operador'); } },
    { rotulo: 'assuntos repetidos', valor: gruposRepetidos(todos).length, aplica: () => { setFiltros(FILTROS_VAZIOS); setModo('repetidos'); } },
    ...(comSla ? [{ rotulo: 'SLA vencido ou em até 8 h', valor: todos.filter((i) => i.faixa === 'vencido' || i.faixa === 'ate8').length, aplica: () => { setFiltros({ ...FILTROS_VAZIOS, faixa: 'urgente' }); setModo('faixa'); } }] : []),
    { rotulo: 'na triagem', valor: todos.filter((i) => i.local === 'triagem').length, aplica: () => { setFiltros({ ...FILTROS_VAZIOS, local: 'triagem' }); setModo('local'); } },
    { rotulo: 'prontos para corrigir', valor: todos.filter((i) => i.local === 'correcao').length, aplica: () => { setFiltros({ ...FILTROS_VAZIOS, local: 'correcao' }); setModo('local'); } },
  ];

  const lista = (campo: 'operador' | 'cliente' | 'local' | 'faixa' | 'modalidade', rotulo: string, opcoes: [string, string][]) => (
    <label className="rel-field">
      <span className="rel-label">{rotulo}</span>
      <select value={filtros[campo]} onChange={(e) => muda(campo, e.target.value)} className="rel-input">
        <option value="">Todos</option>
        {opcoes.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-3">
      {erro && <p role="status" className="rel-notice rel-notice-alert">{erro}</p>}
      {carregando && <p className="rel-desc">{fila ? 'Atualizando a fila no Relatus. A lista abaixo é a última salva.' : 'Lendo a fila no Relatus…'}</p>}
      {fila && (
        <>
          <div className="cartoes-indicadores">
            {indicadores.map((i) => (
              <button key={i.rotulo} type="button" onClick={i.aplica} className="rel-box-flat indicador">
                <strong>{i.valor}</strong>
                <span>{i.rotulo}</span>
              </button>
            ))}
          </div>

          {todos.length > LIMITE_FILA && (
            <p role="alert" className="rel-notice rel-notice-error bomba-fila">
              <Bomb size={20} className="bomba-pulsa" />
              <strong>Bomba: {todos.length} chamados abertos, acima do limite de {LIMITE_FILA}.</strong>
            </p>
          )}

          <section className="rel-box space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="rel-secao-titulo"><Bomb size={16} />Chamados bomba</h3>
              <label className="rel-desc flex items-center gap-2">
                Muito tempo aberto
                <select value={diasAntigo} onChange={(e) => setDiasAntigo(Number(e.target.value))} aria-label="Dias para considerar muito tempo aberto" className="rel-input">
                  {DIAS_ANTIGO.map((d) => <option key={d} value={d}>{d} dias</option>)}
                </select>
              </label>
            </div>
            <div className="cartoes-indicadores">
              {paineis.map((p) => (
                <button key={p.id} type="button" onClick={() => alternaBomba(p.id)} aria-pressed={bomba === p.id} className={`rel-box-flat indicador bomba ${p.valor ? 'bomba-armada' : ''} ${bomba === p.id ? 'bomba-escolhida' : ''}`}>
                  <strong><Bomb size={18} className={p.valor ? 'bomba-pulsa' : ''} />{p.valor}</strong>
                  <span>{p.rotulo}</span>
                </button>
              ))}
            </div>
            {!cartoes.length && <p className="rel-desc">O quadro do BM ainda não foi sincronizado, então as comparações com o BM estão zeradas.</p>}
          </section>

          <section className="rel-box space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rel-desc">Perfil {fila.perfil} · {fila.operadores ? `${fila.operadores} operadores consultados` : 'todos os operadores'} · lido em {new Date(fila.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
              <button type="button" onClick={() => void carrega(true)} disabled={carregando} className="rel-btn rel-btn-sm rel-btn-outline"><RefreshCw size={13} className={carregando ? 'animate-spin' : ''} />Atualizar</button>
            </div>
            {fila.avisos.map((a) => <p key={a} className="rel-notice rel-notice-alert">{a}</p>)}
            <CampoBusca valor={filtros.busca} onChange={(v) => muda('busca', v)} placeholder="Buscar chamado, assunto, cliente ou analista" rotulo="Pesquisar na fila" />
            <div className="rel-filters">
              <label className="rel-field">
                <span className="rel-label">Agrupar por</span>
                <select value={modo} onChange={(e) => setModo(e.target.value as Modo)} className="rel-input">
                  {MODOS.filter((m) => comSla || m.id !== 'faixa').map((m) => <option key={m.id} value={m.id}>{m.rotulo}</option>)}
                </select>
              </label>
              {lista('operador', 'Analista ou fila', distintos(todos, 'operador').map((o) => [o, o]))}
              {lista('cliente', 'Cliente', distintos(todos, 'cliente').map((o) => [o, o]))}
              {lista('local', 'Situação na fila', Object.entries(ROTULO_LOCAL))}
              {comSla && lista('faixa', 'SLA', [['urgente', 'Vencido ou em até 8 h'], ...Object.entries(ROTULO_FAIXA)])}
              {lista('modalidade', 'Modalidade', distintos(todos, 'modalidade').map((o) => [o, o]))}
            </div>
            <div className="rel-filtros-rodape">
              <span className="rel-desc">{`${grupos.reduce((n, g) => n + g.itens.length, 0)} de ${todos.length} chamados em ${grupos.length} grupo(s)`}</span>
              {filtrando && <button type="button" onClick={limpa} className="rel-btn rel-btn-sm rel-btn-ghost">Limpar filtros</button>}
            </div>
            {(modo === 'repetidos' || modo === 'assunto') && <p className="rel-desc">Assunto identificado só pelo título. Confirme abrindo os chamados antes de orientar.</p>}
          </section>

          {bomba === 'so-bm' ? (
            <section className="rel-box space-y-2">
              <h3 className="rel-strong">Aberto no BM, fora da fila aberta do Relatus <span className="rel-tag rel-tag-error">{apenasBm.length}</span></h3>
              <p className="rel-desc">O chamado pode estar fechado no Relatus ou em outro perfil. Confirme abrindo o chamado.</p>
              <ul className="divide-y divide-[var(--rel-line)]">
                {apenasBm.map((c) => (
                  <li key={c.cardId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <p className="rel-value min-w-0 flex-1">
                      <a href={`https://relatus.solus.inf.br/atendimentos/numero/${c.numero}`} target="_blank" rel="noreferrer" className="rel-link rel-mono inline-flex items-center gap-1">{c.numero}<ExternalLink size={12} /></a>
                      {' '}<span className="rel-strong">{c.titulo}</span>
                      <span className="rel-desc block">{[c.responsavel, c.coluna].filter(Boolean).join(' · ')}</span>
                    </p>
                    <a href={c.url} target="_blank" rel="noreferrer" className="rel-tag rel-tag-info">Abrir cartão no BM</a>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <>
          {grupos.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Contadores por grupo">
              {grupos.map((g) => (
                <button key={g.nome} type="button" onClick={() => setGrupoFoco((f) => (f === g.nome ? '' : g.nome))} aria-pressed={focado === g.nome} className={`contador-grupo ${focado === g.nome ? 'contador-grupo-ativo' : ''}`}>
                  {g.nome}<span className="contador-total">{g.itens.length}</span>
                  {bombasDoGrupo(g.itens) > 0 && <span className="contador-bomba"><Bomb size={11} />{bombasDoGrupo(g.itens)}</span>}
                </button>
              ))}
            </div>
          )}
          {!grupos.length && <p className="rel-box rel-desc">Nenhum grupo com esses filtros.</p>}
          {visiveis.map((g) => (
            <section key={g.nome} className="rel-box space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="rel-strong">{g.nome} <span className="rel-tag rel-tag-info">{g.itens.length}</span>{bombasDoGrupo(g.itens) > 0 && <span className="rel-tag rel-tag-error ml-1"><Bomb size={12} />{bombasDoGrupo(g.itens)}</span>}</h3>
                {g.operadores.length > 1 && <span className="rel-desc">{g.operadores.join(' · ')}</span>}
              </div>
              {(modo === 'repetidos' || modo === 'assunto') && correcoes.get(g.nome) && (
                <p className="rel-notice rel-notice-ok flex flex-wrap items-center gap-2">
                  <span>Já corrigido neste assunto ({correcoes.get(g.nome)!.length}):</span>
                  {correcoes.get(g.nome)!.slice(0, 5).map((c) => <Link key={c.id} href={hrefDoContexto(c.id)} className="rel-link">{c.numero}{c.revision ? ` · rev. ${c.revision}` : ''}</Link>)}
                </p>
              )}
              <ul className="divide-y divide-[var(--rel-line)]">
                {g.itens.map((i) => {
                  const contexto = porNumero.get(i.numero);
                  return (
                    <li key={i.numero} className="flex flex-wrap items-start justify-between gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="rel-value">
                          <a href={`https://relatus.solus.inf.br/atendimentos/numero/${i.numero}`} target="_blank" rel="noreferrer" className="rel-link rel-mono inline-flex items-center gap-1">{i.numero}<ExternalLink size={12} /></a>
                          {' '}<span className="rel-strong">{i.titulo}</span>
                        </p>
                        <p className="rel-desc">{[i.cliente, i.operador, i.dias === null ? '' : `aberto há ${i.dias} d`, i.status, i.modalidade].filter(Boolean).join(' · ')}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {bombasDe(i, diasAntigo, fechados).map((b) => <span key={b} className="rel-tag rel-tag-error"><Bomb size={12} />{ROTULO_BOMBA[b]}</span>)}
                        {i.destaque && <span className="rel-tag" style={{ background: DESTAQUE_RELATUS[i.destaque].cor, color: '#000' }}>{DESTAQUE_RELATUS[i.destaque].rotulo}</span>}
                        {comSla && <span className={`rel-tag ${COR_FAIXA[i.faixa]}`}>{ROTULO_FAIXA[i.faixa]}{i.horas !== null && i.horas > 0 ? ` · ${horas(i.horas)}` : ''}</span>}
                        {i.triagem && <span className="rel-tag rel-tag-alert">{i.triagem}</span>}
                        {i.local === 'correcao' && <span className="rel-tag rel-tag-alert">Pronto para corrigir</span>}
                        {contexto && <Link href={hrefDoContexto(contexto.id)} className="rel-tag rel-tag-ok">{contexto.temPr ? 'Contexto com PR' : 'Ver contexto'}</Link>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
