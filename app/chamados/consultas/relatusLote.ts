import { estadoRelatus, obtemRelatus } from '../relatusCache';
import type { DetalheRelatus } from '../relatusDados';

export interface ResultadoRelatus {
  consultados: number;
  jaSalvos: number;
  concluidosIgnorados: number;
  erros: number;
  falhasExtras: number;
  parado: boolean;
  aviso: string;
}

interface Opcoes {
  numeros: string[];
  forcar?: boolean;
  paralelo?: number;
  onProgresso: (feito: number, total: number) => void;
  deveParar: () => boolean;
  aoConsultar?: (numero: string, dados: DetalheRelatus) => Promise<void>;
}

export async function consultaRelatusEmLote({ numeros, forcar = false, paralelo = 3, onProgresso, deveParar, aoConsultar }: Opcoes): Promise<ResultadoRelatus> {
  const res: ResultadoRelatus = { consultados: 0, jaSalvos: 0, concluidosIgnorados: 0, erros: 0, falhasExtras: 0, parado: false, aviso: '' };
  const pendentes: string[] = [];
  for (const numero of numeros) {
    const estado = forcar ? 'ausente' : await estadoRelatus(numero);
    if (estado === 'concluido') res.concluidosIgnorados++;
    else if (estado === 'valido') res.jaSalvos++;
    else pendentes.push(numero);
  }
  let feito = res.concluidosIgnorados + res.jaSalvos;
  onProgresso(feito, numeros.length);
  let proximo = 0;
  const trabalha = async () => {
    while (!res.parado && proximo < pendentes.length) {
      if (deveParar()) {
        res.parado = true;
        return;
      }
      const numero = pendentes[proximo++];
      try {
        const consulta = await obtemRelatus(numero, true);
        res.consultados++;
        if (aoConsultar) await aoConsultar(numero, consulta.dados).catch(() => { res.falhasExtras++; });
      } catch (e) {
        res.erros++;
        const mensagem = e instanceof Error ? e.message : 'Falha ao consultar o Relatus.';
        if (!res.aviso) res.aviso = mensagem;
        if (/entr(e|ar)|login|sess[aã]o|permiss|limite|muitas/i.test(mensagem)) res.parado = true;
      }
      feito++;
      onProgresso(feito, numeros.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(paralelo, pendentes.length) }, trabalha));
  return res;
}
