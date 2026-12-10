import { planejaVinculosDosBugs } from './vinculoBugs';
import { bugsDoAtendimento, chamadoAnteriorDe } from './relatusDados';
import type { Chamado } from './parse';

const contexto = (id: string, prs = [{ numero: '10', repo: 'banco' }]) => ({ id, numero: `${id.slice(0, 3)}.${id.slice(3)}`, assunto: 'Correção', prs, autores: ['Ana'], autoresLogin: ['ana'] }) as unknown as Chamado;

describe('Bug Fix e Bug Origem do Relatus', () => {
  it('le os campos do atendimento', () => {
    expect(bugsDoAtendimento({ bugfixChamadoId: 568942, bugfixTexto: '<p>Já corrigido</p>', bugOrigemChamadoId: null, bugOrigemJustificativa: '  Falha antiga  ', bugOrigemTexto: '' })).toEqual({
      bugfix: { chamado: '568942', texto: 'Já corrigido' },
      bugOrigem: { chamado: '', justificativa: 'Falha antiga', texto: '' },
    });
    expect(bugsDoAtendimento({})).toEqual({});
  });

  it('bug fix abre o pedido de aplicacao com o contexto do chamado ja corrigido', () => {
    const planos = planejaVinculosDosBugs('569.439', { cliente: 'Unimed X', titulo: 'A500 sem executante', bugfix: { chamado: '568942', texto: '' } }, [contexto('568942')]);
    expect(planos).toHaveLength(1);
    expect(planos[0]).toMatchObject({ id: 'bugfix-569439-568942', tipo: 'bugfix', chamadoNumero: '569.439', cliente: 'Unimed X', status: 'aberto' });
  });

  it('bug origem so vincula, sem pedir aplicacao', () => {
    const planos = planejaVinculosDosBugs('569439', { cliente: 'U', titulo: 'T', bugOrigem: { chamado: '568000', justificativa: '', texto: 'Veio da revision 4000' } }, [contexto('568000')]);
    expect(planos[0]).toMatchObject({ id: 'bugorigem-569439-568000', tipo: 'origem', status: 'nao-solicitada', observacao: 'Veio da revision 4000' });
  });

  it('ignora quando nao ha contexto, quando o contexto nao tem PR e quando aponta para si mesmo', () => {
    expect(planejaVinculosDosBugs('569439', { bugfix: { chamado: '111111', texto: '' } }, [])).toEqual([]);
    expect(planejaVinculosDosBugs('569439', { bugfix: { chamado: '568942', texto: '' } }, [contexto('568942', [])])).toEqual([]);
    expect(planejaVinculosDosBugs('569439', { bugfix: { chamado: '569439', texto: '' } }, [contexto('569439')])).toEqual([]);
  });
});

describe('chamado complementar', () => {
  it('acha o chamado anterior pelo atendimento ou pelos anexos herdados', () => {
    expect(chamadoAnteriorDe({ chamadoPaiNumero: '568.100' }, [], '569000')).toBe('568100');
    expect(chamadoAnteriorDe({}, [{ id: '1', nome: 'a', chamadoPai: '569000' }, { id: '2', nome: 'b', chamadoPai: '567001' }], '569.000')).toBe('567001');
    expect(chamadoAnteriorDe({}, [{ id: '1', nome: 'a' }], '569000')).toBe('');
  });

  it('o número do Bug Fix fica só com dígitos', () => {
    expect(bugsDoAtendimento({ bugfixChamadoId: '568.942' }).bugfix?.chamado).toBe('568942');
  });
});
