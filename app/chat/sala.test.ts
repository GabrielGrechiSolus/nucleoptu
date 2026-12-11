import { resolveSala } from './sala';

const daily = { id: '17', nome: 'Daily do Núcleo', dias: [1], datas: [], inicio: '09:00', fim: '09:30', link: 'https://meet.exemplo.com/d', gravacoes: 'https://drive.exemplo.com/g' };

describe('sala de reuniao no chat', () => {
  it('usa nome e links da reuniao programada quando a sala ainda nao os guarda', () => {
    expect(resolveSala('reuniao-17-2026-12-07', { anfitriaoNome: 'Ana', status: 'aberta' }, [daily])).toMatchObject({ nome: 'Daily do Núcleo', link: 'https://meet.exemplo.com/d', gravacoes: 'https://drive.exemplo.com/g', encerrada: false, programada: true });
  });
  it('prefere o que a sala guarda e reconhece a encerrada', () => {
    const s = resolveSala('reuniao-17-2026-12-07', { nome: 'Daily especial', link: 'https://outro.com/x', status: 'encerrada', anfitriaoUid: 'u1' }, [daily]);
    expect(s).toMatchObject({ nome: 'Daily especial', link: 'https://outro.com/x', encerrada: true, anfitriaoUid: 'u1' });
  });
  it('sala avulsa leva o nome do anfitriao e ignora link inseguro', () => {
    expect(resolveSala('abc', { anfitriaoNome: 'Bruno', link: 'http://x.com' }, [daily])).toMatchObject({ nome: 'Reunião de Bruno', link: '', programada: false });
  });
});
