import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import {
  ProductGrid,
  StorefrontFooter,
  StorefrontHeader,
  storeCategories,
} from "@/components/storefront";
import { ComingSoonPage } from "@/components/coming-soon";
import { shouldShowComingSoon } from "@/lib/storefront-mode";
import { getCategoryVisibility, isCategoryVisible } from "@/lib/category-visibility";
import {
  getSubcategoryFromSlug,
  slugifySubcategory,
  SUBCATEGORIES_BY_CATEGORY,
} from "@/lib/subcategories";

export const dynamic = "force-dynamic";

export default async function SubcategoryPage({
  params,
}: {
  params: Promise<{ slug: string; subcategory: string }>;
}) {
  if (await shouldShowComingSoon()) return <ComingSoonPage />;

  const { slug, subcategory: subcategorySlug } = await params;
  const category = storeCategories.find((item) => item.slug === slug);
  if (!category) notFound();

  const subcategory = getSubcategoryFromSlug(category.name, subcategorySlug);
  if (!subcategory) notFound();

  const categoryVisibility = await getCategoryVisibility();
  const visible = isCategoryVisible(category.name, categoryVisibility);
  const items = visible
    ? (await getDb()
      .select()
      .from(products)
      .where(eq(products.status, "published"))
      .orderBy(desc(products.createdAt)))
      .filter((item) => item.category === category.name && item.subcategory === subcategory)
    : [];
  const siblings = SUBCATEGORIES_BY_CATEGORY[category.name] ?? [];

  return (
    <main>
      <StorefrontHeader />
      <section className="section wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/shop">Shop</a>
          <span aria-hidden="true">/</span>
          <a href={`/category/${category.slug}`}>{category.name}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{subcategory}</span>
        </nav>
        <div className="section-heading">
          <div>
            <p className="eyebrow dark">{category.name}</p>
            <h1>{subcategory}</h1>
          </div>
          <p>Browse the {subcategory.toLowerCase()} currently available from Grabarz Garden &amp; Pantry.</p>
        </div>
        <nav className="subcategory-sibling-tabs" aria-label={`${category.name} subcategories`}>
          <a href={`/category/${category.slug}`}>All {category.name}</a>
          {siblings.map((sibling) => (
            <a
              href={`/category/${category.slug}/${slugifySubcategory(sibling)}`}
              className={sibling === subcategory ? "active" : ""}
              aria-current={sibling === subcategory ? "page" : undefined}
              key={sibling}
            >
              {sibling}
            </a>
          ))}
        </nav>
        {visible ? (
          <ProductGrid
            items={items}
            emptyMessage={`Published ${subcategory.toLowerCase()} will appear here.`}
          />
        ) : (
          <div className="empty-market">
            <h2>{category.name} is resting for the season.</h2>
            <p>This category is taking a cozy break. Please come back and see what’s growing next.</p>
            <a className="button sage" href="/shop">Browse the market</a>
          </div>
        )}
      </section>
      <StorefrontFooter />
    </main>
  );
}
