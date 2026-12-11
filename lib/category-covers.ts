import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { storeCategories } from "@/components/storefront";

export type CategoryCovers = Record<string, string>;

export async function getCategoryCovers(): Promise<CategoryCovers> {
  const rows = await getDb().select().from(settings);
  const covers: CategoryCovers = Object.fromEntries(
    storeCategories.map(({ slug }) => [slug, ""]),
  );

  for (const row of rows) {
    if (!row.id.startsWith("category_cover:")) continue;
    const slug = row.id.slice("category_cover:".length);
    if (slug in covers && row.value.startsWith(`category-covers/${slug}/`)) {
      covers[slug] = row.value;
    }
  }
  return covers;
}
