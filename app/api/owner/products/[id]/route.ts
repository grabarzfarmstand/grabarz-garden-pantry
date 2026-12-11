import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { productFulfillmentChoices } from "@/lib/fulfillment";
import { requireOwnerApi } from "@/lib/owner";
import {
  getRemovedChoiceImageKeys,
  ProductChoiceFormError,
  readProductChoicesFromForm,
} from "@/lib/product-choice-upload";
import {
  getStockTrackedChoiceGroup,
  parseProductChoiceGroups,
} from "@/lib/product-choices";
import { CUSTOM_SUBCATEGORY_VALUE, SUBCATEGORIES_BY_CATEGORY } from "@/lib/subcategories";

export const dynamic = "force-dynamic";

const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function requireOwner() {
  try {
    await requireOwnerApi();
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return Response.json({ error: "Please sign in again." }, { status: 401 });
    if (message === "FORBIDDEN") return Response.json({ error: "Owner access only." }, { status: 403 });
    if (message === "AUTH_NOT_CONFIGURED") return Response.json({ error: "Owner authentication is not configured." }, { status: 503 });
    return Response.json({ error: "Unable to verify owner access." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authError = await requireOwner();
  if (authError) return authError;

  const { id } = await context.params;
  const db = getDb();

  if (request.headers.get("content-type")?.includes("application/json")) {
    let body: { status?: unknown };
    try {
      body = await request.json() as { status?: unknown };
    } catch {
      return Response.json({ error: "Choose a valid product status." }, { status: 400 });
    }
    if (body.status !== "published" && body.status !== "draft") {
      return Response.json({ error: "Choose a valid product status." }, { status: 400 });
    }
    const existing = await db.select({ id: products.id }).from(products).where(eq(products.id, id)).limit(1);
    if (!existing[0]) return Response.json({ error: "Product not found." }, { status: 404 });
    await db.update(products)
      .set({ status: body.status, updatedAt: Date.now() })
      .where(eq(products.id, id));
    return Response.json({ ok: true });
  }

  if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
    return Response.json({ error: "Use a product edit form to update details." }, { status: 415 });
  }

  const existing = (await db.select().from(products).where(eq(products.id, id)).limit(1))[0];
  if (!existing) return Response.json({ error: "Product not found." }, { status: 404 });

  const data = await request.formData();
  const name = String(data.get("name") ?? "").trim();
  const description = String(data.get("description") ?? "").trim();
  const category = String(data.get("category") ?? "").trim();
  const fulfillment = String(data.get("fulfillment") ?? "").trim();
  const selectedSubcategory = String(data.get("subcategory") ?? "").trim();
  const customSubcategory = String(data.get("customSubcategory") ?? "").trim();
  const subcategory = selectedSubcategory === CUSTOM_SUBCATEGORY_VALUE
    ? customSubcategory
    : selectedSubcategory;
  const rawPrice = data.get("price");
  const rawQuantity = data.get("quantity");
  const price = typeof rawPrice === "string" && rawPrice.trim() !== "" ? Number(rawPrice) : Number.NaN;
  const requestedQuantity = typeof rawQuantity === "string" && rawQuantity.trim() !== "" ? Number(rawQuantity) : Number.NaN;
  const priceCents = Math.round(price * 100);
  const validFulfillment =
    productFulfillmentChoices.some((choice) => choice === fulfillment) ||
    fulfillment === existing.fulfillment;
  if (
    !name ||
    !description ||
    !Object.prototype.hasOwnProperty.call(SUBCATEGORIES_BY_CATEGORY, category) ||
    !validFulfillment ||
    subcategory.length > 80 ||
    (selectedSubcategory === CUSTOM_SUBCATEGORY_VALUE && !customSubcategory) ||
    (selectedSubcategory !== CUSTOM_SUBCATEGORY_VALUE &&
      selectedSubcategory !== "" &&
      !(SUBCATEGORIES_BY_CATEGORY[category] ?? []).includes(selectedSubcategory)) ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isSafeInteger(priceCents) ||
    !Number.isSafeInteger(requestedQuantity) ||
    requestedQuantity < 0
  ) {
    return Response.json({ error: "Enter valid product details, category, subcategory, price, and quantity." }, { status: 400 });
  }

  const photo = data.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto && (!PHOTO_TYPES[photo.type] || photo.size > 12 * 1024 * 1024)) {
    return Response.json({ error: "Choose a JPG, PNG or WebP photo smaller than 12 MB." }, { status: 400 });
  }
  const existingChoices = parseProductChoiceGroups(existing.choicesJson);
  if (!existingChoices) {
    return Response.json({ error: "Stored customer choices are invalid; please contact support." }, { status: 500 });
  }

  const uploadedKeys: string[] = [];
  let imageKey = existing.imageKey;
  let updateSaved = false;
  try {
    if (hasPhoto) {
      if (!env.BUCKET) return Response.json({ error: "Photo storage is not available." }, { status: 500 });
      imageKey = `products/${id}-${crypto.randomUUID()}.${PHOTO_TYPES[photo.type]}`;
      await env.BUCKET.put(imageKey, await photo.arrayBuffer(), {
        httpMetadata: { contentType: photo.type },
      });
      uploadedKeys.push(imageKey);
    }
    const updatedChoices = await readProductChoicesFromForm(
      data,
      id,
      existingChoices,
      async (key, file) => {
        if (!env.BUCKET) throw new Error("Photo storage is not available.");
        await env.BUCKET.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type },
        });
        uploadedKeys.push(key);
      },
    );
    const stockGroup = getStockTrackedChoiceGroup(updatedChoices.groups);
    const quantity = stockGroup
      ? stockGroup.options.reduce((total, option) => total + (option.stockQuantity ?? 0), 0)
      : requestedQuantity;
    await db.update(products)
      .set({
        name,
        category,
        subcategory,
        description,
        fulfillment,
        priceCents,
        quantity,
        imageKey,
        choicesJson: updatedChoices.json,
        updatedAt: Date.now(),
      })
      .where(eq(products.id, id));
    updateSaved = true;

    const removedChoiceImages = getRemovedChoiceImageKeys(existingChoices, updatedChoices.groups);
    const removedImages = [...removedChoiceImages, ...(hasPhoto ? [existing.imageKey] : [])];
    let warning: string | undefined;
    for (const removedKey of removedImages) {
      try {
        await env.BUCKET?.delete(removedKey);
      } catch (error) {
        console.error("Could not remove a previous product image.", error);
        warning = "Product updated, but one or more previous images could not be removed from storage.";
      }
    }
    const product = (await db.select().from(products).where(eq(products.id, id)).limit(1))[0];
    return Response.json({ product, warning });
  } catch (error) {
    if (!updateSaved) {
      for (const key of uploadedKeys) {
        try {
          await env.BUCKET?.delete(key);
        } catch (cleanupError) {
          console.error("Could not remove a replacement image after a failed product update.", cleanupError);
        }
      }
    }
    if (error instanceof ProductChoiceFormError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Could not update product.", error);
    return Response.json({ error: "We could not update that product. Please try again." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authError = await requireOwner();
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const db = getDb();
    const item = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (item[0] && env.BUCKET) {
      const groups = parseProductChoiceGroups(item[0].choicesJson) ?? [];
      const imageKeys = groups.flatMap((group) =>
        group.options.flatMap((option) => option.imageKey ? [option.imageKey] : []),
      );
      await env.BUCKET.delete([item[0].imageKey, ...imageKeys]);
    }
    await db.delete(products).where(eq(products.id, id));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not delete the product.", error);
    return Response.json({ error: "Unable to delete product." }, { status: 500 });
  }
}
