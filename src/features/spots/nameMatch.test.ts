import { matchName, nameKey } from './nameMatch';

const match = (name: string, typed: string) => matchName(nameKey(name), nameKey(typed));

describe('matchName', () => {
  it.each([
    ['Sushi Zanmai', 'zan'],
    ['Nando’s', 'NANDOS'],
    ['Café Kopi', 'cafe'],
    ['B&B Kitchen', 'b & b'],
    ['南记 Nam Kee', '南记'],
    ['OldTown White Coffee', 'old town'],
    ['llao llao', 'llaollao'],
  ])('finds %s by how it or a word starts: %s', (name, typed) => {
    expect(match(name, typed)).toBe(0);
  });

  it.each([
    ['Nasushi', 'sushi'],
    ['Restoran OldTown', 'old town'],
  ])('finds %s inside the name, with or without spaces: %s', (name, typed) => {
    expect(match(name, typed)).toBe(1);
  });

  it.each([
    ['Sing Li Restaurant', 'Restoran Sing Li'],
    ['Zanmai Sushi', 'sushi zanmai'],
    ['Original Kayu', 'Original Kayu Nasi Kandar SS2'],
  ])('finds %s by its words, in any order: %s', (name, typed) => {
    expect(match(name, typed)).toBe(2);
  });

  it.each([
    ['Starbucks', 'starbuks'],
    ['Starbucks', 'satrbucks'],
    ['Sushi Zanmai', 'sushi zanami'],
    ['McDonald’s', 'macdonald'],
    ['Sushi Zanmai', 'sushi zanmai mid valley'],
    ['OldTown White Coffee', 'old twon'],
  ])('forgives mistakes and extra words: %s for %s', (name, typed) => {
    expect(match(name, typed)).not.toBeNull();
  });

  it.each([
    ['Starbucks', 'secret recipe'],
    ['Restoran Ameen', 'Restoran Sing Li'],
    ['KFC', 'kfd'],
    ['Wealth Mastery Academy', 'mystery bar'],
    ['Sek Tong', 'old twon'],
    ['Nando’s', 'x'],
    ['', 'nandos'],
  ])('does not take %s for %s', (name, typed) => {
    expect(match(name, typed)).toBeNull();
  });

  it('takes any name for nothing typed', () => {
    expect(match('Starbucks', ' ')).toBe(0);
  });
});
