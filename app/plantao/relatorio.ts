import { urlSegura } from '../escritorio/url';
import type { Anexo } from './mensagem';
import { mesmaPessoa, type Atualizacao, type Plantao } from './modelo';

export interface Documento {
  descricao: string;
  url: string;
}

export interface Atendimento {
  id: string;
  uid: string;
  analista: string;
  tipo: 'update' | 'acionamento';
  data: string;
  cliente: string;
  motivo: string;
  solucao: string;
  revisaoOrigem: string;
  revisaoDestino: string;
  agendada: boolean;
  chamados: string[];
  prs: string[];
  documentos: Documento[];
  pendencia: string;
  atualizacaoId: string;
}

export type Bloco = { tipo: 'titulo' | 'paragrafo'; texto: string } | { tipo: 'lista'; itens: string[] };

export function blocosDeTexto(texto: string): Bloco[] {
  const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  const item = (l = '') => /^[•\-*]\s+/.test(l);
  return linhas.reduce<Bloco[]>((blocos, linha, i) => {
    if (!item(linha)) return [...blocos, { tipo: item(linhas[i + 1]) && linha.length <= 90 && !linha.endsWith('.') ? 'titulo' : 'paragrafo', texto: linha }];
    const valor = linha.replace(/^[•\-*]\s+/, '');
    const ultimo = blocos[blocos.length - 1];
    if (ultimo?.tipo === 'lista') ultimo.itens.push(valor);
    else blocos.push({ tipo: 'lista', itens: [valor] });
    return blocos;
  }, []);
}

export function validaAtendimento(a: Omit<Atendimento, 'id'>): string {
  if (!a.data) return 'Informe a data.';
  if (!a.cliente.trim()) return 'Informe o cliente.';
  if (!a.motivo.trim()) return 'Informe o motivo do acionamento.';
  if (!a.solucao.trim()) return 'Informe a solução aplicada.';
  return '';
}

export function novoChamado(texto: string): string | null {
  const limpo = texto.replace(/[.\s]/g, '');
  return /^\d{5,12}$/.test(limpo) ? limpo : null;
}

export function novoPr(texto: string): string | null {
  const t = texto.trim();
  const url = /^https:\/\/github\.com\/[\w.-]+\/([\w.-]+)\/pull\/(\d+)/.exec(t);
  if (url) return `${url[1]}#${url[2]}`;
  return /^[\w.-]+#\d+$/.test(t) ? t : null;
}

export function leDocumentos(texto: string): Documento[] {
  return texto.split('\n').flatMap((linha) => {
    const achado = /https:\/\/\S+/.exec(linha);
    const url = achado ? urlSegura(achado[0]) : '';
    if (!url) return [];
    return [{ descricao: linha.replace(achado![0], '').trim() || url, url }];
  });
}

export const textoDosDocumentos = (docs: Documento[]) => docs.map((d) => (d.descricao === d.url ? d.url : `${d.descricao} ${d.url}`)).join('\n');

const somaDias = (iso: string, dias: number) => new Date(Date.parse(iso) + dias * 86_400_000).toISOString().slice(0, 10);

