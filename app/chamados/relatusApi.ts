import { tokenDoLogin } from './atualizaGit';
import { gravaSessaoRelatus, lerSessaoRelatus, type SessaoRelatus } from './relatusSessao';

async function renova(sessao: SessaoRelatus): Promise<SessaoRelatus | null> {
  const resposta = await fetch('/api/relatus/login', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await tokenDoLogin()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ renovacao: sessao.renovacao }),
  });
  const dados = (await resposta.json().catch(() => ({}))) as Partial<SessaoRelatus>;
  return resposta.ok && dados.token && dados.renovacao ? { token: dados.token, renovacao: dados.renovacao, nome: dados.nome || sessao.nome } : null;
}

async function pede(rota: string, parametros: Record<string, string>, renovado = false, corpo?: unknown): Promise<Response> {
  const token = await tokenDoLogin();
  const sessao = lerSessaoRelatus();
  const resposta = await fetch(`/api/relatus/${rota}?${new URLSearchParams(parametros)}`, { ...(corpo === undefined ? {} : { method: 'POST', body: JSON.stringify(corpo) }), headers: { Authorization: `Bearer ${token}`, ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }), ...(sessao ? { 'x-relatus-token': sessao.token } : {}) } });
  if (resposta.status !== 401 || !sessao || renovado) return resposta;
  const erro = (await resposta.clone().json().catch(() => ({}))) as { entrarRelatus?: boolean };
  if (!erro.entrarRelatus) return resposta;
  const nova = await renova(sessao);
  gravaSessaoRelatus(nova);
  return nova ? pede(rota, parametros, true, corpo) : resposta;
}

async function falha(resposta: Response, padrao: string): Promise<Error> {
  const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string };
  return new Error(corpo.erro ?? padrao);
}

export async function consultaRelatus<T>(rota: string, parametros: Record<string, string>): Promise<T> {
  const resposta = await pede(rota, parametros);
  if (!resposta.ok) throw await falha(resposta, 'Não foi possível consultar o Relatus.');
  return (await resposta.json()) as T;
}

export async function enviaRelatus(rota: string, parametros: Record<string, string>, corpo: Record<string, unknown>): Promise<void> {
  const resposta = await pede(rota, parametros, false, corpo);
  if (!resposta.ok) throw await falha(resposta, 'O Relatus não aceitou a ação.');
}

export async function baixaAnexoRelatus(parametros: Record<string, string>, nome: string): Promise<void> {
  const resposta = await pede('chamado/arquivo', parametros);
  if (!resposta.ok) throw await falha(resposta, 'Não foi possível baixar o anexo.');
  const url = URL.createObjectURL(await resposta.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
