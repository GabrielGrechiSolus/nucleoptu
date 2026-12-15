'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Mail, Printer, X } from 'lucide-react';
import Foto from './Foto';
import type { Anexo } from './mensagem';
import { blocosDeTexto, linkDoPr, type Atendimento } from './relatorio';

const dia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

const ESTILO = `
.rv-fundo{position:fixed;inset:0;z-index:100;overflow:auto;background:rgba(15,23,42,.72);padding:16px}
.rv-barra{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;max-width:900px;margin:0 auto 10px}
.rv-botao{display:inline-flex;align-items:center;gap:6px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer}
.rv-botao.rv-principal{background:#00518C;border-color:#00518C;color:#fff}
.rv-folha{max-width:900px;margin:0 auto;background:#fff;color:#1f2937;border-radius:14px;overflow:hidden;font-size:13.5px;line-height:1.55;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rv-capa{background:linear-gradient(135deg,#003a66,#0072c6);color:#fff;padding:26px 32px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:18px}
.rv-fundo .rv-capa h1{margin:8px 0 2px;font-size:22px;font-weight:800;line-height:1.25;color:#fff!important}
.rv-logo{background:#fff;border-radius:8px;padding:5px 10px;height:34px}
.rv-analista{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.14);border-radius:999px;padding:8px 20px 8px 8px}
.rv-analista small{display:block;opacity:.8;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.rv-corpo{padding:24px 32px 32px}
.rv-resumo{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
.rv-numero{border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;background:#f8fafc}
.rv-numero b{display:block;font-size:22px;color:#00518C;line-height:1.2}
.rv-numero span{font-size:11.5px;color:#64748b}
.rv-indice{width:100%;border-collapse:collapse;margin-bottom:22px}
.rv-indice th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#64748b;border-bottom:2px solid #e2e8f0;padding:6px 8px}
.rv-indice td{border-bottom:1px solid #eef2f7;padding:7px 8px}
.rv-caixa{border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;margin-bottom:18px;white-space:pre-wrap}
.rv-item{border:1px solid #e2e8f0;border-left:5px solid #00518C;border-radius:12px;margin-bottom:22px}
.rv-topo{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:14px 18px;background:#f1f6fb;border-radius:0 11px 0 0;break-after:avoid}
.rv-topo h2{margin:0;font-size:17px;font-weight:800;color:#0f172a}
.rv-topo small{color:#64748b}
.rv-selos{margin-left:auto;display:flex;flex-wrap:wrap;gap:6px}
.rv-selo{border-radius:999px;background:#e0efff;color:#00518C;padding:3px 10px;font-size:11.5px;font-weight:700}
.rv-secao{padding:4px 18px 8px}
.rv-secao h3{margin:14px 0 6px;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:#00518C;border-bottom:1px solid #e2e8f0;padding-bottom:3px;break-after:avoid}
.rv-secao h4{margin:10px 0 3px;font-size:13.5px;font-weight:700;color:#0f172a;break-after:avoid}
.rv-secao p{margin:4px 0;overflow-wrap:anywhere}
.rv-secao ul{margin:2px 0 6px;padding-left:18px;list-style:disc}
.rv-secao li{margin:2px 0;overflow-wrap:anywhere;break-inside:avoid}
.rv-secao a{color:#0063b1;text-decoration:underline}
.rv-secao figure{margin:8px 0 14px;break-inside:avoid}
.rv-secao figure img{display:block;max-width:100%;max-height:200mm;border:1px solid #e2e8f0;border-radius:8px}
.rv-secao figcaption{font-size:11.5px;color:#64748b;margin-top:3px}
.rv-pendencia{margin:12px 18px 16px;border:1px solid #f3d38a;background:#fff8e6;border-radius:8px;padding:10px 14px;break-inside:avoid}
.rv-pendencia b{display:block;font-size:11.5px;text-transform:uppercase;letter-spacing:.07em;color:#8a5a00}
@media (max-width:640px){.rv-resumo{grid-template-columns:repeat(2,1fr)}.rv-capa,.rv-corpo{padding-left:16px;padding-right:16px}}
@media print{
@page{margin:12mm}
body>*:not(.rv-fundo){display:none!important}
body{background:#fff!important}
.rv-fundo{position:static;overflow:visible;background:#fff;padding:0}
.rv-barra{display:none}
.rv-folha{max-width:none;border-radius:0}
}
`;

function Texto({ texto }: { texto: string }) {
  return (
    <>
      {blocosDeTexto(texto).map((b, i) =>
        b.tipo === 'lista' ? <ul key={i}>{b.itens.map((item, j) => <li key={j}>{item}</li>)}</ul> : b.tipo === 'titulo' ? <h4 key={i}>{b.texto}</h4> : <p key={i}>{b.texto}</p>,
      )}
    </>
  );
}

interface Props {
  analista: string;
  assunto: string;
  inicio: string;
  fim: string;
  outras: string;
  ocorrencias: Atendimento[];
  fotos: Record<string, string>;
  imagens?: Record<string, Anexo[]>;
  onEmail: () => void;
  onBaixarWord: () => void;
  onFechar: () => void;
}

