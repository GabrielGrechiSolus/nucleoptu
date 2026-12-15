export interface Anexo {
  nome: string;
  url: string;
}

const base64 = (t: string) => btoa(unescape(encodeURIComponent(t)));
const quebra = (t: string) => t.replace(/.{76}/g, '$&\r\n');
const DIVISA = '----=_Parte_Plantao';

function monta(cabecalhos: string[], html: string, referencia: (n: number, ext: string) => { src: string; cabecalho: string }, local?: string) {
  const imagens: string[] = [];
  const corpo = html.replace(/src="data:(image\/([\w+.-]+));base64,([^"]*)"/g, (_, tipo: string, ext: string, dados: string) => {
    const n = imagens.length + 1;
    const r = referencia(n, ext.replace('+xml', ''));
    imagens.push([`--${DIVISA}`, `Content-Type: ${tipo}`, 'Content-Transfer-Encoding: base64', r.cabecalho, '', quebra(dados)].join('\r\n'));
    return `src="${r.src}"`;
  });
  return [
    ...cabecalhos,
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; type="text/html"; boundary="${DIVISA}"`,
    '',
    `--${DIVISA}`,
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: base64',
    ...(local ? [`Content-Location: ${local}`] : []),
    '',
    quebra(base64(`<html><head><meta charset="utf-8"></head><body>${corpo}</body></html>`)),
    ...imagens,
    `--${DIVISA}--`,
    '',
  ].join('\r\n');
}

export const montaEml = (assunto: string, html: string) =>
  monta(['X-Unsent: 1', `Subject: =?UTF-8?B?${base64(assunto)}?=`], html, (n) => ({ src: `cid:img${n}@plantao`, cabecalho: `Content-ID: <img${n}@plantao>` }));

export const montaWord = (html: string) =>
  monta([], html, (n, ext) => ({ src: `img${n}.${ext}`, cabecalho: `Content-Location: file:///C:/plantao/img${n}.${ext}` }), 'file:///C:/plantao/relatorio.htm');

export const leImagem = (arquivo: File) =>
  new Promise<Anexo>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve({ nome: arquivo.name, url: String(leitor.result) });
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(arquivo);
  });

export function salvaArquivo(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
