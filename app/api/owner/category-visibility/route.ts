import { getDb } from "@/db";
import { categoryVisibility } from "@/db/schema";
import { storeCategories } from "@/components/storefront";
import { requireOwnerApi } from "@/lib/owner";
import { isSameOriginRequest } from "@/lib/owner-session";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    await requireOwnerApi();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") {
      return Response.json({ error: "Please sign in again." }, { status: 401 });
    }
    if (message === "FORBIDDEN") {
      return Response.json({ error: "Owner access only." }, { status: 403 });
    }
    if (message === "AUTH_NOT_CONFIGURED") {
      return Response.json({ error: "Owner authentication is not configured." }, { status: 503 });
    }
    return Response.json({ error: "Unable to verify owner access." }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Choose a valid category visibility setting." }, { status: 400 });
  }
  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !("categorySlug" in body) ||
    typeof body.categorySlug !== "string" ||
    !("visible" in body) ||
    typeof body.visible !== "boolean"
  ) {
    return Response.json({ error: "Choose a valid category visibility setting." }, { status: 400 });
  }

  const category = storeCategories.find((item) => item.slug === body.categorySlug);
  if (!category) {
    return Response.json({ error: "Choose a valid product category." }, { status: 400 });
  }

  try {
    await getDb()
      .insert(categoryVisibility)
      .values({ categorySlug: category.slug, visible: body.visible ? 1 : 0 })
      .onConflictDoUpdate({
        target: categoryVisibility.categorySlug,
        set: { visible: body.visible ? 1 : 0 },
      });
    return Response.json(
      { categorySlug: category.slug, visible: body.visible },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Category visibility update failed.", error);
    return Response.json({ error: "We could not save this category setting." }, { status: 500 });
  }
}
