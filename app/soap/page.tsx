import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import {
  ProductGrid,
  SubcategoryFilterPills,
  StorefrontFooter,
  StorefrontHeader,
} from "@/components/storefront";
import { ComingSoonPage } from "@/components/coming-soon";
import { shouldShowComingSoon } from "@/lib/storefront-mode";
import { getCategoryVisibility } from "@/lib/category-visibility";
import { SUBCATEGORIES_BY_CATEGORY } from "@/lib/subcategories";

export const dynamic = "force-dynamic";

export default async function SoapPage({
  searchParams,
}: {
  searchParams?: Promise<{ subcategory?: string }>;
}) {
  if (await shouldShowComingSoon()) return <ComingSoonPage />;

  const params = await searchParams;
  const [items, categoryVisibility] = await Promise.all([
    getDb()
      .select()
      .from(products)
      .where(eq(products.status, "published"))
      .orderBy(desc(products.createdAt)),
    getCategoryVisibility(),
  ]);
  const visibleSoapItems = categoryVisibility["bath-home"]
    ? items.filter((item) => item.category === "Bath & Home")
    : [];
  const soapItems = params?.subcategory
    ? visibleSoapItems.filter((item) => item.subcategory === params.subcategory)
    : visibleSoapItems;

  return (
    <main>
      <StorefrontHeader />
      <section className="section wrap">
        <div className="section-heading">
          <div>
            <p className="eyebrow dark">Rustic Kettle Soap Co.</p>
            <h1>Soap & Body</h1>
          </div>
          <p>Handmade soaps and self-care goods, made in small batches.</p>
        </div>
        <SubcategoryFilterPills
          items={visibleSoapItems}
          selected={params?.subcategory}
          basePath="/soap"
          categories={SUBCATEGORIES_BY_CATEGORY["Bath & Home"]}
          categorySlug="bath-home"
        />
        <ProductGrid
          items={soapItems}
          emptyMessage="Handmade soaps and home goods will appear here when published."
        />
      </section>
      <StorefrontFooter />
    </main>
  );
}
