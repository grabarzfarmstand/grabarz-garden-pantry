import { CartButton } from "@/components/cart";
import { ProductCard } from "@/components/product-card";
import { getProductFulfillmentDisplay } from "@/lib/fulfillment";
import type { FarmstandAnnouncement } from "@/lib/farmstand-announcement-contract";
import type { CategoryVisibility } from "@/lib/category-visibility";
import { parseProductChoiceGroups } from "@/lib/product-choices";
import { slugifySubcategory, SUBCATEGORIES_BY_CATEGORY } from "@/lib/subcategories";

/* eslint-disable @next/next/no-html-link-for-pages */

export const storeCategories = [
  {
    slug: "pantry",
    name: "Pantry",
    description: "Small-batch jams, jellies and occasional baked goods.",
    image: "/assets/pantry-harvest-concept.png",
  },
  {
    slug: "garden",
    name: "Garden",
    description: "Seasonal greenhouse produce and farm-fresh eggs.",
    image: "/assets/pantry-harvest-concept.png",
  },
  {
    slug: "bath-home",
    name: "Bath & Home",
    description: "Rustic Kettle soaps and handmade farmhouse essentials.",
    image: "/assets/bath-home-concept.png",
  },
  {
    slug: "neighbor-made",
    name: "Neighbor-Made",
    description: "A rotating guest shelf for nearby makers.",
    image: "/assets/neighbor-made-concept.png",
  },
  {
    slug: "second-story-finds",
    name: "Second Story Finds",
    description: "Vintage, useful and one-of-a-kind resale finds.",
    image: "/assets/second-story-concept.png",
  },
] as const;

type StoreProduct = {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  description: string;
  priceCents: number;
  quantity: number;
  fulfillment: string;
  imageKey: string;
  choicesJson: string;
};

export function StorefrontHeader() {
  return (
    <>
      <div className="topbar">Seasonal · small-batch · first come, first served</div>
      <nav className="nav wrap">
        <a className="brand" href="/">
          <img
            src="/assets/8BDEB11B-B24B-4DF7-8EDA-F9BEE03B71BE.jpeg"
            alt="Grabarz Garden & Pantry logo"
          />
          <span>
            <strong>Grabarz Garden & Pantry</strong>
            <small>Grown · Gathered · Handmade</small>
          </span>
        </a>
        <div className="navlinks">
          <a href="/shop">Shop</a>
          <details className="nav-category-menu">
            <summary>Pantry <span aria-hidden="true">▾</span></summary>
            <div className="nav-submenu">
              <a href="/category/pantry/jams-jellies">Jams &amp; Jellies</a>
              <a href="/category/pantry/baked-goods">Baked Goods</a>
            </div>
          </details>
          <details className="nav-category-menu">
            <summary>Bath &amp; Home <span aria-hidden="true">▾</span></summary>
            <div className="nav-submenu">
              <a href="/category/bath-home/artisan-soaps">Artisan Soaps</a>
              <a href="/category/bath-home/shampoo-conditioner-bars">Shampoo &amp; Conditioner Bars</a>
              <a href="/category/bath-home/aroma-tiles">Aroma Tiles</a>
            </div>
          </details>
          <a className="how-link" href="/how-it-works">How it works</a>
          <a href="/about">About</a>
          <a href="/contact">Contact</a>
          <CartButton />
        </div>
      </nav>
    </>
  );
}

export function StorefrontFooter() {
  return (
    <footer>
      <div className="wrap">
        <strong>Grabarz Garden & Pantry</strong>
        <p>Seasonal Farm & Home Market · Grown · Gathered · Handmade</p>
        <small>Secure checkout is available for published items.</small>
        <nav className="footer-policy-links" aria-label="Store policies">
          <a href="/about">About us</a>
          <a href="/how-it-works">How it works</a>
          <a href="/contact">Contact</a>
          <a href="/shipping-returns">Shipping, local delivery & returns</a>
          <a href="/terms">Terms & conditions</a>
          <a href="/privacy">Privacy policy</a>
        </nav>
        <a className="footer-owner-link" href="/owner">Owner area</a>
      </div>
    </footer>
  );
}