export function periodoPadrao(escala: Plantao[], analista: string, hoje: string): { inicio: string; fim: string } {
  const meu = escala.filter((p) => mesmaPessoa(analista, p.nome) && p.inicio <= hoje && hoje <= somaDias(p.fim, 7)).sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
  if (meu) return { inicio: meu.inicio, fim: somaDias(meu.fim, 1) };
  const segunda = somaDias(hoje, -((new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7));
  return { inicio: segunda, fim: somaDias(segunda, 7) };
}

const dia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
export const linkDoPr = (pr: string) => `https://github.com/solussaude/${pr.replace('#', '/pull/')}`;

function campos(a: Atendimento): [string, string][] {
  const revisao: [string, string] =
    a.tipo === 'update'
      ? ['Versão/Revisão Origem e Destino', [a.revisaoOrigem, a.revisaoDestino].filter(Boolean).join(' -> ')]
      : ['Versão/Revisão do cliente', a.revisaoOrigem];
  const linhas: [string, string][] = [
    ['Motivo do acionamento', a.motivo],
    ['Solução aplicada', a.solucao],
    revisao,
    ...(a.tipo === 'update' ? ([['Atualização agendada?', a.agendada ? 'Sim' : 'Não']] as [string, string][]) : []),
    ['Chamados', a.chamados.join(', ')],
    ['PRs', a.prs.map(linkDoPr).join(', ')],
    ['Documentos', a.documentos.map((d) => (d.descricao === d.url ? d.url : `${d.descricao}: ${d.url}`)).join('; ')],
    ['Pendência', a.pendencia],
  ];
  return linhas.filter(([rotulo, valor]) => valor || !['Chamados', 'PRs', 'Documentos', 'Pendência'].includes(rotulo));
}

const escapa = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const comLinks = (t: string) => escapa(t).replace(/https:\/\/[^\s,;<]+/g, (u) => `<a href="${u}">${u}</a>`).replace(/\n/g, '<br>');
const rotulado = (rotulo: string, valor: string) => `${rotulo}${rotulo.endsWith('?') ? '' : ':'} ${valor}`;

export interface PedidoRelatorio {
  lista: Atendimento[];
  agenda: Atualizacao[];
  uid: string;
  analista: string;
  outras: string;
  inicio: string;
  fim: string;
  imagens?: Record<string, Anexo[]>;
}

export function montaRelatorio({ lista, agenda, uid, analista, outras, inicio, fim, imagens = {} }: PedidoRelatorio) {
  const noPeriodo = (d: string) => d.slice(0, 10) >= inicio && d.slice(0, 10) <= fim;
  const meus = lista.filter((a) => a.uid === uid && noPeriodo(a.data)).sort((a, b) => a.data.localeCompare(b.data));
  const semRegistro = agenda
    .filter((a) => noPeriodo(a.inicio) && mesmaPessoa(a.responsavel, analista) && !meus.some((m) => m.atualizacaoId === a.id))
    .map((a) => `${a.cliente} em ${dia(a.inicio)}`);
  const assunto = `Plantão - ${dia(inicio)} a ${dia(fim)}`;

  const texto = [
    'Relatório de Ocorrências - Plantão',
    '',
    `Nome do analista: ${analista}`,
    `Outras informações relevantes: ${outras}`,
    '',
    'Descrição das ocorrências',
    ...(meus.length ? meus.flatMap((a) => ['', `Data: ${dia(a.data)}  Cliente: ${a.cliente}`, ...campos(a).map(([r, v]) => `- ${rotulado(r, v)}`)]) : ['', 'Sem ocorrências no período.']),
  ].join('\n');

  const celula = 'border:1px solid #000;padding:6px;vertical-align:top';
  const tabela = 'border-collapse:collapse;width:100%';
  const html = [
    '<h2 style="text-align:center">Relatório de Ocorrências - Plantão</h2>',
    `<table style="${tabela}"><tr><td style="${celula}">Nome do analista</td><td style="${celula}">${escapa(analista)}</td></tr><tr><td style="${celula}">Outras informações relevantes</td><td style="${celula}">${comLinks(outras)}</td></tr></table>`,
    '<br>',
    `<table style="${tabela}"><tr><th style="${celula}">Descrição das ocorrências</th></tr><tr><td style="${celula}">`,
    meus.length
      ? meus.map((a) => `<p><b>Data:</b> ${dia(a.data)} &nbsp; <b>Cliente:</b> ${escapa(a.cliente)}</p><ul>${campos(a).map(([r, v]) => `<li>${comLinks(rotulado(r, v))}</li>`).join('')}</ul>${(imagens[a.id] ?? []).map((i) => `<p>${escapa(i.nome)}<br><img src="${i.url}" alt="${escapa(i.nome)}" width="600"></p>`).join('')}`).join('')
      : '<p>Sem ocorrências no período.</p>',
    '</td></tr></table>',
  ].join('');

  return { assunto, texto, html, total: meus.length, semRegistro, ocorrencias: meus };
}
