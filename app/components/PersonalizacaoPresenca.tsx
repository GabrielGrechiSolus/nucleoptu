'use client';

import { useEffect } from 'react';
import { collection, doc, getDoc, getDocs, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../AuthContext';
import { db } from '../../firebase';
import { INTERVALO_PRESENCA_MS } from '../presenca';
import { auth } from '../../firebase';
import { lerChamados } from '../chamados/chamadosDados';
import { lerQuadroBm } from '../chamados/bmQuadroSync';
import { lerRegistrosBm } from '../chamados/bmSync';
import { abreCopa, fechaCopa } from '../escritorio/copa';

const STATUS_KEY = (uid: string) => `nucleoptu.presenca.${uid}`;

function corDeTexto(hex: string) {
  const rgb = hex.slice(1).match(/.{2}/g)?.map((parte) => parseInt(parte, 16) / 255) ?? [0, 0, 0];
  const linear = rgb.map((canal) => canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4);
  const luminancia = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminancia > 0.42 ? '#17202a' : '#ffffff';
}

export function salvarStatusLocal(uid: string, status: string) {
  let anterior = '';
  try { anterior = localStorage.getItem(STATUS_KEY(uid)) || ''; localStorage.setItem(STATUS_KEY(uid), status); } catch { /* armazenamento opcional */ }
  const falha = (e: unknown) => console.warn('Não foi possível registrar o tempo de copa.', e);
  if (status === 'pausa' && anterior !== 'pausa') void abreCopa(uid, auth.currentUser?.displayName || auth.currentUser?.email || 'Usuário').catch(falha);
  if (anterior === 'pausa' && status !== 'pausa') void fechaCopa(uid).catch(falha);
}

export default function PersonalizacaoPresenca() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) { document.documentElement.removeAttribute('data-user-accent'); return; }
    let ativo = true;
    const atualizarTema = async () => {
      try {
        const perfil = await getDoc(doc(db, 'profiles', user.uid));
        const cor = perfil.data()?.accentColor;
        if (ativo && typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor)) {
          document.documentElement.style.setProperty('--user-accent', cor);
          document.documentElement.style.setProperty('--user-accent-contrast', corDeTexto(cor));
          document.documentElement.dataset.userAccent = 'true';
        }
      } catch (e) { console.warn('Não foi possível carregar a personalização visual.', e); }
    };
    let avatarSalvo: string | undefined;
    let ultimoPing = 0;
    const ping = async () => {
      try {
        const ref = doc(db, 'user_presence', user.uid);
        if (avatarSalvo === undefined && !user.photoURL) avatarSalvo = String((await getDoc(ref)).data()?.avatar ?? '');
        let status = 'online';
        try { status = localStorage.getItem(STATUS_KEY(user.uid)) || 'online'; } catch { /* opcional */ }
        if (!['online', 'ocupado', 'ausente', 'nao-perturbe', 'ferias', 'folga', 'pausa'].includes(status)) status = 'online';
        await setDoc(ref, { uid: user.uid, name: user.displayName || user.email || 'Usuário', email: user.email || '', status, lastSeenAt: serverTimestamp(), avatar: user.photoURL || avatarSalvo || '' }, { merge: true });
        ultimoPing = Date.now();
      } catch (e) { console.warn('Presença indisponível; verifique as regras do Firestore.', e); }
    };
    void atualizarTema(); void ping();
    const timer = window.setInterval(() => { void ping(); }, INTERVALO_PRESENCA_MS);
    const aoVoltar = () => { if (document.visibilityState === 'visible' && Date.now() - ultimoPing >= INTERVALO_PRESENCA_MS) void ping(); };
    document.addEventListener('visibilitychange', aoVoltar);
    const perfilListener = () => void atualizarTema();
    window.addEventListener('nucleoptu-perfil-salvo', perfilListener);
    return () => { ativo = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', aoVoltar); window.removeEventListener('nucleoptu-perfil-salvo', perfilListener); };
  }, [user]);
  return null;
}

