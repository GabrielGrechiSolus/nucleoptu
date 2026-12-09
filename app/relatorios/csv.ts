const escapa = (v: unknown) => {
  const t = String(v ?? '');
  const seguro = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return /[;"\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

export function paraCsv(cabecalho: string[], linhas: unknown[][]): string {
  return `﻿${[cabecalho, ...linhas].map((l) => l.map(escapa).join(';')).join('\r\n')}\r\n`;
}

export function baixaCsv(nome: string, conteudo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
