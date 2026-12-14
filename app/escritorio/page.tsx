'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, arrayRemove, arrayUnion, collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { BellRing, Building2, CalendarClock, Coffee, History, LoaderCircle, Plus, Send, Settings2, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { db } from '../../firebase';
import withAuth from '../components/withAuth';
import { carregarFontesChat, carregarUsuariosNucleo, salvarStatusLocal } from '../components/PersonalizacaoPresenca';
import { corresponde } from '../busca/motor';
import LousaEquipe from './LousaEquipe';
import PlantaEscritorio from './PlantaEscritorio';
import { lerChamados } from '../chamados/chamadosDados';
import { resolvidosHoje } from './nucleos';
import QuadrosEscritorio from './QuadrosEscritorio';
import { podeVerRelatus } from '../chamados/relatusAcesso';
import SalasReuniao, { type SalaAberta } from './SalasReuniao';
import { STATUS, ativo, nomeDe, rotuloDe, type Pessoa, type Status } from './comum';
import HistoricoReunioes from './HistoricoReunioes';
import PlantonistaAgora from '../plantao/PlantonistaAgora';
import { salaDaReuniao } from './planta';
import { adicionaNucleo, removeNucleo } from './nucleos';
import { MESAS_PADRAO, lePlanta, mudaCadeiras, removeMesa, type Lado, type Planta, type ReuniaoProgramada } from './planta';

type Fonte = { tipo: string; id: string; titulo: string; url: string };
type ConviteCafe = { id: string; anfitriaoUid: string; anfitriaoNome: string; convidados: string[]; mensagem?: string; aceitaram?: string[]; recusaram?: string[] };

const ROTULO_FONTE: Record<string, string> = { Contexto: 'Chamado', PR: 'PR', 'Cartão BM': 'Cartão BM' };
const codigo = (e: unknown) => (e as { code?: string })?.code || 'Firestore';

function EscritorioPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [presencas, setPresencas] = useState<Pessoa[]>([]);
  const [fontes, setFontes] = useState<Fonte[]>([]);
  const [trabalhoId, setTrabalhoId] = useState('');
  const [status, setStatus] = useState<Status>('online');
  const [filtro, setFiltro] = useState('');
  const [tipoTrabalho, setTipoTrabalho] = useState('');
  const [erro, setErro] = useState('');
  const [erroUsuarios, setErroUsuarios] = useState('');
  const [reunindo, setReunindo] = useState(false);
  const [convitesCafe, setConvitesCafe] = useState<ConviteCafe[]>([]);
  const [finalizadas, setFinalizadas] = useState<Record<string, string>>({});
  const [salas, setSalas] = useState<SalaAberta[]>([]);
  const [planta, setPlanta] = useState<Planta>({ mesas: MESAS_PADRAO, removidos: [], reunioes: [], nucleos: {} });
  const [configurando, setConfigurando] = useState(false);
  const [salvandoPlanta, setSalvandoPlanta] = useState(false);
  const [modalCafe, setModalCafe] = useState(false);
  const [selecionadosCafe, setSelecionadosCafe] = useState<string[]>([]);
  const [mensagemCafe, setMensagemCafe] = useState('');
  const [enviandoCafe, setEnviandoCafe] = useState(false);
  const [salvandoAssento, setSalvandoAssento] = useState(false);
  const [mensagemAssento, setMensagemAssento] = useState('');
  const [avisoMesa, setAvisoMesa] = useState('');
  const primeiraMudancaMesa = useRef(true);
  const idsMudancasMesaVistos = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return;
    const p = onSnapshot(collection(db, 'user_presence'), (s) => setPresencas(s.docs.map((d) => ({ uid: d.id, ...d.data() } as Pessoa))), (e) => setErro('Presença indisponível: ' + e.code));
    const mudancasMesa = onSnapshot(collection(db, 'office_seat_changes'), (snap) => {
      if (primeiraMudancaMesa.current) { primeiraMudancaMesa.current = false; return; }
      const novas = snap.docs.filter((d) => !idsMudancasMesaVistos.current.has(d.id)).map((d) => d.data()).filter((d) => d.uid !== user.uid);
      idsMudancasMesaVistos.current = new Set(snap.docs.map((d) => d.id));
      const recente = novas[0];
      if (recente) { setAvisoMesa(`${recente.nome || 'Um colega'} mudou de lugar para ${recente.mesaNome}, assento ${recente.assentoNome}.`); window.setTimeout(() => setAvisoMesa(''), 9000); }
    });
    let cancelado = false;
    void carregarUsuariosNucleo().then((lista) => { if (!cancelado) setPessoas(lista); }).catch((e) => setErroUsuarios('Não foi possível carregar os usuários cadastrados (' + codigo(e) + ').'));
    let enviados: ConviteCafe[] = [];
    let recebidos: ConviteCafe[] = [];
    const atualizaConvites = () => setConvitesCafe([...new Map([...enviados, ...recebidos].map((c) => [c.id, c])).values()]);
    const c1 = onSnapshot(query(collection(db, 'office_coffee_invites'), where('anfitriaoUid', '==', user.uid)), (s) => { enviados = s.docs.map((d) => ({ id: d.id, ...d.data() } as ConviteCafe)); atualizaConvites(); }, (e) => setErro('Convites para café indisponíveis: ' + e.code));
    const c2 = onSnapshot(query(collection(db, 'office_coffee_invites'), where('convidados', 'array-contains', user.uid)), (s) => { recebidos = s.docs.map((d) => ({ id: d.id, ...d.data() } as ConviteCafe)); atualizaConvites(); }, (e) => setErro('Convites para café indisponíveis: ' + e.code));
    const fim = onSnapshot(query(collection(db, 'office_meetings'), where('status', 'in', ['encerrada', 'excluida'])), (s) => setFinalizadas(Object.fromEntries(s.docs.map((d) => [d.id, String(d.data().status)]))), () => undefined);
    const r = onSnapshot(query(collection(db, 'office_meetings'), where('status', '==', 'aberta')), (s) => setSalas(s.docs.map((d) => ({ id: d.id, membros: [], ...d.data() } as SalaAberta)).sort((a, b) => (b.criadaEm?.toDate?.().getTime() ?? 0) - (a.criadaEm?.toDate?.().getTime() ?? 0))), (e) => setErro('Salas de reunião indisponíveis: ' + e.code));
    const layout = onSnapshot(doc(db, 'office_layout', 'planta'), (s) => setPlanta(lePlanta((s as unknown as { data: () => Record<string, unknown> | undefined }).data())), (e) => setErro('Não foi possível carregar a configuração do escritório (' + e.code + ').'));
    void carregarFontesChat().then(setFontes);
    let salvo: Status = 'online';
    try { salvo = (localStorage.getItem('nucleoptu.presenca.' + user.uid) as Status) || 'online'; } catch {}
    if (STATUS.some((s) => s.value === salvo)) setStatus(salvo);
    return () => { cancelado = true; p(); mudancasMesa(); c1(); c2(); r(); fim(); layout(); };
  }, [user]);

  const todas = useMemo(() => {
    const mapa = new Map(pessoas.map((p) => [p.uid, p]));
    presencas.forEach((p) => mapa.set(p.uid, { ...mapa.get(p.uid), ...p }));
    return [...mapa.values()];
  }, [pessoas, presencas]);
  const removidos = useMemo(() => new Set(planta.removidos), [planta.removidos]);
  const equipe = useMemo(() => todas.filter((p) => !removidos.has(p.uid)), [todas, removidos]);
  const [chamados, setChamados] = useState<Awaited<ReturnType<typeof lerChamados>>>([]);
  useEffect(() => { void lerChamados().then(setChamados).catch(() => undefined); }, []);
  const resolvidos = useMemo(() => Object.fromEntries(equipe.map((p) => [p.uid, resolvidosHoje(chamados, p.gitUser, new Date())])), [equipe, chamados]);
  const emReuniao = useMemo(() => new Set(salas.flatMap((s) => s.membros ?? [])), [salas]);
  const self = equipe.find((p) => p.uid === user?.uid);
  const emAtividade = equipe.filter(ativo).length;
  const meuNome = user?.displayName || user?.email || 'Usuário';
  const homeHoje = (p: Pessoa) => p.homeOfficeDays?.includes(new Date().getDay()) === true;

  const filtraFontes = fontes.filter((f) => f.tipo in ROTULO_FONTE && (!tipoTrabalho || f.tipo === tipoTrabalho) && corresponde([f.id, f.tipo, f.titulo, f.url], filtro.trim())).slice(0, 60);

  const atualizar = async (novoStatus: Status, novoTrabalho?: Fonte | null) => {
    if (!user) return;
    setStatus(novoStatus);
    salvarStatusLocal(user.uid, novoStatus);
    const item = novoTrabalho === undefined ? self?.workingOn : novoTrabalho ? { titulo: novoTrabalho.titulo, tipo: ROTULO_FONTE[novoTrabalho.tipo] || novoTrabalho.tipo, url: novoTrabalho.url } : null;
    try { await setDoc(doc(db, 'user_presence', user.uid), { uid: user.uid, name: meuNome, email: user.email || '', avatar: user.photoURL || '', status: novoStatus, lastSeenAt: serverTimestamp(), workingOn: item || null }, { merge: true }); }
    catch (e) { setErro('Não foi possível salvar seu status ou trabalho (' + codigo(e) + ').'); }
  };

  const salvarPlanta = async (patch: Partial<Planta>) => {
    if (!user || salvandoPlanta) return;
    setSalvandoPlanta(true);
    try {
      await setDoc(doc(db, 'office_layout', 'planta'), { ...patch, atualizadoEm: serverTimestamp(), atualizadoPor: user.uid }, { merge: true });
      setPlanta((atual) => ({ ...atual, ...patch }));
    } catch (e) {
      setErro('Não foi possível salvar a configuração do escritório (' + codigo(e) + ').');
    } finally { setSalvandoPlanta(false); }
  };

  const escolherAssento = async (mesaId: string, assentoId: string) => {
    if (!user || salvandoAssento) return;
    const mesa = planta.mesas.find((m) => m.id === mesaId);
    const assentoNome = assentoId.split('-').at(-1)?.toUpperCase() || assentoId;
    setSalvandoAssento(true);
    setMensagemAssento('');
    try {
      await setDoc(doc(db, 'profiles', user.uid), { mesaId, assentoId }, { merge: true });
      await addDoc(collection(db, 'office_seat_changes'), { uid: user.uid, nome: meuNome, mesaId, mesaNome: mesa?.nome || mesaId, assentoId, assentoNome, criadoEm: serverTimestamp() });
      setPessoas((atual) => atual.map((p) => (p.uid === user.uid ? { ...p, mesaId, assentoId } : p)));
      setMensagemAssento(`Seu lugar agora é ${mesa?.nome}, assento ${assentoNome}.`);
    } catch (e) {
      setMensagemAssento(`Não foi possível salvar seu lugar (${codigo(e)}).`);
    } finally { setSalvandoAssento(false); }
  };

  const eliminar = (p: Pessoa) => {
    if (!window.confirm(`Eliminar ${nomeDe(p)} do escritório? A pessoa some dos lugares, da copa e dos convites. Dá para restaurar depois.`)) return;
    void salvarPlanta({ removidos: [...planta.removidos, p.uid] });
  };

  const entrarSala = async (salaId: string, nome: string) => {
    if (!user) return;
    const programada = planta.reunioes.find((r) => salaId.startsWith(`reuniao-${r.id}-`));
    const ref = doc(db, 'office_meetings', salaId);
    try {
      try { await updateDoc(ref, { membros: arrayUnion(user.uid) }); }
      catch (e) {
        if (codigo(e) !== 'not-found') throw e;
        await setDoc(ref, { dia: salaId.match(/(\d{4}-\d{2}-\d{2})$/)?.[1] ?? new Date().toLocaleDateString('en-CA'), inicio: programada?.inicio ?? '', fim: programada?.fim ?? '', anfitriaoUid: user.uid, anfitriaoNome: meuNome, nome: nome || `Reunião de ${meuNome}`, ...(programada?.link ? { link: programada.link } : {}), ...(programada?.gravacoes ? { gravacoes: programada.gravacoes } : {}), membros: [user.uid], status: 'aberta', criadaEm: serverTimestamp() });
      }
      router.push(`/chat?sala=${encodeURIComponent(salaId)}`);
    } catch (e) { setErro('Não foi possível entrar na reunião (' + codigo(e) + ').'); }
  };

  const convocar = async () => {
    if (!user) return;
    setReunindo(true);
    setErro('');
    try {
      const sala = await addDoc(collection(db, 'office_meetings'), { anfitriaoUid: user.uid, anfitriaoNome: meuNome, nome: `Reunião de ${meuNome}`, membros: [user.uid], status: 'aberta', criadaEm: serverTimestamp() });
      await addDoc(collection(db, 'chat_messages'), { uid: user.uid, autor: meuNome, texto: 'Convocação para reunião da equipe. Entre na sala pelo link abaixo.', tipo: 'reuniao', refs: [{ tipo: 'Sala de reunião', id: sala.id, titulo: 'Entrar na reunião', url: `/chat?sala=${encodeURIComponent(sala.id)}` }], createdAt: serverTimestamp() });
      router.push(`/chat?sala=${encodeURIComponent(sala.id)}`);
    } catch (e) { setErro('Não foi possível convocar o time (' + codigo(e) + ').'); }
    finally { setReunindo(false); }
  };

  const enviarConviteCafe = async () => {
    if (!user || !selecionadosCafe.length) return;
    setEnviandoCafe(true);
    setErro('');
    try {
      await addDoc(collection(db, 'office_coffee_invites'), { anfitriaoUid: user.uid, anfitriaoNome: meuNome, convidados: selecionadosCafe, mensagem: mensagemCafe.trim(), aceitaram: [], recusaram: [], criadoEm: serverTimestamp() });
      setSelecionadosCafe([]);
      setMensagemCafe('');
      setModalCafe(false);
    } catch (e) { setErro('Não foi possível enviar o convite (' + codigo(e) + ').'); }
    finally { setEnviandoCafe(false); }
  };

  const responderCafe = async (convite: ConviteCafe, aceitou: boolean) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'office_coffee_invites', convite.id), { aceitaram: aceitou ? arrayUnion(user.uid) : arrayRemove(user.uid), recusaram: aceitou ? arrayRemove(user.uid) : arrayUnion(user.uid) });
      if (aceitou) await atualizar('pausa');
    } catch (e) { setErro('Não foi possível registrar sua resposta (' + codigo(e) + ').'); }
  };

  const colegas = equipe.filter((p) => p.uid !== user?.uid);
  const nomeDoUid = (uid: string) => { const p = equipe.find((x) => x.uid === uid); return p ? nomeDe(p) : ''; };

  return <main className="min-h-full p-4 sm:p-6 lg:p-8">
    {avisoMesa && <div role="status" className="rel-notice rel-notice-alert fixed right-4 top-20 z-50 shadow-lg">{avisoMesa}</div>}
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="rel-box flex flex-wrap items-center justify-between gap-4 border border-[var(--rel-line)]">
        <div><h1 className="rel-title text-2xl"><Building2 size={25} /> Escritório virtual</h1><p className="rel-desc">{emAtividade} pessoa(s) com presença recente. Clique num colega para conversar.</p></div>
        <div className="flex flex-wrap gap-2">
          <button className="rel-btn rel-btn-outline" onClick={() => setModalCafe(true)}><Coffee size={17} /> Chamar para café</button>
          <button className="rel-btn rel-btn-primary" disabled={reunindo} onClick={() => void convocar()}>{reunindo ? <LoaderCircle className="animate-spin" size={17} /> : <BellRing size={17} />} Chamar todos para reunião</button>
        </div>
      </header>
      {erro && <div className="rel-notice rel-notice-error">{erro}</div>}

      <PlantonistaAgora />

      <LousaEquipe />

      <QuadrosEscritorio pessoas={equipe} programadas={planta.reunioes.filter((r) => !finalizadas[salaDaReuniao(r, new Date())])} abertas={salas} podeFila={podeVerRelatus(user?.email)} onEntrar={(id, nome) => void entrarSala(id, nome)} />

      <section className="rel-box border border-[var(--rel-line)]">
        <div className="rel-section-head">
          <div><h2 className="font-semibold">Lugares</h2><p className="rel-desc">Escolha uma cadeira vazia. O balão azul mostra o chamado que a pessoa está consultando no Relatus.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" aria-pressed={configurando} onClick={() => setConfigurando((v) => !v)}><Settings2 size={15} />{configurando ? 'Concluir configuração' : 'Configurar escritório'}</button>
            {configurando && <button type="button" className="rel-btn rel-btn-primary rel-btn-sm" disabled={salvandoPlanta} onClick={() => void salvarPlanta({ mesas: adicionaNucleo(planta.mesas) })}><Plus size={15} /> Adicionar núcleo</button>}
            {configurando && <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" disabled={salvandoPlanta} onClick={() => void salvarPlanta({ mesas: [...planta.mesas, { id: `mesa-${Date.now()}`, nome: `Mesa ${planta.mesas.length + 1}`, norte: 4, sul: 4 }] })}><Plus size={15} /> Adicionar mesa</button>}
          </div>
        </div>
        <PlantaEscritorio
          resolvidos={resolvidos}
          emReuniao={emReuniao}
          nomesNucleos={planta.nucleos}
          onRemoverNucleo={(id, nome) => { if (window.confirm(`Remover o ${nome} e todas as mesas dele? Quem estava sentado nelas precisará escolher outro lugar.`)) void salvarPlanta(removeNucleo(planta.mesas, planta.nucleos, id)); }}
          onRenomearNucleo={(id, nome) => void salvarPlanta({ nucleos: { ...planta.nucleos, [id]: nome } })}
          mesas={planta.mesas}
          pessoas={equipe}
          removidos={todas.filter((p) => removidos.has(p.uid))}
          meuUid={user?.uid}
          configurando={configurando}
          salvando={salvandoPlanta || salvandoAssento}
          onEscolher={(m, a) => void escolherAssento(m, a)}
          onCadeiras={(m, lado: Lado, passo) => void salvarPlanta({ mesas: mudaCadeiras(planta.mesas, m, lado, passo) })}
          onRemoverMesa={(m) => void salvarPlanta({ mesas: removeMesa(planta.mesas, m) })}
          onEliminar={eliminar}
          onRestaurar={(uid) => void salvarPlanta({ removidos: planta.removidos.filter((x) => x !== uid) })}
        />
        <p className="rel-desc mt-2">{planta.mesas.length} mesas · {planta.mesas.reduce((t, m) => t + m.norte + m.sul, 0)} lugares · {salvandoAssento ? 'Salvando seu lugar...' : mensagemAssento || (self?.mesaId ? `Seu lugar: ${planta.mesas.find((m) => m.id === self.mesaId)?.nome || self.mesaId}` : 'Você ainda não escolheu um lugar')}</p>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rel-box border border-[var(--rel-line)]">
          <div className="rel-section-head"><div><h2 className="flex items-center gap-2 font-semibold"><CalendarClock size={18} /> Salas de reunião</h2><p className="rel-desc">As salas abrem sozinhas nos dias e horários programados.</p></div></div>
          <SalasReuniao programadas={planta.reunioes} finalizadas={finalizadas} abertas={salas} pessoas={equipe} meuUid={user?.uid} configurando={configurando} salvando={salvandoPlanta} onEntrar={(id, nome) => void entrarSala(id, nome)} onSalvar={(reunioes: ReuniaoProgramada[]) => void salvarPlanta({ reunioes })} />
        </section>
        <section className="rel-box border border-[var(--rel-line)]">
          <div className="rel-section-head"><div><h2 className="flex items-center gap-2 font-semibold"><Coffee size={18} /> Copa</h2><p className="rel-desc">Ao ir para a copa, seu chamado fica em standby; ao abrir um chamado, você volta sozinho.</p></div><button type="button" className="rel-btn rel-btn-primary rel-btn-sm" onClick={() => void atualizar(status === 'pausa' ? 'online' : 'pausa')}><Coffee size={15} />{status === 'pausa' ? 'Voltar à mesa' : 'Ir para a copa'}</button></div>
          {!convitesCafe.length && <p className="rel-desc mt-3">Nenhum convite para café.</p>}
          {convitesCafe.length > 0 && <div className="mt-3 grid gap-2">{convitesCafe.map((c) => {
            const recebido = c.anfitriaoUid !== user?.uid;
            const resposta = c.aceitaram?.includes(user?.uid || '') ? 'Você topou' : c.recusaram?.includes(user?.uid || '') ? 'Você não vai' : '';
            const toparam = (c.aceitaram || []).map(nomeDoUid).filter(Boolean);
            return <article key={c.id} className="rounded-lg border border-[var(--rel-line)] p-3">
              <strong className="text-sm">{recebido ? `${c.anfitriaoNome} chamou você para um café` : 'Seu convite para o café'}</strong>
              <p className="rel-desc">{c.mensagem || 'Pausa rápida para conversar.'} · Toparam: {toparam.length ? toparam.join(', ') : 'aguardando'}</p>
              {recebido && <div className="mt-2 flex flex-wrap items-center gap-2">{resposta && <span className="rel-tag rel-tag-ok">{resposta}</span>}<button className="rel-btn rel-btn-primary rel-btn-sm" onClick={() => void responderCafe(c, true)}>Topar</button><button className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => void responderCafe(c, false)}>Não vou</button></div>}
            </article>;
          })}</div>}
        </section>
      </div>

      <section className="rel-box border border-[var(--rel-line)]">
        <div className="rel-section-head"><div><h2 className="flex items-center gap-2 font-semibold"><History size={18} /> Histórico de reuniões</h2><p className="rel-desc">Quem participou, link da gravação e ata de cada reunião. Qualquer pessoa pode completar o registro.</p></div></div>
        <div className="mt-3"><HistoricoReunioes pessoas={equipe} /></div>
      </section>

      <section className="rel-box border border-[var(--rel-line)]">
        <div className="rel-section-head"><div><h2 className="font-semibold">Minha mesa</h2><p className="rel-desc">Seu status e o que está fazendo agora. Ao consultar um chamado no Relatus, ele aparece sozinho no seu lugar.</p></div></div>
        <div className="mt-3 grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
          <label className="rel-field"><span className="rel-label">Meu status</span><select className="rel-input" value={status} onChange={(e) => void atualizar(e.target.value as Status)}>{STATUS.map((s) => <option value={s.value} key={s.value}>{s.label}</option>)}</select></label>
          <div className="rel-field">
            <label className="rel-label" htmlFor="busca-trabalho">Estou trabalhando em</label>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_auto]">
              <input id="busca-trabalho" className="rel-input" placeholder="Buscar por número, título, cliente ou repositório..." value={filtro} onChange={(e) => setFiltro(e.target.value)} />
              <select className="rel-input" aria-label="Tipo de trabalho" value={tipoTrabalho} onChange={(e) => setTipoTrabalho(e.target.value)}><option value="">Todos os tipos</option><option value="Contexto">Chamados</option><option value="PR">PRs</option><option value="Cartão BM">Cartões BM</option></select>
              <button className="rel-btn rel-btn-outline" disabled={!trabalhoId} onClick={() => { const f = fontes.find((x) => x.tipo + ':' + x.id === trabalhoId); if (f) void atualizar(status, f); }}>Atualizar</button>
            </div>
            {(filtro.trim() || tipoTrabalho) && <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg border border-[var(--rel-line)] bg-[var(--rel-surface)] p-1" role="listbox" aria-label="Referências encontradas">
              {filtraFontes.length ? filtraFontes.map((f) => <button key={f.tipo + f.id} type="button" role="option" aria-selected={trabalhoId === f.tipo + ':' + f.id} onClick={() => setTrabalhoId(f.tipo + ':' + f.id)} className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-[var(--rel-bg)]"><span className={'rel-ref-tag ' + (f.tipo === 'PR' ? 'rel-ref-tag-pr' : f.tipo === 'Cartão BM' ? 'rel-ref-tag-bm' : 'rel-ref-tag-chamado')}>{ROTULO_FONTE[f.tipo]}</span><span className="min-w-0 flex-1 truncate text-sm">{f.titulo}</span><span className="shrink-0 text-xs text-[var(--rel-muted)]">{f.id}</span></button>) : <p className="px-3 py-2 text-sm text-[var(--rel-muted)]">{fontes.length ? 'Nenhuma referência corresponde aos filtros.' : 'Nenhuma referência foi carregada.'}</p>}
            </div>}
            {self?.workingOn?.titulo && <p className="mt-1 text-xs text-[var(--rel-muted)]">Agora: {self.workingOn.tipo} · {self.workingOn.titulo}</p>}
          </div>
        </div>
      </section>

      {modalCafe && <div className="rel-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalCafe(false); }}><section className="rel-modal rel-modal-sm" role="dialog" aria-modal="true" aria-labelledby="convite-cafe-titulo"><header className="rel-modal-head"><div><h2 id="convite-cafe-titulo" className="rel-title"><Coffee size={20} /> Chamar para um café</h2><p className="rel-desc">Escolha quem você quer convidar.</p></div><button className="rel-btn rel-btn-icon" aria-label="Fechar" onClick={() => setModalCafe(false)}><X size={18} /></button></header><div className="rel-modal-body"><div className="max-h-64 overflow-y-auto">{colegas.map((p) => <label key={p.uid} className="rel-check"><input type="checkbox" checked={selecionadosCafe.includes(p.uid)} onChange={(e) => setSelecionadosCafe(e.target.checked ? [...selecionadosCafe, p.uid] : selecionadosCafe.filter((uid) => uid !== p.uid))} /><span className="rel-check-body"><strong>{nomeDe(p)}</strong><span className="rel-check-note">{rotuloDe(p)}{homeHoje(p) ? ' · Home office hoje' : ''}</span></span></label>)}{!colegas.length && <p className="rel-empty">{erroUsuarios || 'Ainda não há outros usuários cadastrados.'}</p>}</div><label className="rel-field"><span className="rel-label">Mensagem (opcional)</span><input className="rel-input" value={mensagemCafe} onChange={(e) => setMensagemCafe(e.target.value)} placeholder="Ex.: pausa às 15h?" /></label></div><footer className="rel-modal-foot"><span className="rel-desc">{selecionadosCafe.length} pessoa(s) selecionada(s)</span><button className="rel-btn rel-btn-primary" disabled={!selecionadosCafe.length || enviandoCafe} onClick={() => void enviarConviteCafe()}>{enviandoCafe ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />} Enviar convite</button></footer></section></div>}
    </div>
  </main>;
}

export default withAuth(EscritorioPage);
