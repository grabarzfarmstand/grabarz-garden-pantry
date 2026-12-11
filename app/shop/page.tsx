import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import {
  FarmstandAnnouncementBanner,
  ProductGrid,
  SubcategoryFilterPills,
  StorefrontFooter,
  StorefrontHeader,
} from "@/components/storefront";
import { ComingSoonPage } from "@/components/coming-soon";
import { getFarmstandAnnouncement } from "@/lib/farmstand-announcement";
import { getCategoryVisibility, isCategoryVisible } from "@/lib/category-visibility";
import { shouldShowComingSoon } from "@/lib/storefront-mode";
import { SUBCATEGORIES_BY_CATEGORY } from "@/lib/subcategories";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams?: Promise<{ subcategory?: string }>;
}) {
  if (await shouldShowComingSoon()) return <ComingSoonPage />;

  const params = await searchParams;
  const [publishedItems, farmstandAnnouncement, categoryVisibility] = await Promise.all([
    getDb()
      .select()
      .from(products)
      .where(eq(products.status, "published"))
      .orderBy(desc(products.createdAt)),
    getFarmstandAnnouncement(),
    getCategoryVisibility(),
  ]);
  const visibleItems = publishedItems.filter((item) =>
    isCategoryVisible(item.category, categoryVisibility),
  );
  const items = params?.subcategory
    ? visibleItems.filter((item) => item.subcategory === params.subcategory)
    : visibleItems;

  return (
    <main>
      <StorefrontHeader />
      <section className="section wrap">
        <div className="section-heading">
          <div>
            <p className="eyebrow dark">This week’s market</p>
            <h1>Shop the market</h1>
          </div>
          <p>Browse currently published pantry, garden, home and neighbor-made goods.</p>
        </div>
        <SubcategoryFilterPills
          items={visibleItems}
          selected={params?.subcategory}
          basePath="/shop"
          categories={Object.values(SUBCATEGORIES_BY_CATEGORY).flat()}
        />
        <FarmstandAnnouncementBanner announcement={farmstandAnnouncement} />
        <ProductGrid
          items={items}
          emptyMessage="New products will appear here as they are published."
        />
      </section>
      <StorefrontFooter />
    </main>
  );
}
