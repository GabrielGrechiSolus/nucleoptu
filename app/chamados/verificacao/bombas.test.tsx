import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { limpaDadosSalvos } from '../dadosSalvos';
import type { CartaoQuadro } from '../bmQuadro';
import { LIMITE_FILA, bombasDe, fechadosNoBm, soNoBm } from './bombas';
import { classificaLinha } from './classifica';
import PainelFila from './PainelFila';

jest.mock('../atualizaGit', () => ({ tokenDoLogin: jest.fn(async () => 'token-de-teste') }));

const item = (numero: number, operador: string, dataAbertura: string, horas?: number) =>
  classificaLinha({ numero, titulo: `Chamado ${numero}`, cliente: 'Cliente A', operador, modalidade: 'SUPORTE', status: '', destaque: '', dataAbertura }, new Map(horas === undefined ? [] : [[String(numero), horas]]), Date.parse('2026-12-08'));

const cartao = (cardId: number, numero: string, secao: number, extra: Partial<CartaoQuadro> = {}) => ({ cardId, numero, secao, titulo: `Cartão ${cardId}`, tipoId: null, coluna: secao >= 4 ? 'Concluído' : 'Em análise', responsavel: 'Resp', url: `https://exemplo.invalid/${cardId}`, ...extra }) as CartaoQuadro;

const itens = [item(570001, 'Pessoa Um', '2026-12-07', 0), item(570002, 'Pessoa Um', '2026-10-01'), item(570003, 'Pessoa Dois', '2026-12-05'), item(570004, 'Pessoa Dois', '2026-12-06', 30)];
const cartoes = [
  cartao(1, '570003', 4),
  cartao(2, '570004', 4),
  cartao(3, '570004', 2),
  cartao(4, '560000', 2),
  cartao(5, '560001', 5),
  cartao(6, '570001', 2),
  cartao(7, '560002', 2, { tipoId: 7, titulo: 'Report: 560.002' }),
];

describe('bombas da fila', () => {
  it('identifica SLA estourado, tempo aberto e chamado fechado no BM', () => {
    const fechados = fechadosNoBm(cartoes);
    expect([...fechados].sort()).toEqual(['560001', '570003']);
    expect(itens.map((i) => bombasDe(i, 30, fechados))).toEqual([['estourado'], ['antigo'], ['fechado-bm'], []]);
    expect(bombasDe(itens[1], 90, fechados)).toEqual([]);
  });

  it('lista o que está aberto no BM e não está aberto no Relatus, sem reports', () => {
    expect(soNoBm(cartoes, itens).map((c) => c.numero)).toEqual(['560000']);
  });

  describe('na tela', () => {
    const monta = (lista = itens) => {
      limpaDadosSalvos();
      global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ perfil: 'P', lidoEm: '2026-12-08T10:00:00Z', avisos: [], itens: lista }) })) as unknown as typeof fetch;
      render(<PainelFila contextos={[]} cartoes={cartoes} hrefDoContexto={(id) => id} />);
      return screen.findByRole('button', { name: /SLA estourado/ });
    };
    const numeros = () => screen.queryAllByRole('link', { name: /^5[67]\d{4}/ }).map((a) => a.textContent?.slice(0, 6));

    it('cada bomba mostra a quantidade e filtra ao clicar', async () => {
      await monta();
      expect(screen.getByRole('button', { name: /SLA estourado/ }).textContent).toContain('1');
      fireEvent.click(screen.getByRole('button', { name: /Aberto há mais de 30 dias/ }));
      expect(numeros()).toEqual(['570002']);
      fireEvent.click(screen.getByRole('button', { name: /Fechado no BM, aberto no Relatus/ }));
      expect(numeros()).toEqual(['570003']);
      fireEvent.click(screen.getByRole('button', { name: /Aberto no BM, fora do Relatus/ }));
      expect(numeros()).toEqual(['560000']);
      fireEvent.click(screen.getByRole('button', { name: /Aberto no BM, fora do Relatus/ }));
      expect(screen.getByRole('combobox', { name: 'Agrupar por' })).toBeTruthy();
    });

    it('há um contador por grupo, e clicar mostra só aquele grupo', async () => {
      await monta();
      fireEvent.change(screen.getByRole('combobox', { name: 'Agrupar por' }), { target: { value: 'operador' } });
      const contadores = screen.getByRole('group', { name: 'Contadores por grupo' });
      expect(within(contadores).getAllByRole('button').map((b) => b.textContent)).toEqual(['Pessoa Dois21', 'Pessoa Um22']);
      fireEvent.click(within(contadores).getByRole('button', { name: /Pessoa Um/ }));
      expect(numeros()).toEqual(['570001', '570002']);
      fireEvent.click(within(contadores).getByRole('button', { name: /Pessoa Um/ }));
      expect(numeros()).toHaveLength(4);
    });

    it('a fila acima do limite vira uma bomba', async () => {
      expect(LIMITE_FILA).toBe(130);
      await monta(Array.from({ length: 131 }, (_, i) => item(580000 + i, 'Pessoa Um', '2026-12-07')));
      expect(screen.getByRole('alert').textContent).toContain('131 chamados abertos, acima do limite de 130');
    });

    it('dentro do limite não há alerta de fila cheia', async () => {
      await monta();
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });
});
