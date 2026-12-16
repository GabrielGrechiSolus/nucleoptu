import { gravaCache, leCache } from './cacheLocal';
import { consultaRelatus } from './relatusApi';
import { AnexoRelatus, DetalheRelatus } from './relatusDados';

const CHAVE = 'relatus:consultas:v1';
const VALIDADE_ABERTO_MS = 30 * 60_000;
const MAXIMO = 30;
const chaveLocal = (numero: string) => `relatus:${numero}`;

export type EstadoRelatus = 'concluido' | 'valido' | 'vencido' | 'ausente';

export interface ConsultaSalva {
  salvoEm: number;
  dados: DetalheRelatus;
  anexosMensagem: Record<string, AnexoRelatus[]>;
}

type Salvas = Record<string, ConsultaSalva>;

let memoria: Salvas | null = null;
const emAndamento = new Map<string, Promise<ConsultaSalva>>();

function carrega(): Salvas {
  if (memoria) return memoria;
  try {
    memoria = JSON.parse(window.localStorage.getItem(CHAVE) ?? '{}') as Salvas;
  } catch {
    memoria = {};
  }
  return memoria;
}

function grava(numero: string, consulta: ConsultaSalva): void {
  const todas = { ...carrega(), [numero]: consulta };
  memoria = Object.fromEntries(Object.entries(todas).sort(([, a], [, b]) => b.salvoEm - a.salvoEm).slice(0, MAXIMO));
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(memoria));
  } catch {}
  void gravaCache(chaveLocal(numero), consulta);
}

export function limpaRelatusSalvo(): void {
  memoria = null;
  emAndamento.clear();
  try {
    window.localStorage.removeItem(CHAVE);
  } catch {}
}

export const consultaSalva = (numero: string): ConsultaSalva | null => carrega()[numero] ?? null;

export async function consultasSalvas(numeros: string[]): Promise<Record<string, ConsultaSalva>> {
  const pares = await Promise.all([...new Set(numeros.filter(Boolean))].map(async (n) => [n, await salvaNoNavegador(n)] as const));
  return Object.fromEntries(pares.filter((p): p is readonly [string, ConsultaSalva] => Boolean(p[1])));
}

function aindaVale({ dados, salvoEm }: ConsultaSalva): boolean {
  if (dados.falhas.length) return false;
  return Boolean(dados.dataConclusao) || Date.now() - salvoEm < VALIDADE_ABERTO_MS;
}

async function salvaNoNavegador(numero: string): Promise<ConsultaSalva | null> {
  const local = consultaSalva(numero);
  if (local) return local;
  const guardada = await leCache<ConsultaSalva>(chaveLocal(numero));
  return guardada?.dados ? guardada : null;
}

export async function estadoRelatus(numero: string): Promise<EstadoRelatus> {
  const salva = await salvaNoNavegador(numero);
  if (!salva) return 'ausente';
  if (!aindaVale(salva)) return 'vencido';
  return salva.dados.dataConclusao ? 'concluido' : 'valido';
}

export function obtemRelatus(numero: string, atualizar = false): Promise<ConsultaSalva> {
  const local = consultaSalva(numero);
  if (!atualizar && local && aindaVale(local)) return Promise.resolve(local);
  const emCurso = emAndamento.get(numero);
  if (emCurso) return emCurso;
  const pedido = leOuConsulta(numero, atualizar, local).finally(() => emAndamento.delete(numero));
  emAndamento.set(numero, pedido);
  return pedido;
}

async function leOuConsulta(numero: string, atualizar: boolean, local: ConsultaSalva | null): Promise<ConsultaSalva> {
  const salva = atualizar || local ? local : await salvaNoNavegador(numero);
  if (!atualizar && salva && aindaVale(salva)) return salva;
  return consultaRelatus<DetalheRelatus>('chamado', { numero })
      .then((dados) => {
        const nova = { salvoEm: Date.now(), dados, anexosMensagem: salva?.anexosMensagem ?? {} };
        grava(numero, nova);
        return nova;
      });
}

export async function obtemAnexosDaMensagem(numero: string, mensagem: string): Promise<AnexoRelatus[]> {
  const salvos = consultaSalva(numero)?.anexosMensagem[mensagem];
  if (salvos) return salvos;
  const { anexos } = await consultaRelatus<{ anexos: AnexoRelatus[] }>('chamado/anexos', { numero, mensagem });
  const atual = consultaSalva(numero);
  if (atual && anexos.length) grava(numero, { ...atual, anexosMensagem: { ...atual.anexosMensagem, [mensagem]: anexos } });
  return anexos;
}
