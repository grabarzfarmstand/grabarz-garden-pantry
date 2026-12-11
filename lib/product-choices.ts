export type ProductChoiceOption = {
  name: string;
  imageKey?: string;
  priceCents?: number;
  stockQuantity?: number;
};

export type ProductChoiceGroup = {
  name: string;
  options: ProductChoiceOption[];
};

export function parseProductChoiceGroups(json: string): ProductChoiceGroup[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length > 8) return null;

  const groups: ProductChoiceGroup[] = [];
  const groupNames = new Set<string>();
  let pricedGroupFound = false;
  let stockGroupFound = false;
  for (const rawGroup of parsed) {
    if (
      !rawGroup ||
      typeof rawGroup !== "object" ||
      !("name" in rawGroup) ||
      typeof rawGroup.name !== "string" ||
      !("options" in rawGroup) ||
      !Array.isArray(rawGroup.options) ||
      rawGroup.options.length > 20
    ) {
      return null;
    }

    const name = rawGroup.name.trim();
    const normalizedGroupName = name.toLocaleLowerCase();
    if (name && groupNames.has(normalizedGroupName)) return null;
    const options: ProductChoiceOption[] = [];
    const optionNames = new Set<string>();
    for (const rawOption of rawGroup.options) {
      if (
        !rawOption ||
        typeof rawOption !== "object" ||
        !("name" in rawOption) ||
        typeof rawOption.name !== "string"
      ) {
        return null;
      }
      const optionName = rawOption.name.trim();
      if (!optionName) continue;
      if (optionName.length > 100) return null;
      const normalizedOptionName = optionName.toLocaleLowerCase();
      if (optionNames.has(normalizedOptionName)) return null;
      optionNames.add(normalizedOptionName);

      let imageKey: string | undefined;
      if ("imageKey" in rawOption && rawOption.imageKey !== undefined) {
        if (typeof rawOption.imageKey !== "string" || rawOption.imageKey.length > 300) {
          return null;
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
          return null;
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
          return null;
        }
        stockQuantity = rawOption.stockQuantity;
      }
      options.push({
        name: optionName,
        ...(imageKey ? { imageKey } : {}),
        ...(priceCents === undefined ? {} : { priceCents }),
        ...(stockQuantity === undefined ? {} : { stockQuantity }),
      });
    }

    if (options.length === 0) continue;
    if (!name || name.length > 80) return null;
    if (options.some((option) => option.priceCents !== undefined)) {
      if (pricedGroupFound) return null;
      pricedGroupFound = true;
    }
    if (options.some((option) => option.stockQuantity !== undefined)) {
      if (
        stockGroupFound ||
        options.some((option) => option.stockQuantity === undefined)
      ) {
        return null;
      }
      if (!Number.isSafeInteger(options.reduce((total, option) => total + (option.stockQuantity ?? 0), 0))) {
        return null;
      }
      stockGroupFound = true;
    }
    groupNames.add(normalizedGroupName);
    groups.push({ name, options });
  }
  return groups;
}

export function getStockTrackedChoiceGroup(groups: ProductChoiceGroup[]) {
  return groups.find((group) =>
    group.options.some((option) => option.stockQuantity !== undefined),
  );
}
