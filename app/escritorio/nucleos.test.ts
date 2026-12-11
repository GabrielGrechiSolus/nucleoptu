import { adicionaNucleo, agrupaNucleos, removeNucleo, resolvidosHoje, situacaoDaPessoa } from './nucleos';
import type { Pessoa } from './comum';

const mesa = (n: number) => ({ id: `m${n}`, nome: `Mesa ${n}`, norte: 4, sul: 4 });
const agora = { toMillis: () => Date.now() };
const pessoa = (extra: Partial<Pessoa> = {}): Pessoa => ({ uid: 'a', name: 'Ana', status: 'online', lastSeenAt: agora, ...extra });

describe('nucleos do escritorio', () => {
  it('agrupa de 3 em 3 mesas', () => {
    const n = agrupaNucleos([1, 2, 3, 4, 5].map(mesa));
    expect(n.map((x) => [x.nome, x.mesas.length])).toEqual([['Núcleo 01', 3], ['Núcleo 02', 2]]);
  });

  it('adiciona um núcleo novo com 3 mesas, completando o último se faltar', () => {
    const completo = adicionaNucleo([1, 2, 3].map(mesa), 10);
    expect(completo).toHaveLength(6);
    expect(agrupaNucleos(completo).map((n) => n.mesas.length)).toEqual([3, 3]);
    expect(new Set(completo.map((m) => m.id)).size).toBe(6);
    const incompleto = adicionaNucleo([1, 2, 3, 4].map(mesa), 10);
    expect(agrupaNucleos(incompleto).map((n) => n.mesas.length)).toEqual([3, 3, 3]);
    expect(incompleto).toHaveLength(9);
  });

  it('remove um núcleo e reordena os nomes dos seguintes', () => {
    const mesas = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(mesa);
    const r = removeNucleo(mesas, { 'nucleo-1': 'A', 'nucleo-3': 'C' }, 'nucleo-2');
    expect(r.mesas.map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm7', 'm8', 'm9']);
    expect(r.nucleos).toEqual({ 'nucleo-1': 'A', 'nucleo-2': 'C' });
  });

  it('não remove o único núcleo', () => {
    const mesas = [1, 2, 3].map(mesa);
    expect(removeNucleo(mesas, {}, 'nucleo-1').mesas).toBe(mesas);
  });

  it('usa o nome personalizado do núcleo', () => {
    expect(agrupaNucleos([1, 2, 3, 4].map(mesa), { 'nucleo-2': 'Suporte PTU' }).map((x) => x.nome)).toEqual(['Núcleo 01', 'Suporte PTU']);
  });

  it('conta resolvidos hoje so do proprio login', () => {
    const hoje = new Date(2026, 11, 11);
    const c = (situacao: string, atualizadoEm: string, autoresLogin: string[]) => ({ situacao, atualizadoEm, autoresLogin }) as never;
    const lista = [c('corrigido', '11/12/2026', ['Ana-Git']), c('encerrado', '11/12/2026', ['ana-git']), c('em-correcao', '11/12/2026', ['ana-git']), c('corrigido', '10/12/2026', ['ana-git']), c('corrigido', '11/12/2026', ['outro'])];
    expect(resolvidosHoje(lista, 'ana-git', hoje)).toBe(2);
    expect(resolvidosHoje(lista, '', hoje)).toBe(0);
  });

  it('descreve a situacao: reuniao, copa, offline e home office', () => {
    const sexta = new Date(2026, 11, 11);
    expect(situacaoDaPessoa(pessoa(), true, sexta)).toMatchObject({ rotulo: 'Em reunião', tipo: 'reuniao' });
    expect(situacaoDaPessoa(pessoa({ status: 'pausa' }), false, sexta)).toMatchObject({ tipo: 'copa' });
    expect(situacaoDaPessoa(pessoa({ lastSeenAt: undefined }), false, sexta)).toMatchObject({ tipo: 'offline' });
    expect(situacaoDaPessoa(pessoa({ homeOfficeDays: [5] }), false, sexta).local).toBe('Home office hoje');
    expect(situacaoDaPessoa(pessoa({ homeOfficeDays: [1] }), false, sexta).local).toBe('No escritório hoje');
  });
});
