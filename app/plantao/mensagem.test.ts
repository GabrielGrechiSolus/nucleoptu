import { montaEml, montaWord } from './mensagem';

const html = '<p>Relatório</p><img src="data:image/png;base64,QUJD" width="600">';
const texto = (b64: string) => decodeURIComponent(escape(atob(b64.replace(/\s/g, ''))));
const corpo = (mime: string) => texto(mime.split('charset="utf-8"')[1].split('\r\n\r\n')[1].split('\r\n--')[0]);

describe('mensagem do relatório', () => {
  it('monta o rascunho de e-mail com a imagem embutida no corpo', () => {
    const eml = montaEml('Plantão - 14/12', html);
    expect(eml).toContain('X-Unsent: 1\r\n');
    expect(eml).toContain(`Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent('Plantão - 14/12')))}?=`);
    expect(eml).toContain('Content-Type: multipart/related');
    expect(eml).toContain('Content-ID: <img1@plantao>');
    expect(eml).toContain('QUJD');
    expect(corpo(eml)).toContain('src="cid:img1@plantao"');
    expect(corpo(eml)).toContain('Relatório');
    expect(corpo(eml)).not.toContain('data:image');
  });

  it('monta o Word com a imagem em parte separada', () => {
    const doc = montaWord(html);
    expect(doc).not.toContain('X-Unsent');
    expect(doc).toContain('Content-Location: file:///C:/plantao/img1.png');
    expect(corpo(doc)).toContain('src="img1.png"');
  });
});
