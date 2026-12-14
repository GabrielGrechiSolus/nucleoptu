export interface Plantao {
  nome: string;
  equipe: string;
  inicio: string;
  fim: string;
  descricao: string;
}

export const TIPOS = { banco: 'Banco (SolusUpdate)', docker: 'Imagens Docker', scripts: 'Scripts', api: 'API', modulo: 'Módulo' } as const;
export const SITUACOES = { agendada: 'Agendada', andamento: 'Em andamento', concluida: 'Concluída', revertida: 'Revertida' } as const;

export interface Atualizacao {
  id: string;
  cliente: string;
  tipo: keyof typeof TIPOS;
  revisaoOrigem: string;
  revisaoDestino: string;
  inicio: string;
  fim: string;
  responsavel: string;
  chamado: string;
  status: keyof typeof SITUACOES;
  observacao: string;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const DIA_MS = 86_400_000;

const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const normaliza = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const objetos = (lista: unknown): Record<string, unknown>[] =>
  Array.isArray(lista) ? lista.filter((l): l is Record<string, unknown> => Boolean(l) && typeof l === 'object') : [];

export function plantoesDoCronograma(eventos: unknown, colaboradores: unknown): Plantao[] {
  const pessoas = new Map(objetos(colaboradores).map((c) => [texto(c.id), c]));
  return objetos(eventos)
    .filter((e) => e.tipo !== 'FERIADO' && /plantao/.test(normaliza(`${texto(e.descricao)} ${texto(e.observacao)}`)))
    .flatMap((e) => {
      const pessoa = pessoas.get(texto(e.colaboradorId));
      const inicio = texto(e.dataInicio).slice(0, 10);
      const fim = texto(e.dataFim).slice(0, 10);
      if (!pessoa || !DATA.test(inicio)) return [];
      return [{ nome: texto(pessoa.nome), equipe: texto(pessoa.perfilNome), inicio, fim: DATA.test(fim) ? fim : inicio, descricao: texto(e.descricao) }];
    })
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nome.localeCompare(b.nome));
}

export function agoraEProximo(plantoes: Plantao[], hoje: string): { agora: Plantao[]; proximos: Plantao[] } {
  const agora = plantoes.filter((p) => p.inicio <= hoje && hoje <= p.fim);
  const futuros = plantoes.filter((p) => p.inicio > hoje && !agora.some((a) => a.nome === p.nome && a.fim >= p.inicio));
  const primeiro = futuros.reduce((menor, p) => (!menor || p.inicio < menor ? p.inicio : menor), '');
  return { agora, proximos: futuros.filter((p) => p.inicio === primeiro) };
}

export function semanasPorPessoa(plantoes: Plantao[]): { nome: string; semanas: number }[] {
  const dias = new Map<string, Set<number>>();
  for (const p of plantoes) {
    const meus = dias.get(p.nome) ?? new Set<number>();
    for (let d = Date.parse(p.inicio); d <= Date.parse(p.fim); d += DIA_MS) meus.add(d);
    dias.set(p.nome, meus);
  }
  return [...dias]
    .map(([nome, d]) => ({ nome, semanas: Math.max(1, Math.round(d.size / 7)) }))
    .sort((a, b) => b.semanas - a.semanas || a.nome.localeCompare(b.nome));
}

export function validaAtualizacao(a: Omit<Atualizacao, 'id'>): string {
  if (!a.cliente.trim()) return 'Informe o cliente.';
  if (!a.responsavel.trim()) return 'Informe o responsável.';
  if (!a.inicio || !a.fim) return 'Informe o início e o fim da janela.';
  if (a.fim <= a.inicio) return 'O fim da janela precisa ser depois do início.';
  return '';
}

const aberta = (a: Atualizacao) => a.status === 'agendada' || a.status === 'andamento';

export const mesmaPessoa = (a: string, b: string) => {
  const [x, y] = [normaliza(a), normaliza(b)];
  return x === y || y.startsWith(`${x} `) || x.startsWith(`${y} `);
};

export function conflitosDaAgenda(agenda: Atualizacao[], plantoes: Plantao[]): Map<string, string[]> {
  const avisos = new Map<string, string[]>();
  for (const a of agenda.filter(aberta)) {
    const meus = agenda.filter((b) => b.id !== a.id && aberta(b) && a.inicio < b.fim && b.inicio < a.fim).map((b) => `Janela no mesmo horário de ${b.cliente}.`);
    const doDia = agoraEProximo(plantoes, a.inicio.slice(0, 10)).agora;
    if (doDia.length && !doDia.some((p) => mesmaPessoa(a.responsavel, p.nome))) meus.push(`${a.responsavel} não está de plantão nesse dia.`);
    if (meus.length) avisos.set(a.id, meus);
  }
  return avisos;
}