export default function RelatorioVisual({ analista, assunto, inicio, fim, outras, ocorrencias, fotos, imagens = {}, onEmail, onBaixarWord, onFechar }: Props) {
  useEffect(() => {
    const anterior = document.title;
    document.title = assunto.replace(/\//g, '-');
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', tecla);
    return () => {
      document.title = anterior;
      window.removeEventListener('keydown', tecla);
    };
  }, [assunto, onFechar]);

  const minhaFoto = ocorrencias.find((a) => a.analista === analista);
  const numeros: [number, string][] = [
    [ocorrencias.length, 'atendimentos'],
    [new Set(ocorrencias.map((a) => a.cliente)).size, 'clientes'],
    [ocorrencias.filter((a) => a.tipo === 'update').length, 'atualizações'],
    [ocorrencias.filter((a) => a.pendencia).length, 'com pendência'],
  ];

  return createPortal(
    <div className="rv-fundo" role="dialog" aria-modal="true" aria-label="Relatório do plantão">
      <style>{ESTILO}</style>
      <div className="rv-barra">
        <button type="button" className="rv-botao rv-principal" onClick={() => window.print()}><Printer size={14} /> Baixar PDF</button>
        <button type="button" className="rv-botao" onClick={onBaixarWord}><Download size={14} /> Word</button>
        <button type="button" className="rv-botao" onClick={onEmail}><Mail size={14} /> E-mail</button>
        <button type="button" className="rv-botao" onClick={onFechar}><X size={14} /> Fechar</button>
      </div>
      <article className="rv-folha">
        <header className="rv-capa">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Solus" className="rv-logo" />
            <h1>Relatório de Ocorrências - Plantão</h1>
            <div>{dia(inicio)} a {dia(fim)}</div>
          </div>
          <div className="rv-analista">
            <Foto src={minhaFoto && fotos[minhaFoto.uid]} nome={analista} tamanho={64} />
            <div><small>Analista de plantão</small><strong>{analista}</strong></div>
          </div>
        </header>
        <div className="rv-corpo">
          <div className="rv-resumo">{numeros.map(([n, rotulo]) => <div key={rotulo} className="rv-numero"><b>{n}</b><span>{rotulo}</span></div>)}</div>
          {outras.trim() && <div className="rv-caixa"><strong>Outras informações relevantes</strong>{'\n'}{outras}</div>}
          {ocorrencias.length > 1 && (
            <table className="rv-indice">
              <thead><tr><th>Data</th><th>Cliente</th><th>Modelo</th><th>Revisão</th></tr></thead>
              <tbody>
                {ocorrencias.map((a) => <tr key={a.id}><td>{dia(a.data)}</td><td>{a.cliente}</td><td>{a.tipo === 'update' ? 'SolusUpdate' : 'Acionamento'}</td><td>{[a.revisaoOrigem, a.revisaoDestino].filter(Boolean).join(' → ')}</td></tr>)}
              </tbody>
            </table>
          )}
          {!ocorrencias.length && <p>Sem ocorrências no período.</p>}
          {ocorrencias.map((a) => (
            <section key={a.id} className="rv-item">
              <div className="rv-topo">
                <Foto src={fotos[a.uid]} nome={a.analista} tamanho={44} />
                <div>
                  <h2>{a.cliente}</h2>
                  <small>{dia(a.data)} · atendido por {a.analista.split(' ')[0]}</small>
                </div>
                <div className="rv-selos">
                  <span className="rv-selo">{a.tipo === 'update' ? 'SolusUpdate' : 'Acionamento'}</span>
                  {a.agendada && <span className="rv-selo">Agendado</span>}
                  {a.revisaoOrigem && <span className="rv-selo">{[a.revisaoOrigem, a.revisaoDestino].filter(Boolean).join(' → ')}</span>}
                </div>
              </div>
              <div className="rv-secao">
                <h3>Motivo do acionamento</h3>
                <Texto texto={a.motivo} />
                <h3>Solução aplicada</h3>
                <Texto texto={a.solucao} />
                {(a.chamados.length > 0 || a.prs.length > 0) && (
                  <>
                    <h3>Chamados e PRs</h3>
                    <ul>
                      {a.chamados.map((c) => <li key={c}>Chamado {c}</li>)}
                      {a.prs.map((p) => <li key={p}><a href={linkDoPr(p)} target="_blank" rel="noreferrer">{p}</a></li>)}
                    </ul>
                  </>
                )}
                {a.documentos.length > 0 && (
                  <>
                    <h3>Documentos</h3>
                    <ul>{a.documentos.map((d) => <li key={d.url}><a href={d.url} target="_blank" rel="noreferrer">{d.descricao}</a></li>)}</ul>
                  </>
                )}
                {(imagens[a.id]?.length ?? 0) > 0 && (
                  <>
                    <h3>Imagens</h3>
                    {imagens[a.id].map((i, n) => (
                      <figure key={n}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={i.url} alt={i.nome} />
                        <figcaption>{i.nome}</figcaption>
                      </figure>
                    ))}
                  </>
                )}
              </div>
              {a.pendencia && <div className="rv-pendencia"><b>Pendência</b>{a.pendencia}</div>}
            </section>
          ))}
        </div>
      </article>
    </div>,
    document.body,
  );
}
