export interface PessoaMencionada {
  uid: string;
  nome: string;
  email: string;
}

export interface Mencoes {
  pessoas: PessoaMencionada[];
  prs: string[];
  chamados: string[];
}

export interface Observacao {
  id: string;
  chamado: string;
  texto: string;
  autorUid: string;
  autorNome: string;
  autorEmail: string;
  criadoEm: string;
  mencoes: Mencoes;
  mencionadosUids: string[];
  bmEnviadoEm?: string;
}

export const COLECAO_OBSERVACOES = 'observacoes';
export const LIMITE_TEXTO = 2000;

const dataHora = (iso: string) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

export function linhasDeMencoes(m: Mencoes): string[] {
  return [
    ...(m.pessoas.length ? [`Pessoas mencionadas: ${m.pessoas.map((p) => `@${p.nome}`).join(', ')}`] : []),
    ...(m.prs.length ? [`PRs: ${m.prs.join(', ')}`] : []),
    ...(m.chamados.length ? [`Chamados relacionados: ${m.chamados.join(', ')}`] : []),
  ];
}

export function textoDoLaudo(o: Pick<Observacao, 'texto' | 'autorNome' | 'criadoEm' | 'mencoes'>): string {
  const cabecalho = `Observação${o.autorNome ? ` de ${o.autorNome}` : ''}${o.criadoEm ? ` em ${dataHora(o.criadoEm)}` : ''}`;
  return [cabecalho, o.texto.trim(), ...linhasDeMencoes(o.mencoes)].join('\n');
}

export function validaObservacao(texto: string): string {
  const limpo = texto.trim();
  if (!limpo) return 'Escreva a observação.';
  if (limpo.length > LIMITE_TEXTO) return `A observação passa de ${LIMITE_TEXTO} caracteres.`;
  return '';
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtraOpcoes<T>(lista: T[], busca: string, textoDe: (item: T) => string, limite = 8): T[] {
  const q = semAcento(busca.trim());
  const achados = q ? lista.filter((i) => semAcento(textoDe(i)).includes(q)) : lista;
  return achados.slice(0, limite);
}

export const uidsMencionados = (m: Mencoes) => [...new Set(m.pessoas.map((p) => p.uid).filter(Boolean))];
