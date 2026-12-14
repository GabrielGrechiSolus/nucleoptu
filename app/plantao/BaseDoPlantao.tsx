'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Upload } from 'lucide-react';
import { filtraProcedimentos, leImportacao, type Procedimento } from './base';
import { gravaProcedimento, importaAtualizacao, observaBase } from './dados';

const VAZIO = { categoria: '', titulo: '', texto: '', link: '' };

export default function BaseDoPlantao({ uid }: { uid: string }) {
  const [lista, setLista] = useState<Procedimento[]>([]);
  const [busca, setBusca] = useState('');
  const [novo, setNovo] = useState(VAZIO);
  const [editando, setEditando] = useState('');
  const [aberto, setAberto] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => observaBase(setLista, () => setErro('Não foi possível ler a base do plantão.')), []);

  const importar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    setErro('');
    setAviso('');
    try {
      const { atualizacoes, procedimentos } = leImportacao(await arquivo.text());
      for (const a of atualizacoes) await importaAtualizacao(a, uid);
      for (const p of procedimentos) await gravaProcedimento(p, uid);
      setAviso(`Importados: ${atualizacoes.length} atualização(ões) e ${procedimentos.length} procedimento(s).`);
    } catch (falha) {
      setErro((falha as Error).message || 'Não foi possível importar o arquivo.');
    }
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novo.titulo.trim()) return setErro('Informe o título.');
    setErro('');
    try {
      const [p] = leImportacao(JSON.stringify({ procedimentos: [{ ...novo, id: editando || `p-${Date.now()}` }] })).procedimentos;
      await gravaProcedimento(p, uid);
      setNovo(VAZIO);
      setEditando('');
      setAberto(false);
    } catch {
      setErro('Não foi possível gravar o procedimento.');
    }
  };

  const editar = (p: Procedimento) => {
    setNovo({ categoria: p.categoria, titulo: p.titulo, texto: p.texto, link: p.link });
    setEditando(p.id);
    setAberto(true);
  };

  const campo = (chave: keyof typeof VAZIO) => ({ value: novo[chave], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setNovo((n) => ({ ...n, [chave]: e.target.value })) });
  const achados = filtraProcedimentos(lista, busca);
  const categorias = [...new Set(achados.map((p) => p.categoria))];

  return (
    <section className="rel-box space-y-3" aria-label="Base do plantão">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="rel-subtitle flex items-center gap-2"><BookOpen size={16} /> Base do plantão</h2>
        <div className="flex flex-wrap gap-2">
          <label className="rel-btn rel-btn-outline rel-btn-sm cursor-pointer"><Upload size={13} /> Importar arquivo<input type="file" accept="application/json,.json" className="sr-only" aria-label="Importar arquivo" onChange={(e) => void importar(e)} /></label>
          <button type="button" className="rel-btn rel-btn-outline rel-btn-sm" onClick={() => { setAberto(!aberto); setEditando(''); setNovo(VAZIO); }}>Novo procedimento</button>
        </div>
      </div>
      {aviso && <p className="rel-notice rel-notice-ok">{aviso}</p>}
      {erro && <p className="rel-notice rel-notice-error">{erro}</p>}
      {aberto && (
        <form onSubmit={(e) => void salvar(e)} className="grid gap-2 md:grid-cols-2" aria-label="Procedimento">
          <label className="rel-field rel-label">Categoria<input className="rel-input" {...campo('categoria')} /></label>
          <label className="rel-field rel-label">Título<input className="rel-input" {...campo('titulo')} /></label>
          <label className="rel-field rel-label md:col-span-2">Passo a passo<textarea rows={8} maxLength={8000} className="rel-input" {...campo('texto')} /></label>
          <label className="rel-field rel-label md:col-span-2">Link (https)<input className="rel-input" {...campo('link')} /></label>
          <p className="rel-desc md:col-span-2">Não registre senha, token nem certificado.</p>
          <div><button type="submit" className="rel-btn rel-btn-primary rel-btn-sm">{editando ? 'Salvar alteração' : 'Adicionar'}</button></div>
        </form>
      )}
      <input className="rel-input w-full" aria-label="Buscar na base" placeholder="Buscar: pkg_util, certificado, acionamento..." value={busca} onChange={(e) => setBusca(e.target.value)} />
      {categorias.map((c) => (
        <div key={c} className="space-y-1">
          <h3 className="rel-label">{c}</h3>
          {achados.filter((p) => p.categoria === c).map((p) => (
            <details key={p.id} className="rel-box-flat">
              <summary className="cursor-pointer font-semibold">{p.titulo}</summary>
              {p.texto && <p className="rel-value whitespace-pre-wrap break-words">{p.texto}</p>}
              <div className="mt-1 flex flex-wrap gap-2">
                {p.link && <a href={p.link} target="_blank" rel="noreferrer" className="rel-link">Abrir documento</a>}
                <button type="button" className="rel-btn rel-btn-ghost rel-btn-sm" onClick={() => editar(p)}>Editar</button>
              </div>
            </details>
          ))}
        </div>
      ))}
      {!achados.length && <p className="rel-desc">{lista.length ? 'Nada encontrado.' : 'Nenhum procedimento. Use Importar arquivo ou Novo procedimento.'}</p>}
    </section>
  );
}
