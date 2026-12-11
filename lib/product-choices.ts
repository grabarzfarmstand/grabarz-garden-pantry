export type ProductChoiceOption = {
  name: string;
  imageKey?: string;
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
      options.push({ name: optionName, ...(imageKey ? { imageKey } : {}) });
    }

    if (options.length === 0) continue;
    if (!name || name.length > 80) return null;
    groupNames.add(normalizedGroupName);
    groups.push({ name, options });
  }
  return groups;
}
