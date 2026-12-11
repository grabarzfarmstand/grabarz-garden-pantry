import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import {
  CategoryLinks,
  CategoryCoverHeader,
  CategorySubcategoryLinks,
  ProductGrid,
  StorefrontFooter,
  StorefrontHeader,
  storeCategories,
} from "@/components/storefront";
import { ComingSoonPage } from "@/components/coming-soon";
import { shouldShowComingSoon } from "@/lib/storefront-mode";
import { getCategoryVisibility, isCategoryVisible } from "@/lib/category-visibility";
import { getCategoryCovers } from "@/lib/category-covers";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (await shouldShowComingSoon()) return <ComingSoonPage />;

  const { slug } = await params;
  const category = storeCategories.find((item) => item.slug === slug);
  if (!category) notFound();

  const [categoryVisibility, categoryCovers] = await Promise.all([
    getCategoryVisibility(),
    getCategoryCovers(),
  ]);
  const visible = isCategoryVisible(category.name, categoryVisibility);
  const items = visible
    ? (await getDb()
      .select()
      .from(products)
      .where(eq(products.status, "published"))
      .orderBy(desc(products.createdAt)))
      .filter((item) => item.category === category.name)
    : [];

  return (
    <main>
      <StorefrontHeader />
      <section className="section wrap">
        <div className={visible ? "section-heading category-page-heading" : "section-heading"}>
          {visible ? (
            <>
              <CategoryCoverHeader
                category={category}
                imageKey={categoryCovers[category.slug]}
              />
            </>
          ) : (
            <div className="empty-market">
              <p className="eyebrow dark">A little seasonal pause</p>
              <h1>{category.name} is resting for the season.</h1>
              <p>This category is taking a cozy break. Please come back and see what’s growing next.</p>
              <a className="button sage" href="/shop">Browse the market</a>
            </div>
          )}
        </div>
        {visible && (
          <>
            <CategoryLinks visibility={categoryVisibility} />
            <CategorySubcategoryLinks category={category} />
            <ProductGrid
              items={items}
              emptyMessage={`Published ${category.name.toLowerCase()} items will appear here.`}
            />
          </>
        )}
      </section>
      <StorefrontFooter />
    </main>
  );
}
