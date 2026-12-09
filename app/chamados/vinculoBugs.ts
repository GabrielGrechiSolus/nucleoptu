import type { StatusAplicacao } from './aplicacao';
import type { DetalheRelatus } from './relatusDados';
import type { Chamado } from './parse';

export interface PlanoVinculo {
  id: string;
  tipo: 'bugfix' | 'origem';
  contexto: Chamado;
  chamadoNumero: string;
  cliente: string;
  assunto: string;
  observacao: string;
  status: StatusAplicacao;
  nota: string;
}

const formata = (digitos: string) => (digitos.length === 6 ? `${digitos.slice(0, 3)}.${digitos.slice(3)}` : digitos);

export function planejaVinculosDosBugs(numero: string, detalhe: Pick<DetalheRelatus, 'bugfix' | 'bugOrigem' | 'cliente' | 'titulo'>, contextos: Chamado[]): PlanoVinculo[] {
  const x = numero.replace(/\D/g, '');
  if (x.length !== 6) return [];
  const achaContexto = (chamado: string) => contextos.find((c) => c.id === chamado.replace(/\D/g, '') && chamado.replace(/\D/g, '') !== x);
  const base = { chamadoNumero: formata(x), cliente: detalhe.cliente?.trim() || 'Não informado', assunto: detalhe.titulo?.trim() || `Chamado ${formata(x)}` };
  const planos: PlanoVinculo[] = [];
  const corrigido = detalhe.bugfix?.chamado ? achaContexto(detalhe.bugfix.chamado) : undefined;
  if (corrigido && corrigido.prs.length) {
    planos.push({
      ...base,
      id: `bugfix-${x}-${corrigido.id}`,
      tipo: 'bugfix',
      contexto: corrigido,
      observacao: detalhe.bugfix?.texto || 'Bug Fix informado no Relatus: o chamado repete uma correção já feita.',
      status: 'aberto',
      nota: 'Vínculo automático pelo Bug Fix do Relatus: pedido de aplicação aberto.',
    });
  }
  const origem = detalhe.bugOrigem?.chamado ? achaContexto(detalhe.bugOrigem.chamado) : undefined;
  if (origem) {
    planos.push({
      ...base,
      id: `bugorigem-${x}-${origem.id}`,
      tipo: 'origem',
      contexto: origem,
      observacao: detalhe.bugOrigem?.texto || detalhe.bugOrigem?.justificativa || 'Bug Origem informado no Relatus.',
      status: 'nao-solicitada',
      nota: 'Vínculo automático pelo Bug Origem do Relatus.',
    });
  }
  return planos;
}
