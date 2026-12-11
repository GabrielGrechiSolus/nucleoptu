import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PlantaEscritorio from './PlantaEscritorio';
import SalasReuniao from './SalasReuniao';
import type { Pessoa } from './comum';

const agora = { toMillis: () => Date.now() };
const pessoa = (uid: string, nome: string, extra: Partial<Pessoa> = {}): Pessoa => ({ uid, name: nome, status: 'online', lastSeenAt: agora, ...extra });
const mesas = [{ id: 'm1', nome: 'Mesa 1', norte: 2, sul: 1 }];

const abre = (props: Partial<React.ComponentProps<typeof PlantaEscritorio>> = {}) => {
  const acoes = { onEscolher: jest.fn(), onCadeiras: jest.fn(), onRemoverMesa: jest.fn(), onEliminar: jest.fn(), onRestaurar: jest.fn() };
  render(<PlantaEscritorio mesas={mesas} pessoas={[]} removidos={[]} meuUid="eu" configurando={false} salvando={false} {...acoes} {...props} />);
  return acoes;
};

describe('lugares do escritório', () => {
  it('renomeia o núcleo ao configurar', () => {
    const onRenomearNucleo = jest.fn();
    abre({ configurando: true, onRenomearNucleo } as never);
    const campo = screen.getByLabelText('Nome do Núcleo 01') as HTMLInputElement;
    fireEvent.change(campo, { target: { value: 'Suporte PTU' } });
    fireEvent.blur(campo);
    expect(onRenomearNucleo).toHaveBeenCalledWith('nucleo-1', 'Suporte PTU');
  });

  it('remove um núcleo ao configurar, menos o único', () => {
    const onRemoverNucleo = jest.fn();
    abre({ configurando: true, onRemoverNucleo, mesas: [1, 2, 3, 4].map((n) => ({ id: 'm' + n, nome: 'Mesa ' + n, norte: 4, sul: 4 })) } as never);
    fireEvent.click(screen.getAllByRole('button', { name: /Remover núcleo/ })[1]);
    expect(onRemoverNucleo).toHaveBeenCalledWith('nucleo-2', 'Núcleo 02');
  });

  it('agrupa de 3 em 3 mesas em núcleos', () => {
    abre({ mesas: [1, 2, 3, 4].map((n) => ({ id: 'm' + n, nome: 'Mesa ' + n, norte: 4, sul: 4 })) });
    expect(screen.getByRole('region', { name: 'Núcleo 01' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Núcleo 02' })).toBeTruthy();
  });

  it('mostra cadeiras vazias e senta na escolhida', () => {
    const { onEscolher } = abre();
    fireEvent.click(screen.getByTitle('Sentar em Mesa 1, lugar S1'));
    expect(onEscolher).toHaveBeenCalledWith('m1', 'm1-s1');
  });

  it('mostra no balão o chamado do Relatus, o local, os resolvidos e quem está na copa ou em reunião', () => {
    abre({ pessoas: [
      pessoa('a', 'Ana', { mesaId: 'm1', assentoId: 'm1-n1', workingOn: { tipo: 'Relatus', titulo: '570001 · Erro no A500', url: 'https://relatus.solus.inf.br/atendimentos/numero/570001' } }),
      pessoa('b', 'Bruno', { mesaId: 'm1', assentoId: 'm1-n2', status: 'pausa' }),
      pessoa('c', 'Carla', { mesaId: 'm1', assentoId: 'm1-s1', homeOfficeDays: [new Date().getDay()] }),
    ], resolvidos: { a: 3 }, emReuniao: new Set(['c']) });
    expect(screen.getByRole('link', { name: /570001 · Erro no A500/ }).getAttribute('href')).toContain('/numero/570001');
    expect(screen.getByText('Na copa (café)')).toBeTruthy();
    expect(screen.getByText('Em reunião')).toBeTruthy();
    expect(screen.getByText('Home office hoje')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getAllByText('Sem chamado em andamento').length).toBeGreaterThan(0);
  });

  it('configura cadeiras, remove mesa e elimina quem saiu', () => {
    const acoes = abre({ configurando: true, pessoas: [pessoa('a', 'Ana', { mesaId: 'm1', assentoId: 'm1-n1' })], removidos: [pessoa('x', 'Xavier')] });
    fireEvent.click(screen.getByRole('button', { name: 'Pôr cadeira no lado sul da Mesa 1' }));
    expect(acoes.onCadeiras).toHaveBeenCalledWith('m1', 'sul', 1);
    fireEvent.click(screen.getByRole('button', { name: 'Tirar cadeira do lado norte da Mesa 1' }));
    expect(acoes.onCadeiras).toHaveBeenCalledWith('m1', 'norte', -1);
    expect((screen.getByRole('button', { name: /Remover mesa/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Ana do escritório' }));
    expect(acoes.onEliminar.mock.calls[0][0].uid).toBe('a');
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }));
    expect(acoes.onRestaurar).toHaveBeenCalledWith('x');
  });
});

describe('salas de reunião programadas', () => {
  afterEach(() => jest.useRealTimers());

  it('abre a sala no horário e programa uma nova', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 9, 10) });
    const onEntrar = jest.fn();
    const onSalvar = jest.fn();
    const daily = { id: 'd', nome: 'Daily', dias: [1], datas: [], inicio: '09:00', fim: '09:30' };
    render(<SalasReuniao programadas={[daily, { ...daily, id: 'r', nome: 'Retro', dias: [5] }]} abertas={[]} pessoas={[]} configurando salvando={false} onEntrar={onEntrar} onSalvar={onSalvar} />);
    expect(screen.getByText(/Em andamento/)).toBeTruthy();
    expect(screen.getByText(/Próxima: sex/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Entrar/ }));
    expect(onEntrar).toHaveBeenCalledWith('reuniao-d-2026-12-07', 'Daily');
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome da reunião' }), { target: { value: 'Planejamento' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Datas avulsas' }), { target: { value: '15/12/2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Programar/ }));
    expect(onSalvar.mock.calls[0][0][2]).toMatchObject({ nome: 'Planejamento', dias: [], datas: ['2026-12-15'], inicio: '09:00', fim: '10:00' });
  });
});

