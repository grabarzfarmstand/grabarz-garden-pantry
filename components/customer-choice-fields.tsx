"use client";

import { useState } from "react";
import {
  parseProductChoiceGroups,
  type ProductChoiceGroup,
  type ProductChoiceOption,
} from "@/lib/product-choices";

type ChoiceOptionField = ProductChoiceOption & {
  fieldId: string;
  priceInput: string;
  stockInput: string;
};
type ChoiceGroupField = Omit<ProductChoiceGroup, "options"> & {
  fieldId: string;
  options: ChoiceOptionField[];
};

function createChoiceOption(): ChoiceOptionField {
  return { fieldId: crypto.randomUUID(), name: "", priceInput: "", stockInput: "" };
}

function initialGroups(json?: string): ChoiceGroupField[] {
  if (!json) return [];
  return (parseProductChoiceGroups(json) ?? []).map((group) => ({
    ...group,
    fieldId: crypto.randomUUID(),
    options: group.options.map((option) => ({
      ...option,
      fieldId: crypto.randomUUID(),
      priceInput: option.priceCents === undefined ? "" : (option.priceCents / 100).toFixed(2),
      stockInput: option.stockQuantity === undefined ? "" : String(option.stockQuantity),
    })),
  }));
}

function serializeGroups(groups: ChoiceGroupField[]) {
  return groups.map((group) => ({
    name: group.name,
    options: group.options.map(({ name, imageKey, priceInput, stockInput }) => ({
      name,
      ...(imageKey ? { imageKey } : {}),
      ...(priceInput.trim()
        ? { priceCents: Math.round(Number(priceInput) * 100) }
        : {}),
      ...(stockInput.trim() ? { stockQuantity: Number(stockInput) } : {}),
    })),
  }));
}

export function CustomerChoiceFields({ initialJson }: { initialJson?: string }) {
  const [groups, setGroups] = useState(() => initialGroups(initialJson));

  function updateGroup(index: number, update: (group: ChoiceGroupField) => ChoiceGroupField) {
    setGroups((current) => current.map((group, groupIndex) =>
      groupIndex === index ? update(group) : group,
    ));
  }

  function updateOption(
    groupIndex: number,
    optionIndex: number,
    update: (option: ChoiceOptionField) => ChoiceOptionField,
  ) {
    updateGroup(groupIndex, (group) => ({
      ...group,
      options: group.options.map((option, index) => index === optionIndex ? update(option) : option),
    }));
  }

  return (
    <fieldset className="choice-groups">
      <legend>Customer choice options (optional)</legend>
      <input type="hidden" name="choicesJson" value={JSON.stringify(serializeGroups(groups))} />
      {groups.map((group, groupIndex) => (
        <section className="choice-group" key={group.fieldId}>
          <div className="choice-group-heading">
            <label>
              Option group
              <input
                value={group.name}
                maxLength={80}
                placeholder="Design or scent"
                onChange={(event) => {
                  const name = event.currentTarget.value;
                  updateGroup(groupIndex, (current) => ({ ...current, name }));
                }}
              />
            </label>
            <button type="button" onClick={() =>
              setGroups((current) => current.filter((_, index) => index !== groupIndex))
            }>Remove group</button>
          </div>
          {group.options.map((option, optionIndex) => (
            <div className="choice-option-row" key={option.fieldId}>
              <label>
                Choice name
                <input
                  value={option.name}
                  maxLength={100}
                  placeholder="Lavender"
                  onChange={(event) => {
                    const name = event.currentTarget.value;
                    updateOption(groupIndex, optionIndex, (current) => ({ ...current, name }));
                  }}
                />
              </label>
              <label>
                Price ($, optional)
                <input
                  type="number"
                  min="0.01"
                  max="999999.99"
                  step="0.01"
                  inputMode="decimal"
                  value={option.priceInput}
                  placeholder="Use product price"
                  onChange={(event) => {
                    const priceInput = event.currentTarget.value;
                    updateOption(groupIndex, optionIndex, (current) => ({ ...current, priceInput }));
                  }}
                />
              </label>
              <label>
                Stock Qty (optional)
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={option.stockInput}
                  placeholder="Use product stock"
                  onChange={(event) => {
                    const stockInput = event.currentTarget.value;
                    updateOption(groupIndex, optionIndex, (current) => ({ ...current, stockInput }));
                  }}
                />
              </label>
              <label>
                Thumbnail (optional)
                <input
                  type="file"
                  name={`choicePhoto_${groupIndex}_${optionIndex}`}
                  accept="image/jpeg,image/png,image/webp"
                />
              </label>
              {option.imageKey && (
                <div className="choice-thumbnail-preview">
                  <img src={`/api/images?key=${encodeURIComponent(option.imageKey)}`} alt="" />
                  <button type="button" onClick={() =>
                    updateOption(groupIndex, optionIndex, (current) => ({ ...current, imageKey: undefined }))
                  }>Remove thumbnail</button>
                </div>
              )}
              <button type="button" onClick={() =>
                updateGroup(groupIndex, (current) => ({
                  ...current,
                  options: current.options.filter((_, index) => index !== optionIndex),
                }))
              }>Remove choice</button>
            </div>
          ))}
          <button type="button" onClick={() => updateGroup(groupIndex, (current) => ({
            ...current,
            options: [...current.options, createChoiceOption()],
          }))}>Add choice</button>
        </section>
      ))}
      <button type="button" onClick={() => setGroups((current) => [
        ...current,
        { name: "", fieldId: crypto.randomUUID(), options: [createChoiceOption()] },
      ])}>Add choice group</button>
      <small>Add a group such as “Size,” “Design” or “Scent.” Blank prices use the product price. Stock Qty must be set on every choice in a single group; blank stock uses product stock.</small>
    </fieldset>
  );
}