export async function carregarFontesChat() {
  const fontes: { tipo: string; id: string; titulo: string; url: string }[] = [];
  const carregar = async (colecao: string, tipo: string, mapear: (id: string, data: Record<string, any>) => { titulo: string; url: string } | null) => {
    try {
      const snap = await getDocs(collection(db, colecao));
      snap.docs.forEach(d => { const item = mapear(d.id, d.data()); if (item?.titulo) fontes.push({ tipo, id: d.id, ...item }); });
    } catch { /* sem permissão, os demais tipos seguem disponíveis */ }
  };
  const carregarContextosEPrs = async () => {
    try {
      (await lerChamados()).forEach((chamado) => {
        const docChamado = { id: chamado.id };
        const d = chamado as unknown as Record<string, any>;
        const numero = String(d.numero || docChamado.id);
        fontes.push({ tipo: 'Contexto', id: docChamado.id, titulo: `Chamado ${numero} · ${d.cliente || ''} · ${d.assunto || ''}`.trim(), url: `/chamados?chamado=${encodeURIComponent(docChamado.id)}` });
        (Array.isArray(d.prs) ? d.prs : []).forEach((pr: Record<string, any>) => {
          if (!pr?.numero) return;
          const repo = pr.repo ? `${pr.repo} ` : '';
          fontes.push({ tipo: 'PR', id: `${pr.repo || 'repo'}#${pr.numero}`, titulo: `${repo}#${pr.numero} · ${d.numero || docChamado.id} · ${d.assunto || ''}`.trim(), url: pr.url || `/chamados?chamado=${encodeURIComponent(docChamado.id)}` });
        });
      });
    } catch { /* os demais tipos continuam pesquisáveis */ }
  };
  const carregarCartoesBm = async () => {
    try {
      Object.values(await lerRegistrosBm()).forEach((registro) => {
        const d = registro as unknown as Record<string, any>;
        const titulo = `BM #${d.cardId || d.chamado} · ${d.resumo?.titulo || d.cartao?.titulo || d.chamado || ''}`;
        if (d.encontrado) fontes.push({ tipo: 'Cartão BM', id: String(d.chamado), titulo, url: `/chamados?aba=regras&cartao=${d.cardId || ''}` });
      });
    } catch { /* os demais tipos continuam pesquisáveis */ }
    try {
      (await lerQuadroBm()).cartoes.forEach((cartao) => {
        const d = cartao as unknown as Record<string, any>;
        const titulo = `BM #${d.cardId} · ${d.numero || ''} · ${d.titulo || ''}`.trim();
        fontes.push({ tipo: 'Cartão BM', id: String(d.cardId), titulo, url: `/chamados?aba=regras&cartao=${encodeURIComponent(String(d.cardId))}` });
      });
    } catch { /* os demais tipos continuam pesquisáveis */ }
  };
  await Promise.all([
    carregarContextosEPrs(),
    carregarCartoesBm(),
    carregar('notices', 'Aviso', (id, d) => d.active === false ? null : ({ titulo: d.title || 'Aviso', url: `/notice-board/${id}` })),
    carregar('usefulLinks', 'Link', (id, d) => ({ titulo: d.title || d.name || 'Link útil', url: d.url || '/links' })),
  ]);
  try {
    const token = await (auth.currentUser as unknown as { getIdToken(): Promise<string> } | null)?.getIdToken();
    if (token) {
      const response = await fetch('/api/conexoes', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
      if (response.ok) {
        const payload = await response.json();
        (payload.clientes || []).forEach((c: Record<string, any>) => { if (c.id && c.nome) fontes.push({ tipo: 'Conexão', id: String(c.id), titulo: String(c.nome), url: '/client-connections' }); });
      }
    }
  } catch { /* conexões indisponíveis não bloqueiam as demais menções */ }
  return [...new Map(fontes.map(f => [`${f.tipo}:${f.id}`, f])).values()]
    .sort((a, b) => a.tipo.localeCompare(b.tipo, 'pt-BR') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}


export async function carregarUsuariosNucleo() {
  const snap = await getDocs(collection(db, 'profiles'));
  return snap.docs.map((d) => {
    const perfil = d.data();
    return {
      uid: d.id,
      name: String(perfil.name || perfil.displayName || perfil.email || 'Usuário'),
      email: String(perfil.email || ''),
      avatar: String(perfil.avatar || ''),
      gitUser: String(perfil.gitUser || ''),
      mesaId: String(perfil.mesaId || ''),
      assentoId: String(perfil.assentoId || ''),
      homeOfficeDays: Array.isArray(perfil.homeOfficeDays)
        ? perfil.homeOfficeDays.filter((dia: unknown): dia is number => Number.isInteger(dia) && Number(dia) >= 0 && Number(dia) <= 6)
        : [],
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
