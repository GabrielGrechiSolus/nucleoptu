import { urlSegura } from './url';

export type Lado = 'norte' | 'sul';

export interface MesaPlanta {
  id: string;
  nome: string;
  norte: number;
  sul: number;
}

export interface ReuniaoProgramada {
  id: string;
  nome: string;
  dias: number[];
  datas: string[];
  inicio: string;
  fim: string;
  link: string;
  gravacoes: string;
}

export interface Planta {
  mesas: MesaPlanta[];
  removidos: string[];
  reunioes: ReuniaoProgramada[];
  nucleos: Record<string, string>;
}

export const NOME_NUCLEO_MAX = 40;

export const MAX_CADEIRAS = 12;
export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MESAS_PADRAO: MesaPlanta[] = [1, 2, 3].map((n) => ({ id: `mesa-${n}`, nome: `Mesa ${n}`, norte: 4, sul: 4 }));

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const limita = (v: unknown, min: number, max: number, padrao: number) => Math.max(min, Math.min(max, Math.trunc(Number(v)) || padrao));
const textos = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : []);

export function lePlanta(dados: Record<string, unknown> | undefined): Planta {
  const mesas = (Array.isArray(dados?.mesas) ? dados.mesas : [])
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && !!m.id && !!m.nome)
    .map((m) => ({ id: String(m.id), nome: String(m.nome), norte: limita(m.norte, 0, MAX_CADEIRAS, 4), sul: limita(m.sul, 0, MAX_CADEIRAS, 4) }));
  const reunioes = (Array.isArray(dados?.reunioes) ? dados.reunioes : [])
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !!r.id && !!r.nome && HORA.test(String(r.inicio)) && HORA.test(String(r.fim)))
    .map((r) => ({
      id: String(r.id),
      nome: String(r.nome),
      dias: (Array.isArray(r.dias) ? r.dias : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
      datas: textos(r.datas).filter((d) => DATA.test(d)),
      inicio: String(r.inicio),
      fim: String(r.fim),
      link: urlSegura(r.link),
      gravacoes: urlSegura(r.gravacoes),
    }));
  const bruto = dados?.nucleos && typeof dados.nucleos === 'object' ? (dados.nucleos as Record<string, unknown>) : {};
  const nucleos = Object.fromEntries(Object.entries(bruto).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, String(v).trim().slice(0, NOME_NUCLEO_MAX)]));
  return { mesas: mesas.length ? mesas : MESAS_PADRAO, removidos: textos(dados?.removidos), reunioes, nucleos };
}

export function mudaCadeiras(mesas: MesaPlanta[], mesaId: string, lado: Lado, passo: number): MesaPlanta[] {
  return mesas.map((m) => {
    if (m.id !== mesaId) return m;
    const outro = lado === 'norte' ? m.sul : m.norte;
    const minimo = outro ? 0 : 1;
    return { ...m, [lado]: Math.max(minimo, Math.min(MAX_CADEIRAS, m[lado] + passo)) };
  });
}

export const removeMesa = (mesas: MesaPlanta[], mesaId: string) => (mesas.length > 1 ? mesas.filter((m) => m.id !== mesaId) : mesas);

export const assentosDe = (mesa: MesaPlanta, lado: Lado) => Array.from({ length: mesa[lado] }, (_, i) => ({ id: `${mesa.id}-${lado === 'norte' ? 'n' : 's'}${i + 1}`, nome: `${lado === 'norte' ? 'N' : 'S'}${i + 1}` }));

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const dataLocal = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
const horaLocal = (d: Date) => `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;

const ocorreNoDia = (r: ReuniaoProgramada, dia: Date) => r.datas.includes(dataLocal(dia)) || r.dias.includes(dia.getDay());

export const salaDaReuniao = (r: ReuniaoProgramada, dia: Date) => `reuniao-${r.id}-${dataLocal(dia)}`;

export function emAndamento(r: ReuniaoProgramada, agora: Date): boolean {
  const hora = horaLocal(agora);
  return ocorreNoDia(r, agora) && r.inicio <= hora && hora < r.fim;
}

export function proximaOcorrencia(r: ReuniaoProgramada, agora: Date): Date | null {
  for (let i = 0; i <= 366; i++) {
    const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
    if (!ocorreNoDia(r, dia)) continue;
    const [h, m] = r.inicio.split(':').map(Number);
    const inicio = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m);
    if (i > 0 || horaLocal(agora) < r.fim) return inicio;
  }
  return null;
}

export function descreveReuniao(r: ReuniaoProgramada): string {
  const dias = r.dias.length ? r.dias.slice().sort().map((d) => DIAS_SEMANA[d]).join(', ') : '';
  const datas = r.datas.map((d) => d.split('-').reverse().join('/')).join(', ');
  return `${[dias, datas].filter(Boolean).join(' · ')} · ${r.inicio} às ${r.fim}`;
}
