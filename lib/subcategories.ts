export const SUBCATEGORIES_BY_CATEGORY: Record<string, string[]> = {
  Pantry: ["Jams & Jellies", "Baked Goods"],
  "Bath & Home": ["Artisan Soaps", "Shampoo & Conditioner Bars", "Aroma Tiles"],
  Garden: [],
  "Neighbor-Made": [],
  "Second Story Finds": [],
};

export const CUSTOM_SUBCATEGORY_VALUE = "__custom__";

export function slugifySubcategory(subcategory: string) {
  return subcategory
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getSubcategoryFromSlug(category: string, slug: string) {
  return (SUBCATEGORIES_BY_CATEGORY[category] ?? []).find(
    (subcategory) => slugifySubcategory(subcategory) === slug,
  );
}
