import { normaliza } from '../busca/motor';
import type { ItemFila } from '../chamados/verificacao/classifica';

export type CodigoPlano =
  | 'encerrar'
  | 'responder-cliente'
  | 'ajustar-review'
  | 'completar-evidencia'
  | 'fazer-merge'
  | 'testar'
  | 'abrir-pr'
  | 'aplicar-no-cliente'
  | 'consolidar'
  | 'iniciar-analise'
  | 'cobrar-retorno'
  | 'priorizar-sla';

export const ROTULO_PLANO: Record<CodigoPlano, string> = {
  encerrar: 'Encerrar o chamado',
  'responder-cliente': 'Responder o cliente',
  'ajustar-review': 'Ajustar o que o review pediu',
  'completar-evidencia': 'Completar evidência e plano de testes',
  'fazer-merge': 'Fazer o merge e informar a revision',
  testar: 'Testar a correção',
  'abrir-pr': 'Abrir o PR',
  'aplicar-no-cliente': 'Aplicar na base do cliente',
  consolidar: 'Tratar junto com o chamado relacionado',
  'iniciar-analise': 'Iniciar a análise',
  'cobrar-retorno': 'Cobrar o retorno pendente',
  'priorizar-sla': 'Priorizar: SLA vencido',
};

export interface ComentarioBm { autor: string; em: string; texto: string }

export interface EntradaPlano {
  item: Pick<ItemFila, 'status' | 'faixa' | 'aguardandoCliente' | 'dias'>;
  bm?: { coluna: string; secao: string; bloqueado: boolean; motivoBloqueio?: string; comentarios?: ComentarioBm[]; vinculados?: { tipoVinculo: string }[] } | null;
  temPr: boolean;
}

export interface Plano { codigo: CodigoPlano; rotulo: string; motivo: string }

const DO_CLIENTE = /^nao responda!?\s*complemento do cliente/;
export const ehDoCliente = (c: ComentarioBm) => DO_CLIENTE.test(normaliza(c.texto.trim()));
export const ultimoComentario = (lista: ComentarioBm[] = []) => [...lista].sort((a, b) => (a.em < b.em ? -1 : a.em > b.em ? 1 : 0)).at(-1) ?? null;
export const textoSemPrefixo = (c: ComentarioBm) => c.texto.replace(/^\s*NÃO RESPONDA!?\s*Complemento do cliente via site\.?\s*/i, '').replace(/@gabriel[^@]*$/i, '').trim();
export const prNoComentario = (lista: ComentarioBm[] = []) => lista.some((c) => /github\.com\/[^\s]+\/pull\/\d+/i.test(c.texto));

const RESOLVIDO = /(problema resolvido|solucionado|resolvido|puxaram corretamente|funcionou|pode (encerrar|fechar)|evidencia testes aceita)/;
const AGUARDANDO = /(no aguardo|aguardando|aguardo da|estou no aguardo)/;
const PERGUNTA = /(\?|poderiam informar|qual revision|qual a revision|pode me explicar|sabe me dizer|solicito)/;
const LIBEROU = /(liberei acesso|acesso liberado|aplicar os scripts|aplicar o script)/;
const AJUSTE = /(ajuste|recusad|nao traz o resultado|precisa colocar|corrigir a evidencia|apontado)/;
const SEM_PR = /pr(s)? ainda nao abert/;
const EVIDENCIA = /(evidencia|plano de teste)/;

export function planosDeAcao({ item, bm, temPr }: EntradaPlano): Plano[] {
  const planos: Plano[] = [];
  const add = (codigo: CodigoPlano, motivo: string) => { if (!planos.some((p) => p.codigo === codigo)) planos.push({ codigo, rotulo: ROTULO_PLANO[codigo], motivo }); };
  const comentarios = bm?.comentarios ?? [];
  const ultimo = ultimoComentario(comentarios);
  const texto = ultimo ? normaliza(ultimo.texto) : '';
  const cliente = ultimo ? ehDoCliente(ultimo) : false;
  const coluna = normaliza(bm?.coluna ?? '');
  const bloqueio = normaliza(bm?.motivoBloqueio ?? '');
  const comPr = temPr || prNoComentario(comentarios);

  if (item.faixa === 'vencido') add('priorizar-sla', 'O SLA do chamado está vencido.');
  if (cliente && RESOLVIDO.test(texto) && !/recusad/.test(texto)) add('encerrar', 'O cliente confirmou que está resolvido.');
  if (cliente && LIBEROU.test(texto)) add('aplicar-no-cliente', 'O cliente liberou o acesso para aplicar.');
  if (cliente && PERGUNTA.test(texto)) add('responder-cliente', 'A última mensagem é uma pergunta do cliente.');
  else if (cliente && AGUARDANDO.test(texto)) add('cobrar-retorno', 'O cliente está aguardando um retorno ou um terceiro.');
  else if (cliente && !RESOLVIDO.test(texto) && !LIBEROU.test(texto) && !/recusad/.test(texto)) add('responder-cliente', 'A última mensagem é do cliente.');
  if (/ajuste/.test(bloqueio) || (!cliente && ultimo && AJUSTE.test(texto)) || (cliente && /recusad/.test(texto))) add('ajustar-review', bloqueio ? `Bloqueado: ${bm?.motivoBloqueio}.` : 'O último comentário pede ajuste.');
  if (comentarios.slice(-3).some((c) => !ehDoCliente(c) && EVIDENCIA.test(normaliza(c.texto)) && /(precisa|pendente|nao traz|corrigir)/.test(normaliza(c.texto)))) add('completar-evidencia', 'Há pedido de evidência ou plano de testes.');
  if (/pronto para merge|aguardando merge/.test(coluna)) add('fazer-merge', `O cartão está em ${bm?.coluna}.`);
  if (/pronto para teste|em teste/.test(coluna)) add('testar', `O cartão está em ${bm?.coluna}.`);
  if (!comPr && (comentarios.some((c) => SEM_PR.test(normaliza(c.texto))) || /em desenvolvimento|review/.test(coluna))) add('abrir-pr', 'Há correção em andamento e nenhum PR ligado.');
  if ((bm?.vinculados ?? []).length || comentarios.some((c) => /mesma causa|complementar/.test(normaliza(c.texto)))) add('consolidar', 'Há chamado relacionado ou de mesma causa.');
  const semPlano = () => planos.every((p) => p.codigo === 'priorizar-sla');
  if (semPlano() && /backlog/.test(coluna) && !comentarios.some((c) => !ehDoCliente(c))) add('iniciar-analise', 'O cartão está no backlog sem análise registrada.');
  if (semPlano() && (item.aguardandoCliente || /pausad/.test(normaliza(item.status)))) add('cobrar-retorno', 'O chamado está pausado com o cliente.');
  return planos;
}
