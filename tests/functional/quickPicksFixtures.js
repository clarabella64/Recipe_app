// Fuelin saved meals and recent foods for the quick-picks tests, shaped like the real ones from 10 Dec 2026.
export const SAVED_MEALS = {
  savedMeals: [
    {
      id: 'm1', name: 'Breakfast', protein: 27, fat: 3, carb: 42, calories: 303,
      foods: [
        { name: 'Granola', protein: 3, fat: 3, carb: 15, calories: 99, quantity: 1, measurement: 'serving', alsoMeasured: ['30 g'] },
        { name: 'Fage 0% Greek Yogurt', protein: 24, fat: 0, carb: 27, calories: 204, quantity: 1, measurement: 'serving', alsoMeasured: ['230 g'] },
      ],
    },
  ],
};

export const RECENT_FOODS = {
  foods: [
    { name: 'Protein shake snack', protein: 36, fat: 3, carb: 6, calories: 195, measurement: 'serving', quantity: 1, bundledItems: ['creatine', 'phd diet whey vanilla'] },
    { name: 'M&S EVERYDAY bagel', protein: 9, fat: 1, carb: 48, calories: 237, measurement: 'serving', quantity: 1, amount: '1 bagel', brand: 'M&S' },
  ],
};
