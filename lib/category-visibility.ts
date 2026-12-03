import { getDb } from "@/db";
import { categoryVisibility } from "@/db/schema";
import { storeCategories } from "@/components/storefront";

export type CategoryVisibility = Record<string, boolean>;

export async function getCategoryVisibility(): Promise<CategoryVisibility> {
  const rows = await getDb().select().from(categoryVisibility);
  const visibility: CategoryVisibility = Object.fromEntries(
    storeCategories.map(({ slug }) => [slug, true]),
  );

  for (const row of rows) {
    if (row.categorySlug in visibility) {
      visibility[row.categorySlug] = row.visible === 1;
    }
  }

  return visibility;
}

export function isCategoryVisible(
  categoryName: string,
  visibility: CategoryVisibility,
) {
  const category = storeCategories.find((item) => item.name === categoryName);
  return category ? visibility[category.slug] !== false : false;
}
