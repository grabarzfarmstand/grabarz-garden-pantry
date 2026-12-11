import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { storeCategories } from "@/components/storefront";
import { requireOwnerApi } from "@/lib/owner";
import { isSameOriginRequest } from "@/lib/owner-session";

export const dynamic = "force-dynamic";

const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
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

  if (!env.BUCKET) {
    return Response.json({ error: "Photo storage is not available." }, { status: 500 });
  }

  const data = await request.formData();
  const slug = data.get("categorySlug");
  const photo = data.get("photo");
  if (typeof slug !== "string") {
    return Response.json({ error: "Choose a category and a JPG, PNG or WebP cover photo." }, { status: 400 });
  }
  const category = storeCategories.find((item) => item.slug === slug);
  if (!category) {
    return Response.json({ error: "Choose a valid product category." }, { status: 400 });
  }
  if (!(photo instanceof File) || photo.size === 0 || !PHOTO_TYPES[photo.type]) {
    return Response.json({ error: "Choose a JPG, PNG or WebP cover photo." }, { status: 400 });
  }
  if (photo.size > 12 * 1024 * 1024) {
    return Response.json({ error: "That cover photo is larger than 12 MB. Please choose a smaller copy." }, { status: 400 });
  }

  const settingId = `category_cover:${category.slug}`;
  let existing: typeof settings.$inferSelect | undefined;
  try {
    [existing] = await getDb()
      .select()
      .from(settings)
      .where(eq(settings.id, settingId))
      .limit(1);
  } catch (error) {
    console.error("Could not read the previous category cover.", error);
    return Response.json({ error: "We could not load this category cover setting." }, { status: 500 });
  }
  const imageKey = `category-covers/${category.slug}/${crypto.randomUUID()}.${PHOTO_TYPES[photo.type]}`;

  try {
    await env.BUCKET.put(imageKey, await photo.arrayBuffer(), {
      httpMetadata: { contentType: photo.type },
    });
  } catch (error) {
    console.error("Category cover upload failed.", error);
    return Response.json({ error: "We could not upload this cover photo." }, { status: 500 });
  }

  try {
    await getDb()
      .insert(settings)
      .values({ id: settingId, value: imageKey })
      .onConflictDoUpdate({
        target: settings.id,
        set: { value: imageKey },
      });
  } catch (error) {
    try {
      await env.BUCKET.delete(imageKey);
    } catch (cleanupError) {
      console.error("Could not remove a category cover after a failed save.", cleanupError);
    }
    console.error("Category cover setting update failed.", error);
    return Response.json({ error: "We could not save this category cover." }, { status: 500 });
  }

  let warning: string | undefined;
  if (existing?.value.startsWith(`category-covers/${category.slug}/`)) {
    try {
      await env.BUCKET.delete(existing.value);
    } catch (error) {
      console.error("Could not remove the previous category cover.", error);
      warning = "Cover saved, but the previous image could not be removed from storage.";
    }
  }

  return Response.json(
    { categorySlug: category.slug, imageKey, warning },
    { headers: { "Cache-Control": "no-store" } },
  );
}
