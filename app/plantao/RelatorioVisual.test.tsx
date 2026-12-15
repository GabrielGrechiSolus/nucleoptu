import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import RelatorioVisual from './RelatorioVisual';
import { blocosDeTexto, type Atendimento } from './relatorio';

const base: Atendimento = { id: '1', uid: 'u1', analista: 'Ana Silva', tipo: 'update', data: '2026-12-15', cliente: 'Cliente A', motivo: 'Sistema parado.', solucao: 'Das 18h às 20h.\n\nBanco\n• Recompilado\n• Revisado', revisaoOrigem: '40126', revisaoDestino: '40127', agendada: true, chamados: ['123456'], prs: ['banco#10'], documentos: [{ descricao: 'Manual', url: 'https://exemplo.com/manual' }], pendencia: 'Testar login', atualizacaoId: '' };

const abre = (parte: Partial<React.ComponentProps<typeof RelatorioVisual>> = {}) => {
  const fechar = jest.fn();
  render(<RelatorioVisual analista="Ana Silva" assunto="Plantão - 14/12/2026 a 21/12/2026" inicio="2026-12-14" fim="2026-12-21" outras="Sem VPN" ocorrencias={[base]} fotos={{ u1: 'https://exemplo.com/ana.png' }} onBaixarWord={jest.fn()} onEmail={jest.fn()} onFechar={fechar} {...parte} />);
  return { fechar, dialogo: screen.getByRole('dialog', { name: 'Relatório do plantão' }) };
};

describe('texto do atendimento', () => {
  it('separa parágrafos, subtítulos e itens', () => {
    expect(blocosDeTexto(base.solucao)).toEqual([
      { tipo: 'paragrafo', texto: 'Das 18h às 20h.' },
      { tipo: 'titulo', texto: 'Banco' },
      { tipo: 'lista', itens: ['Recompilado', 'Revisado'] },
    ]);
  });
});

describe('relatório visual', () => {
  it('mostra foto, resumo, seções e links do atendimento', () => {
    const { dialogo } = abre();
    expect(within(dialogo).getAllByRole('img', { name: 'Ana Silva' })[0].getAttribute('src')).toBe('https://exemplo.com/ana.png');
    expect(within(dialogo).getByRole('heading', { name: 'Cliente A' })).toBeTruthy();
    expect(within(dialogo).getByRole('heading', { name: 'Banco' })).toBeTruthy();
    expect(within(dialogo).getByText('Recompilado')).toBeTruthy();
    expect(within(dialogo).getByRole('link', { name: 'Manual' }).getAttribute('href')).toBe('https://exemplo.com/manual');
    expect(within(dialogo).getByRole('link', { name: 'banco#10' }).getAttribute('href')).toBe('https://github.com/solussaude/banco/pull/10');
    expect(dialogo.textContent).toContain('Testar login');
    expect(dialogo.textContent).toContain('Sem VPN');
  });

  it('usa as iniciais sem foto, imprime para PDF e fecha', () => {
    const imprime = jest.fn();
    window.print = imprime;
    const { fechar, dialogo } = abre({ fotos: {} });
    expect(within(dialogo).getAllByRole('img', { name: 'Ana Silva' })[0].textContent).toBe('AS');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Baixar PDF' }));
    expect(imprime).toHaveBeenCalled();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Fechar' }));
    expect(fechar).toHaveBeenCalled();
  });
});
