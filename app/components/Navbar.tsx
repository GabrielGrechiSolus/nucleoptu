'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, LogOut, Search, Star } from 'lucide-react';
import { contemRota, filtraMenu, itensDoMenu, rotaAtiva, somaContadores, type ItemMenu, type NoMenu } from './navegacao';

const CURTOS: Record<string, string> = {
  'Chat da equipe': 'Chat',
  'Escritório virtual': 'Escritório',
  'Apoio ao atendimento': 'Apoio',
  'Conta e administração': 'Conta',
};

const curto = (label: string) => CURTOS[label] ?? label;

const botao = (ativo: boolean) =>
  `flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
    ativo ? 'bg-[#00518C]/10 text-[#00518C] font-semibold' : 'text-[#454343] hover:bg-[#00518C]/5 hover:text-[#00518C]'
  }`;

function Contador({ total }: { total: number }) {
  if (total <= 0) return null;
  return <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{total > 99 ? '99+' : total}</span>;
}

interface Props {
  menu: NoMenu[];
  pathname: string;
  contadorDe: (href: string) => number;
  favoritos: string[];
  alternarFavorito: (item: ItemMenu) => void;
  onSair: () => void;
}

export default function Navbar({ menu, pathname, contadorDe, favoritos, alternarFavorito, onSair }: Props) {
  const router = useRouter();
  const [aberto, setAberto] = useState('');
  const [busca, setBusca] = useState('');
  const barra = useRef<HTMLElement>(null);

  const fecha = () => {
    setAberto('');
    setBusca('');
  };

  useEffect(() => {
    const fora = (e: MouseEvent) => {
      if (!barra.current?.contains(e.target as Node)) fecha();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fecha();
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('navbar-search')?.focus();
      }
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, []);

  const todos = itensDoMenu(menu);
  const meusFavoritos = favoritos.map((href) => todos.find((i) => i.href === href)).filter((i): i is ItemMenu => !!i);
  const achados = busca.trim() ? itensDoMenu(filtraMenu(menu, busca)) : [];

  const linha = (item: ItemMenu) => {
    const Icon = item.icon;
    const favorito = favoritos.includes(item.href);
    return (
      <div key={item.href} className="group flex items-center gap-1">
        <Link
          href={item.href}
          onClick={fecha}
          className={`flex flex-1 items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 text-sm ${
            rotaAtiva(pathname, item.href) ? 'bg-[#00518C]/10 font-semibold text-[#00518C]' : 'text-[#454343] hover:bg-[#00518C]/5 hover:text-[#00518C]'
          }`}
        >
          <Icon size={16} className="shrink-0" />
          <span className="flex-1">{item.label}</span>
          <Contador total={contadorDe(item.href)} />
        </Link>
        <button
          type="button"
          onClick={() => alternarFavorito(item)}
          aria-label={favorito ? `Remover ${item.label} dos favoritos` : `Favoritar ${item.label}`}
          className={`rounded p-1.5 ${favorito ? 'text-amber-500' : 'text-[#999] opacity-0 hover:text-amber-500 group-hover:opacity-100 focus:opacity-100'}`}
        >
          <Star size={14} fill={favorito ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  };

  const painel = 'absolute top-full z-40 mt-2 min-w-[240px] rounded-xl border border-[#ebebf0] bg-white p-1.5 shadow-xl';

  return (
    <nav ref={barra} aria-label="Menu principal" className="relative z-30 hidden shrink-0 items-center gap-1 border-b border-[#ebebf0] bg-white px-4 py-2 shadow-sm lg:flex">
      {menu.map((no) => {
        const Icon = no.icon;
        if (no.tipo === 'item') {
          return (
            <Link key={no.href} href={no.href} onClick={fecha} title={no.label} className={botao(rotaAtiva(pathname, no.href))}>
              <Icon size={16} className="hidden shrink-0 xl:block" />
              {curto(no.label)}
              <Contador total={contadorDe(no.href)} />
            </Link>
          );
        }
        const estaAberto = aberto === no.id;
        return (
          <div key={no.id} className="relative">
            <button type="button" aria-expanded={estaAberto} title={no.label} onClick={() => setAberto(estaAberto ? '' : no.id)} className={botao(estaAberto || contemRota(no, pathname))}>
              <Icon size={16} className="hidden shrink-0 xl:block" />
              {curto(no.label)}
              <Contador total={somaContadores(no, contadorDe)} />
              <ChevronDown size={14} className={`transition-transform ${estaAberto ? 'rotate-180' : ''}`} />
            </button>
            {estaAberto && (
              <div className={`${painel} left-0`}>
                {itensDoMenu(no.filhos).map(linha)}
                {no.id === 'conta' && (
                  <button type="button" onClick={onSair} className="mt-1 flex w-full items-center gap-3 border-t border-[#ebebf0] px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
                    <LogOut size={16} /> Sair
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      <div className="ml-auto flex min-w-0 items-center justify-end gap-1">
        {meusFavoritos.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} onClick={fecha} title={`Favorito: ${item.label}`} aria-label={`Favorito: ${item.label}`} className="hidden rounded-full p-2 text-amber-600 hover:bg-amber-500/10 2xl:block">
              <Icon size={16} />
            </Link>
          );
        })}
        <div className="relative hidden w-36 min-w-0 shrink xl:block 2xl:w-56">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#999]" />
          <input
            id="navbar-search"
            type="text"
            aria-label="Buscar no menu"
            placeholder="Buscar (Ctrl K)"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && achados[0]) {
                router.push(achados[0].href);
                fecha();
              }
            }}
            className="w-full text-sm"
            style={{ paddingLeft: 32 }}
          />
          {busca.trim() && (
            <div className={`${painel} right-0`}>
              {achados.length ? achados.map(linha) : <p className="px-3 py-2 text-xs text-[#999]">Nada encontrado.</p>}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