export function CategoryCards({
  visibility,
  coverImages,
}: {
  visibility: CategoryVisibility;
  coverImages: Record<string, string>;
}) {
  return (
    <div className="category-grid">
      {storeCategories.filter((category) => visibility[category.slug] !== false).map((category) => (
        <article className="category" key={category.slug}>
          <a className="category-main-link" href={`/category/${category.slug}`}>
            <img
              src={coverImages[category.slug]
                ? `/api/images?key=${encodeURIComponent(coverImages[category.slug])}`
                : category.image}
              alt=""
            />
            <div className="category-info">
              <h3>{category.name}</h3>
              <p>{category.description}</p>
            </div>
          </a>
          <CategorySubcategoryLinks category={category} />
        </article>
      ))}
    </div>
  );
}

export function CategorySubcategoryLinks({
  category,
}: {
  category: (typeof storeCategories)[number];
}) {
  const subcategories = SUBCATEGORIES_BY_CATEGORY[category.name] ?? [];
  if (subcategories.length === 0) return null;

  return (
    <nav className="category-subcategory-links" aria-label={`${category.name} subcategories`}>
      {subcategories.map((subcategory) => (
        <a
          href={`/category/${category.slug}/${slugifySubcategory(subcategory)}`}
          key={subcategory}
        >
          {subcategory}
        </a>
      ))}
    </nav>
  );
}

export function CategoryCoverHeader({
  category,
  imageKey,
}: {
  category: (typeof storeCategories)[number];
  imageKey?: string;
}) {
  return (
    <header className="category-cover-header">
      <img
        src={imageKey
          ? `/api/images?key=${encodeURIComponent(imageKey)}`
          : category.image}
        alt=""
      />
      <div>
        <p className="eyebrow dark">Explore the market</p>
        <h1>{category.name}</h1>
        <p>{category.description}</p>
      </div>
    </header>
  );
}

export function CategoryLinks({
  visibility,
}: {
  visibility: CategoryVisibility;
}) {
  return (
    <nav className="category-links" aria-label="Shop by category">
      {storeCategories.filter((category) => visibility[category.slug] !== false).map((category) => (
        <a href={`/category/${category.slug}`} key={category.slug}>
          {category.name}
        </a>
      ))}
    </nav>
  );
}

export function SubcategoryFilterPills({
  items,
  selected,
  basePath,
  categories,
  categorySlug,
}: {
  items: Pick<StoreProduct, "category" | "subcategory">[];
  selected?: string;
  basePath: string;
  categories: string[];
  categorySlug?: string;
}) {
  const custom = items
    .filter((item) => item.subcategory && !categories.includes(item.subcategory))
    .map((item) => item.subcategory);
  const subcategories = [...new Set([...categories, ...custom])];
  const dedicatedSubcategories = categorySlug
    ? SUBCATEGORIES_BY_CATEGORY[
      storeCategories.find((category) => category.slug === categorySlug)?.name ?? ""
    ] ?? []
    : [];
  return (
    <nav className="subcategory-filters" aria-label="Filter by subcategory">
      <a className={!selected ? "active" : ""} href={basePath} aria-current={!selected ? "page" : undefined}>All</a>
      {subcategories.map((subcategory) => (
        <a
          className={selected === subcategory ? "active" : ""}
          href={categorySlug && dedicatedSubcategories.includes(subcategory)
            ? `/category/${categorySlug}/${slugifySubcategory(subcategory)}`
            : `${basePath}?subcategory=${encodeURIComponent(subcategory)}`}
          aria-current={selected === subcategory ? "page" : undefined}
          key={subcategory}
        >
          {subcategory}
        </a>
      ))}
    </nav>
  );
}

export function FarmstandAnnouncementBanner({
  announcement,
}: {
  announcement: FarmstandAnnouncement;
}) {
  if (!announcement.enabled) return null;

  return (
    <aside className="farmstand-announcement" aria-labelledby="farmstand-note-label">
      <p className="eyebrow dark" id="farmstand-note-label">Farmstand Note</p>
      <p>{announcement.message}</p>
    </aside>
  );
}

export function ProductGrid({
  items,
  emptyMessage,
}: {
  items: StoreProduct[];
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return (
      <div className="empty-market">
        <h2>Nothing available just yet.</h2>
        <p>{emptyMessage}</p>
        <a className="button sage" href="/shop">Browse the market</a>
      </div>
    );
  }

  return (
    <div className="product-grid">
      {items.map((item) => (
        <ProductCard
          item={{ ...item, fulfillment: getProductFulfillmentDisplay(item.fulfillment) }}
          choices={parseProductChoiceGroups(item.choicesJson) ?? []}
          key={item.id}
        />
      ))}
    </div>
  );
}
