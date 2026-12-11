"use client";

import { useState } from "react";
import { AddToCartButton } from "@/components/cart";
import type { ProductChoiceGroup } from "@/lib/product-choices";

type ProductCardProduct = {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  description: string;
  priceCents: number;
  quantity: number;
  fulfillment: string;
  imageKey: string;
};

function imageUrl(imageKey: string) {
  return `/api/images?key=${encodeURIComponent(imageKey)}`;
}

export function ProductCard({
  item,
  choices,
}: {
  item: ProductCardProduct;
  choices: ProductChoiceGroup[];
}) {
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [previewImageKey, setPreviewImageKey] = useState(item.imageKey);
  const hasAllChoices = choices.every((group) => selectedOptions[group.name]);
  const pricedGroup = choices.find((group) =>
    group.options.some((option) => option.priceCents !== undefined),
  );
  const selectedPricedOption = pricedGroup?.options.find(
    (option) => option.name === selectedOptions[pricedGroup.name],
  );
  const lowestChoicePrice = pricedGroup
    ? Math.min(...pricedGroup.options.map((option) => option.priceCents ?? item.priceCents))
    : undefined;
  const displayedPrice = selectedPricedOption
    ? selectedPricedOption.priceCents ?? item.priceCents
    : lowestChoicePrice ?? item.priceCents;
  const showFromPrice = Boolean(pricedGroup && !selectedPricedOption);

  function updatePreview(options: Record<string, string>) {
    const selectedThumbnail = choices.flatMap((group) =>
      group.options.filter((option) =>
        option.name === options[group.name] && option.imageKey,
      ),
    )[0];
    setPreviewImageKey(selectedThumbnail?.imageKey ?? item.imageKey);
  }

  function choose(groupName: string, optionName: string) {
    const nextOptions = { ...selectedOptions, [groupName]: optionName };
    setSelectedOptions(nextOptions);
    updatePreview(nextOptions);
  }

  function clearChoice(groupName: string) {
    const nextOptions = { ...selectedOptions };
    delete nextOptions[groupName];
    setSelectedOptions(nextOptions);
    updatePreview(nextOptions);
  }

  return (
    <article className="product">
      <img className="product-preview" src={imageUrl(previewImageKey)} alt={item.name} />
      <div className="product-body">
        <div className="product-badges">
          <span className="pill">{item.category}</span>
          {item.subcategory && <span className="pill subcategory-pill">{item.subcategory}</span>}
          {item.quantity === 0 && <span className="sold-out-badge" role="status">Sold Out</span>}
        </div>
        <h2>{item.name}</h2>
        <p>{item.description}</p>
        {item.category === "Pantry" && (
          <p className="food-disclosure">
            <strong>This product is homemade and is not prepared in an inspected food establishment</strong>
          </p>
        )}
        {choices.map((group) => {
          const visualOptions = group.options.filter((option) => option.imageKey);
          const textOptions = group.options.filter((option) => !option.imageKey);
          return (
            <fieldset className="customer-choice" key={group.name}>
              <legend>{group.name}</legend>
              {visualOptions.length > 0 && (
                <div className="choice-swatches" role="group" aria-label={`${group.name} choices`}>
                  {visualOptions.map((option) => (
                    <button
                      className={`choice-swatch${selectedOptions[group.name] === option.name ? " selected" : ""}`}
                      type="button"
                      key={option.name}
                      aria-pressed={selectedOptions[group.name] === option.name}
                      onClick={() => choose(group.name, option.name)}
                    >
                      <img src={imageUrl(option.imageKey!)} alt="" />
                      <span>{option.name}</span>
                    </button>
                  ))}
                </div>
              )}
              {textOptions.length > 0 && (
                <label className="choice-select-label">
                  {visualOptions.length > 0 ? `Other ${group.name.toLowerCase()} choices` : group.name}
                  <select
                    value={textOptions.some((option) => option.name === selectedOptions[group.name])
                      ? selectedOptions[group.name]
                      : ""}
                    onChange={(event) => {
                      if (event.currentTarget.value) choose(group.name, event.currentTarget.value);
                      else clearChoice(group.name);
                    }}
                  >
                    <option value="">Choose {group.name.toLowerCase()}</option>
                    {textOptions.map((option) => <option key={option.name}>{option.name}</option>)}
                  </select>
                </label>
              )}
            </fieldset>
          );
        })}
        <div className="product-meta">
          <strong aria-live="polite">
            {showFromPrice ? "From " : ""}
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
            }).format(displayedPrice / 100)}
          </strong>
          <span>{item.quantity > 0 ? `${item.quantity} available` : "Sold out"}</span>
        </div>
        <div className="fulfillment">{item.fulfillment}</div>
        <AddToCartButton
          product={{
            id: item.id,
            name: item.name,
            priceCents: displayedPrice,
            stock: item.quantity,
            selectedOptions,
          }}
          disabled={!hasAllChoices}
        />
        {choices.length > 0 && !hasAllChoices && (
          <p className="choice-required-note" role="status">Choose an option from each group to add this item.</p>
        )}
      </div>
    </article>
  );
}
