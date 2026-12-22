import { dishLabel } from './entryFormat';

it('calls a meal without a dish name a meal', () => {
  expect(dishLabel('Tonkotsu ramen')).toBe('Tonkotsu ramen');
  expect(dishLabel('')).toBe('Meal');
});
