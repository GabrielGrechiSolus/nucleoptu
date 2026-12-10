import { normaliza } from '../../busca/motor';

export type Local = 'triagem' | 'correcao' | 'fila' | 'mesa';
export type Faixa = 'vencido' | 'ate8' | 'ate24' | 'mais24' | 'pausado' | 'sem';
export type Agrupamento = 'assunto' | 'operador' | 'cliente' | 'local' | 'faixa' | 'modalidade';

export interface LinhaRelatusFila {
  numero: number | string;
  titulo: string;
  cliente: string;
  operador: string;
  modalidade: string;
  status: string;
  destaque: string;
  dataAbertura: string;
  dataConclusao?: string;
  prioridade?: string;
}

export interface ItemFila {
  numero: string;
  titulo: string;
  cliente: string;
  operador: string;
  modalidade: string;
  status: string;
  local: Local;
  triagem: string;
  faixa: Faixa;
  horas: number | null;
  dias: number | null;
  aguardandoCliente: boolean;
  destaque: string;
  assunto: string;
  prioridade?: string;
}

export interface Grupo {
  nome: string;
  itens: ItemFila[];
  operadores: string[];
}

export const ROTULO_LOCAL: Record<Local, string> = { triagem: 'Triagem', correcao: 'Pronto para corrigir', fila: 'Outras filas', mesa: 'Com analista' };

export const ROTULO_FAIXA: Record<Faixa, string> = {
  vencido: 'SLA vencido',
  ate8: 'Vence em até 8 h',
  ate24: 'De 8 a 24 h',
  mais24: 'Mais de 24 h',
  pausado: 'Pausado (com o cliente)',
  sem: 'Fora da tela SLA',
};

export const COR_FAIXA: Record<Faixa, string> = { vencido: 'rel-tag-error', ate8: 'rel-tag-error', ate24: 'rel-tag-alert', mais24: 'rel-tag-ok', pausado: 'rel-tag-info', sem: '' };

export const DESTAQUE_RELATUS: Record<string, { rotulo: string; cor: string }> = {
  AGUARDANDO_RETORNO_CLIENTE: { rotulo: 'Aguardando retorno do cliente', cor: '#CEE7FF' },
  AGUARDANDO_HOMOLOGACAO: { rotulo: 'Aguardando homologação do cliente', cor: '#6AB5FF' },
  SERVIDOR_PARADO: { rotulo: 'Servidor parado', cor: '#8000FF' },
  AGUARDANDO_APROVACAO: { rotulo: 'Aguardando aprovação/orçamento', cor: '#55FFAA' },
  NAO_VISUALIZADO: { rotulo: 'Atendimento não lido/visualizado', cor: '#FFE066' },
  MODULO_PARADO: { rotulo: 'Módulo parado', cor: '#F80774' },
};

const ORDEM_FAIXA: Faixa[] = ['vencido', 'ate8', 'ate24', 'mais24', 'pausado', 'sem'];

const ASSUNTOS: [string, RegExp][] = [
  ['Chat de auditoria', /chat.*audit|api_chat/],
  ['Intercâmbio online', /\bwsd\b|00600|ptu online|intercambio online|guia.*(nao trafega|presa)|nao trafega/],
  ['Monitoramento TISS', /monitoramento|erros? tiss|tiss.*compet/],
  ['PTU A500', /\ba500\b/],
  ['PTU A400', /\ba400\b|\br406\b/],
  ['PTU A550 e contestação', /\ba550\b|\ba560\b|contestac/],
  ['PTU A700', /\ba700\b/],
  ['PTU A800', /\ba800\b/],
  ['Importação e processamento de XML', /\bxml\b/],
  ['Glosa automática', /glosa.*automat/],
  ['Recurso de glosa', /recurso.*glosa/],
  ['Pacotes', /\bpacotes?\b|\bpct\b/],
  ['Cadastro de prestador', /cadastro.*prestador/],
  ['Regime de atendimento', /regime de atendimento/],
  ['Fechamento e análise de lote', /\blotes?\b.*(fech|anali)|(fech|anali).*\blotes?\b/],
  ['Coparticipação', /coparticipac|\bcoapart|\bcopart\b/],
  ['Reembolso', /reembolso/],
  ['GIU e CMB', /\bgiu\b|\bcmb\b/],
  ['TNUMM', /tnumm/],
];

