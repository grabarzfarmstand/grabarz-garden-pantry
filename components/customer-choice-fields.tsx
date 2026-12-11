"use client";

import { useState } from "react";
import {
  parseProductChoiceGroups,
  type ProductChoiceGroup,
  type ProductChoiceOption,
} from "@/lib/product-choices";

type ChoiceOptionField = ProductChoiceOption & { fieldId: string };
type ChoiceGroupField = Omit<ProductChoiceGroup, "options"> & {
  fieldId: string;
  options: ChoiceOptionField[];
};

function createChoiceOption(): ChoiceOptionField {
  return { fieldId: crypto.randomUUID(), name: "" };
}

function initialGroups(json?: string): ChoiceGroupField[] {
  if (!json) return [];
  return (parseProductChoiceGroups(json) ?? []).map((group) => ({
    ...group,
    fieldId: crypto.randomUUID(),
    options: group.options.map((option) => ({ ...option, fieldId: crypto.randomUUID() })),
  }));
}

function serializeGroups(groups: ChoiceGroupField[]) {
  return groups.map((group) => ({
    name: group.name,
    options: group.options.map(({ name, imageKey }) => ({
      name,
      ...(imageKey ? { imageKey } : {}),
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
      <small>Add a group such as “Design” or “Scent”; thumbnails are optional per choice.</small>
    </fieldset>
  );
}
