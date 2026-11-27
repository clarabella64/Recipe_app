// plan = [{ recipe, servings }]: the recipes picked, with how many servings to make.
// Scales each recipe, merges the same ingredient across recipes, and groups by aisle.
export function buildShoppingList(plan) {
  const merged = new Map();
  for (const { recipe, servings } of plan) {
    const factor = servings / (recipe.servings || 1);
    for (const ing of recipe.ingredients) {
      const key = `${ing.item.trim().toLowerCase()}|${ing.unit.trim().toLowerCase()}`;
      const existing = merged.get(key);
      if (existing) existing.quantity += ing.quantity * factor;
      else merged.set(key, { ...ing, key, quantity: ing.quantity * factor });
    }
  }
  const byAisle = {};
  for (const ing of merged.values()) {
    ing.quantity = Math.round(ing.quantity * 10) / 10;
    (byAisle[ing.aisle || 'Other'] = byAisle[ing.aisle || 'Other'] || []).push(ing);
  }
  return byAisle; // e.g. { 'Fruit & veg': [...], Dairy: [...] }
}