export function assuntoDe(titulo: string): string {
  const t = normaliza(titulo);
  return ASSUNTOS.find(([, rx]) => rx.test(t))?.[0] ?? '';
}

export function horasDoSla(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  const m = /^\s*(-)?(\d+):(\d{2})/.exec(typeof valor === 'string' ? valor : '');
  return m ? (m[1] ? -1 : 1) * (Number(m[2]) + Number(m[3]) / 60) : null;
}

function localDe(operador: string): Local {
  const o = operador.trim().toUpperCase();
  if (!o) return 'triagem';
  if (!o.startsWith('.')) return 'mesa';
  const partes = o.split('.').filter(Boolean);
  if (partes.length === 1) return 'triagem';
  return partes[partes.length - 1].startsWith('CORRE') ? 'correcao' : 'fila';
}

function faixaDe(horas: number | null, aguardandoCliente: boolean): Faixa {
  if (horas === null) return aguardandoCliente ? 'pausado' : 'sem';
  if (horas <= 0) return 'vencido';
  if (horas < 8) return 'ate8';
  return horas < 24 ? 'ate24' : 'mais24';
}

export function classificaLinha(l: LinhaRelatusFila, sla: Map<string, number>, agora: number): ItemFila {
  const numero = String(l.numero);
  const local = localDe(l.operador);
  const correcao = normaliza(l.modalidade).startsWith('correc');
  const horas = sla.get(numero) ?? null;
  const aguardandoCliente = l.destaque === 'AGUARDANDO_RETORNO_CLIENTE';
  const abertura = Date.parse(l.dataAbertura);
  return {
    numero,
    titulo: l.titulo,
    cliente: l.cliente,
    operador: l.operador || 'Sem operador',
    modalidade: l.modalidade,
    status: l.status,
    local,
    triagem: local !== 'triagem' ? '' : correcao ? 'Bug sem triagem' : l.status ? 'Em triagem ou triado' : 'Sem triagem',
    faixa: faixaDe(horas, aguardandoCliente),
    horas,
    dias: Number.isFinite(abertura) ? Math.max(0, Math.floor((agora - abertura) / 86_400_000)) : null,
    aguardandoCliente,
    destaque: DESTAQUE_RELATUS[l.destaque] ? l.destaque : '',
    assunto: assuntoDe(l.titulo),
    ...(l.prioridade ? { prioridade: l.prioridade } : {}),
  };
}

const urgencia = (i: ItemFila) => ORDEM_FAIXA.indexOf(i.faixa) * 100_000 + (i.horas ?? 0);

function monta(nome: string, itens: ItemFila[]): Grupo {
  return { nome, itens: [...itens].sort((a, b) => urgencia(a) - urgencia(b)), operadores: [...new Set(itens.map((i) => i.operador))].sort() };
}

const CHAVE: Record<Agrupamento, (i: ItemFila) => string> = {
  assunto: (i) => i.assunto || 'Sem assunto identificado',
  operador: (i) => i.operador,
  cliente: (i) => i.cliente || 'Sem cliente',
  local: (i) => ROTULO_LOCAL[i.local],
  faixa: (i) => ROTULO_FAIXA[i.faixa],
  modalidade: (i) => i.modalidade || 'Sem modalidade',
};

export function agrupa(itens: ItemFila[], por: Agrupamento): Grupo[] {
  const mapa = new Map<string, ItemFila[]>();
  for (const item of itens) mapa.set(CHAVE[por](item), [...(mapa.get(CHAVE[por](item)) ?? []), item]);
  const grupos = [...mapa].map(([nome, lista]) => monta(nome, lista));
  if (por === 'faixa') return grupos.sort((a, b) => urgencia(a.itens[0]) - urgencia(b.itens[0]));
  return grupos.sort((a, b) => b.itens.length - a.itens.length || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function gruposRepetidos(itens: ItemFila[]): Grupo[] {
  return agrupa(itens.filter((i) => i.assunto), 'assunto').filter((g) => g.operadores.length > 1);
}
