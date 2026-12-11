import {
  type ProductChoiceGroup,
  parseProductChoiceGroups,
} from "@/lib/product-choices";

const CHOICE_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export class ProductChoiceFormError extends Error {}

function invalid(message: string): never {
  throw new ProductChoiceFormError(message);
}

export async function readProductChoicesFromForm(
  data: FormData,
  productId: string,
  existingGroups: ProductChoiceGroup[],
  upload: (key: string, file: File) => Promise<void>,
) {
  const rawJson = data.get("choicesJson");
  if (typeof rawJson !== "string") {
    invalid("Please review the customer choice options and try again.");
  }
  let rawGroups: unknown;
  try {
    rawGroups = JSON.parse(rawJson);
  } catch {
    invalid("Customer choice options are invalid.");
  }
  if (!Array.isArray(rawGroups) || rawGroups.length > 8) {
    invalid("Add no more than 8 customer choice groups.");
  }

  const existingKeys = new Set(
    existingGroups.flatMap((group) => group.options.flatMap((option) => option.imageKey ? [option.imageKey] : [])),
  );
  const groups: ProductChoiceGroup[] = [];

  for (const [groupIndex, rawGroup] of rawGroups.entries()) {
    if (
      !rawGroup ||
      typeof rawGroup !== "object" ||
      !("name" in rawGroup) ||
      typeof rawGroup.name !== "string" ||
      !("options" in rawGroup) ||
      !Array.isArray(rawGroup.options) ||
      rawGroup.options.length > 20
    ) {
      invalid("Customer choice groups are invalid.");
    }

    const name = rawGroup.name.trim();
    const options: ProductChoiceGroup["options"] = [];
    for (const [optionIndex, rawOption] of rawGroup.options.entries()) {
      if (
        !rawOption ||
        typeof rawOption !== "object" ||
        !("name" in rawOption) ||
        typeof rawOption.name !== "string"
      ) {
        invalid("Customer choice options are invalid.");
      }

      const optionName = rawOption.name.trim();
      const photo = data.get(`choicePhoto_${groupIndex}_${optionIndex}`);
      if (!optionName) {
        if (photo instanceof File && photo.size > 0) invalid("Name each choice that has a thumbnail.");
        if ("stockQuantity" in rawOption && rawOption.stockQuantity !== undefined) {
          invalid("Name each choice that has a stock quantity.");
        }
        continue;
      }
      if (optionName.length > 100) invalid("Choice names must be 100 characters or fewer.");

      let imageKey: string | undefined;
      if ("imageKey" in rawOption && rawOption.imageKey !== undefined) {
        if (
          typeof rawOption.imageKey !== "string" ||
          rawOption.imageKey.length > 300 ||
          (rawOption.imageKey !== "" && !existingKeys.has(rawOption.imageKey))
        ) {
          invalid("A customer choice thumbnail is invalid.");
        }
        imageKey = rawOption.imageKey || undefined;
      }

      let priceCents: number | undefined;
      if ("priceCents" in rawOption && rawOption.priceCents !== undefined) {
        if (
          typeof rawOption.priceCents !== "number" ||
          !Number.isSafeInteger(rawOption.priceCents) ||
          rawOption.priceCents < 1 ||
          rawOption.priceCents > 99_999_999
        ) {
          invalid("Choice prices must be between $0.01 and $999,999.99.");
        }
        priceCents = rawOption.priceCents;
      }

      let stockQuantity: number | undefined;
      if ("stockQuantity" in rawOption && rawOption.stockQuantity !== undefined) {
        if (
          typeof rawOption.stockQuantity !== "number" ||
          !Number.isSafeInteger(rawOption.stockQuantity) ||
          rawOption.stockQuantity < 0
        ) {
          invalid("Choice stock quantities must be whole numbers of 0 or more.");
        }
        stockQuantity = rawOption.stockQuantity;
      }

      if (photo instanceof File && photo.size > 0) {
        if (!CHOICE_IMAGE_TYPES[photo.type]) {
          invalid("Choice thumbnails must be JPG, PNG or WebP images.");
        }
        if (photo.size > 2 * 1024 * 1024) {
          invalid("Choice thumbnails must be 2 MB or smaller.");
        }
        const key = `products/${productId}/choices/${crypto.randomUUID()}.${CHOICE_IMAGE_TYPES[photo.type]}`;
        await upload(key, photo);
        imageKey = key;
      }
      options.push({
        name: optionName,
        ...(imageKey ? { imageKey } : {}),
        ...(priceCents === undefined ? {} : { priceCents }),
        ...(stockQuantity === undefined ? {} : { stockQuantity }),
      });
    }

    if (options.length === 0) continue;
    if (!name || name.length > 80) {
      invalid("Each customer choice group needs a name of 80 characters or fewer.");
    }
    groups.push({ name, options });
  }

  if (groups.filter((group) => group.options.some((option) => option.priceCents !== undefined)).length > 1) {
    invalid("Only one choice group per product can set prices. Leave prices blank in the other groups.");
  }
  const stockGroups = groups.filter((group) =>
    group.options.some((option) => option.stockQuantity !== undefined),
  );
  if (
    stockGroups.length > 1 ||
    stockGroups.some((group) => group.options.some((option) => option.stockQuantity === undefined))
  ) {
    invalid("Set Stock Qty for every choice in one group only. Leave other groups blank.");
  }
  if (
    stockGroups.some((group) =>
      !Number.isSafeInteger(group.options.reduce((total, option) => total + (option.stockQuantity ?? 0), 0)),
    )
  ) {
    invalid("The total choice stock must be a whole number within the supported range.");
  }

  const normalizedJson = JSON.stringify(groups);
  if (!parseProductChoiceGroups(normalizedJson)) {
    invalid("Customer choice options are invalid.");
  }
  return { groups, json: normalizedJson };
}

export function getRemovedChoiceImageKeys(
  existingGroups: ProductChoiceGroup[],
  updatedGroups: ProductChoiceGroup[],
) {
  const kept = new Set(
    updatedGroups.flatMap((group) => group.options.flatMap((option) => option.imageKey ? [option.imageKey] : [])),
  );
  return existingGroups.flatMap((group) =>
    group.options.flatMap((option) =>
      option.imageKey && !kept.has(option.imageKey) ? [option.imageKey] : [],
    ),
  );
}
