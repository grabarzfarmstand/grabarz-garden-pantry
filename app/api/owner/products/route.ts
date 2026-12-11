import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { productFulfillmentChoices } from "@/lib/fulfillment";
import { requireOwnerApi } from "@/lib/owner";
import { CUSTOM_SUBCATEGORY_VALUE, SUBCATEGORIES_BY_CATEGORY } from "@/lib/subcategories";
import {
  ProductChoiceFormError,
  readProductChoicesFromForm,
} from "@/lib/product-choice-upload";
import { getStockTrackedChoiceGroup } from "@/lib/product-choices";

export const dynamic = "force-dynamic";

const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function subcategoryFromForm(data: FormData, category: string) {
  const selected = String(data.get("subcategory") ?? "").trim();
  if (selected === CUSTOM_SUBCATEGORY_VALUE) {
    const custom = String(data.get("customSubcategory") ?? "").trim();
    if (!custom || custom.length > 80) return null;
    return custom;
  }
  if (selected && !(SUBCATEGORIES_BY_CATEGORY[category] ?? []).includes(selected)) return null;
  return selected;
}

export async function POST(request: Request) {
  try {
    await requireOwnerApi();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return Response.json({ error: "Please sign in again." }, { status: 401 });
    if (message === "FORBIDDEN") return Response.json({ error: "Owner access only." }, { status: 403 });
    if (message === "AUTH_NOT_CONFIGURED") return Response.json({ error: "Owner authentication is not configured." }, { status: 503 });
    return Response.json({ error: "Unable to verify owner access." }, { status: 500 });
  }

  if (!env.BUCKET) return Response.json({ error: "Photo storage is not available." }, { status: 500 });
  const data = await request.formData();
  const photo = data.get("photo");
  if (!(photo instanceof File) || !PHOTO_TYPES[photo.type]) {
    return Response.json({ error: "Please choose a JPG, PNG or WebP product photo." }, { status: 400 });
  }
  if (photo.size > 12 * 1024 * 1024) {
    return Response.json({ error: "That photo is larger than 12 MB. Please choose a smaller copy." }, { status: 400 });
  }

  const name = String(data.get("name") ?? "").trim();
  const description = String(data.get("description") ?? "").trim();
  const category = String(data.get("category") ?? "").trim();
  const fulfillment = String(data.get("fulfillment") ?? "").trim();
  const subcategory = subcategoryFromForm(data, category);
  const rawPrice = data.get("price");
  const rawQuantity = data.get("quantity");
  const price = typeof rawPrice === "string" && rawPrice.trim() !== "" ? Number(rawPrice) : Number.NaN;
  const priceCents = Math.round(price * 100);
  const requestedQuantity = typeof rawQuantity === "string" && rawQuantity.trim() !== "" ? Number(rawQuantity) : Number.NaN;
  if (
    !name ||
    !description ||
    !Object.prototype.hasOwnProperty.call(SUBCATEGORIES_BY_CATEGORY, category) ||
    subcategory === null ||
    !productFulfillmentChoices.includes(fulfillment) ||
    !Number.isSafeInteger(priceCents) ||
    priceCents < 0 ||
    !Number.isSafeInteger(requestedQuantity) ||
    requestedQuantity < 0
  ) {
    return Response.json({ error: "Please complete every field with a valid value." }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const imageKey = `products/${id}.${PHOTO_TYPES[photo.type]}`;
  const uploadedKeys: string[] = [];
  try {
    await env.BUCKET.put(imageKey, await photo.arrayBuffer(), {
      httpMetadata: { contentType: photo.type },
    });
    uploadedKeys.push(imageKey);
    const choices = await readProductChoicesFromForm(data, id, [], async (key, file) => {
      await env.BUCKET!.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type },
      });
      uploadedKeys.push(key);
    });
    const stockGroup = getStockTrackedChoiceGroup(choices.groups);
    const quantity = stockGroup
      ? stockGroup.options.reduce((total, option) => total + (option.stockQuantity ?? 0), 0)
      : requestedQuantity;

    const now = Date.now();
    const product = {
      id,
      name,
      category,
      subcategory,
      priceCents,
      quantity,
      description,
      fulfillment,
      imageKey,
      choicesJson: choices.json,
      status: data.get("published") === "yes" ? "published" : "draft",
      createdAt: now,
      updatedAt: now,
    };
    await getDb().insert(products).values(product);
    return Response.json({ product });
  } catch (error) {
    for (const key of uploadedKeys) {
      try {
        await env.BUCKET.delete(key);
      } catch (cleanupError) {
        console.error("Could not remove a product image after a failed product save.", cleanupError);
      }
    }
    if (error instanceof ProductChoiceFormError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Could not save product.", error);
    return Response.json({ error: "We could not save that product. Please try again." }, { status: 500 });
  }
}