describe('links das reuniões programadas', () => {
  afterEach(() => jest.useRealTimers());

  it('mostra o link da reunião e das gravações e programa com links', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 9, 10) });
    const onSalvar = jest.fn();
    const daily = { id: 'd', nome: 'Daily', dias: [1], datas: [], inicio: '09:00', fim: '09:30', link: 'https://meet.exemplo.com/daily', gravacoes: 'https://drive.exemplo.com/gravacoes' };
    render(<SalasReuniao programadas={[daily]} abertas={[]} pessoas={[]} configurando salvando={false} onEntrar={jest.fn()} onSalvar={onSalvar} />);
    expect(screen.getByRole('link', { name: /Link da reunião/ }).getAttribute('href')).toBe('https://meet.exemplo.com/daily');
    expect(screen.getByRole('link', { name: /Gravações/ }).getAttribute('href')).toBe('https://drive.exemplo.com/gravacoes');
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome da reunião' }), { target: { value: 'Retro' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Datas avulsas' }), { target: { value: '15/12/2026' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Link da reunião' }), { target: { value: 'http://inseguro' } });
    expect(screen.getByText(/precisam começar com https/)).toBeTruthy();
    expect((screen.getByRole('button', { name: /Programar/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox', { name: 'Link da reunião' }), { target: { value: 'https://meet.exemplo.com/retro' } });
    fireEvent.click(screen.getByRole('button', { name: /Programar/ }));
    expect(onSalvar.mock.calls[0][0][1]).toMatchObject({ nome: 'Retro', link: 'https://meet.exemplo.com/retro', gravacoes: '' });
  });
});
