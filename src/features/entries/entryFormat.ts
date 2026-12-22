/** What to call a meal: its dish, or "Meal" when the user left the dish empty. */
export function dishLabel(dishName: string): string {
  return dishName || 'Meal';
}
