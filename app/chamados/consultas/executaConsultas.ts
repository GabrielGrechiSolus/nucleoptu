import { auth } from '../../../firebase';
import { buscaPerfilGit, geraContextosDoGit, textoDoResumo } from '../atualizaGit';
import { lerChaveBm } from '../bmChave';
import { lerMetaQuadroBm, lerQuadroBm, sincronizaQuadroBm } from '../bmQuadroSync';
import { lerRegistrosBm, sincronizaBm } from '../bmSync';
import type { Chamado } from '../parse';
import { quadroSincronizadoHaPouco } from '../ritmoSincronizacao';
import { chamadosDoEscopo, diasDoGit, erroDoEscopo, numerosDoEscopo, type Escopo } from './escopo';
import { consultaRelatusEmLote } from './relatusLote';
import { planejaVinculosDosBugs } from '../vinculoBugs';
import { gravaVinculosDosBugs } from '../vinculoBugsGrava';

export type Fonte = 'bm' | 'relatus' | 'pr' | 'revision';

export const ORDEM: Fonte[] = ['bm', 'relatus', 'pr', 'revision'];

export interface Contexto {
  itens: Chamado[];
  escopo: Escopo;
  gitUser: string;
  podeRelatus: boolean;
  forcar: boolean;
  soAbertos?: boolean;
  status: (texto: string) => void;
  deveParar: () => boolean;
}

export interface Resultado {
  texto: string;
  erro: boolean;
}

const pronto = (texto: string): Resultado => ({ texto, erro: false });
const falhou = (texto: string): Resultado => ({ texto, erro: true });

async function consultaBm(c: Contexto): Promise<Resultado> {
  if (!lerChaveBm()) return falhou('Informe a chave do Businessmap no perfil para consultar o BM.');
  const chamados = chamadosDoEscopo(c.itens, c.escopo);
  if (!chamados.length) return falhou('Nenhum contexto encontrado nesse escopo. Gere o contexto pelo PR antes.');
  const por = auth.currentUser?.email ?? '';
  const r = await sincronizaBm({
    chamados,
    registros: await lerRegistrosBm(true),
    por,
    forcar: c.forcar,
    onProgresso: (feito, total) => c.status(`BM: ${feito} de ${total} chamados verificados...`),
    deveParar: c.deveParar,
  });
  let texto = `${r.atualizados} atualizado(s), ${r.iguais} sem mudança, ${r.ignoradosConcluidos} concluído(s) já salvos${r.erros ? `, ${r.erros} com erro` : ''}.`;
  if (c.escopo.tipo === 'todos' && !r.aviso && !r.parado) {
    if (quadroSincronizadoHaPouco(await lerMetaQuadroBm())) texto += ' Quadro: sincronizado há menos de uma hora.';
    else {
      c.status('BM: lendo o quadro...');
      const q = await sincronizaQuadroBm(por, (await lerQuadroBm(true)).cartoes);
      texto += q.aviso ? ` Quadro: ${q.aviso}` : ` Quadro: ${q.total} cartões, ${q.gravados} atualização(ões).`;
    }
  }
  if (r.parado) texto += ' Consulta interrompida.';
  return r.aviso ? falhou(`${texto} ${r.aviso}`) : pronto(texto);
}

async function consultaRelatus(c: Contexto): Promise<Resultado> {
  if (!c.podeRelatus) return falhou('Seu usuário não tem acesso ao Relatus.');
  const base = c.soAbertos ? c.itens.filter((i) => i.situacao !== 'encerrado') : c.itens;
  const numeros = numerosDoEscopo(base, c.escopo);
  if (!numeros.length) return falhou('Nenhum chamado encontrado nesse escopo.');
  let vinculos = 0;
  const r = await consultaRelatusEmLote({
    numeros,
    aoConsultar: async (numero, dados) => {
      const planos = planejaVinculosDosBugs(numero, dados, c.itens);
      if (!planos.length) return;
      const u = auth.currentUser;
      vinculos += await gravaVinculosDosBugs(planos, { uid: u?.uid ?? '', nome: u?.displayName ?? '', email: u?.email ?? '' });
    },
    forcar: c.forcar,
    onProgresso: (feito, total) => c.status(`Relatus: ${feito} de ${total} chamados verificados...`),
    deveParar: c.deveParar,
  });
  const texto = `${r.consultados} consultado(s), ${r.jaSalvos} já salvos no navegador, ${r.concluidosIgnorados} concluído(s) mantidos${r.erros ? `, ${r.erros} com erro` : ''}.${vinculos ? ` ${vinculos} vínculo(s) criado(s) pelo Bug Fix e Bug Origem.` : ''}${r.falhasExtras ? ` ${r.falhasExtras} vínculo(s) não puderam ser gravados.` : ''}${r.parado ? ' Consulta interrompida.' : ''}`;
  return r.aviso ? falhou(`${texto} ${r.aviso}`) : pronto(texto);
}

async function consultaGit(c: Contexto, revisoes: boolean): Promise<Resultado> {
  if (!c.gitUser) return falhou('Vincule o seu usuário do Git no perfil para consultar PRs.');
  c.status('GitHub: buscando os PRs...');
  const perfil = await buscaPerfilGit(c.gitUser, diasDoGit(c.escopo), c.forcar);
  if (!perfil.dados) return falhou(perfil.erro ?? 'Não foi possível consultar o GitHub.');
  const filtrado = c.escopo.tipo !== 'todos' && (revisoes || c.escopo.tipo === 'um');
  const numeros = filtrado ? new Set(numerosDoEscopo(c.itens, c.escopo)) : undefined;
  const r = await geraContextosDoGit(perfil.dados, c.status, { revisoes, numeros });
  const texto = revisoes ? `${r.comRevision} chamado(s) com revision. ${r.atualizados} atualizado(s).${r.aviso ? ` ${r.aviso}` : ''}` : textoDoResumo({ ...r, aviso: '' });
  return r.aviso ? falhou(texto) : pronto(texto);
}

export async function executaConsulta(fonte: Fonte, c: Contexto): Promise<Resultado> {
  const erroEscopo = erroDoEscopo(c.escopo);
  if (erroEscopo) return falhou(erroEscopo);
  try {
    if (fonte === 'bm') return await consultaBm(c);
    if (fonte === 'relatus') return await consultaRelatus(c);
    return await consultaGit(c, fonte === 'revision');
  } catch (e) {
    return falhou(e instanceof Error && e.message ? e.message : 'Não foi possível concluir a consulta agora.');
  }
}
