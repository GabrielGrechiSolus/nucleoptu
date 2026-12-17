import { pascoa, temaDaData } from './datas';

test('calcula a Páscoa', () => {
  expect(pascoa(2026)).toEqual(new Date(2026, 3, 5));
  expect(pascoa(2027)).toEqual(new Date(2027, 2, 28));
});

test('escolhe o tema pela data', () => {
  const casos: [Date, string | null][] = [
    [new Date(2026, 11, 17), 'natal'],
    [new Date(2026, 11, 31), 'anonovo'],
    [new Date(2027, 0, 2), 'anonovo'],
    [new Date(2027, 0, 3), null],
    [new Date(2027, 1, 9), 'carnaval'],
    [new Date(2027, 2, 28), 'pascoa'],
    [new Date(2027, 5, 24), 'junina'],
    [new Date(2027, 8, 7), 'independencia'],
    [new Date(2027, 9, 10), 'outubrorosa'],
    [new Date(2027, 10, 10), 'novembroazul'],
    [new Date(2027, 4, 10), null],
  ];
  casos.forEach(([data, tema]) => expect(temaDaData(data)).toBe(tema));
});
