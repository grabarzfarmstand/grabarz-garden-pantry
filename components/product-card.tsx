"use client";

import { useState } from "react";
import { AddToCartButton } from "@/components/cart";
import {
  getStockTrackedChoiceGroup,
  type ProductChoiceGroup,
} from "@/lib/product-choices";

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

type GalleryEntry = {
  imageKey: string;
  label: string;
  groupName?: string;
  optionName?: string;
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
  const pricedGroup = choices.find((group) =>
    group.options.some((option) => option.priceCents !== undefined),
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [previewImageKey, setPreviewImageKey] = useState(item.imageKey);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const stockGroup = getStockTrackedChoiceGroup(choices);
  const hasAllChoices = choices.every((group) => selectedOptions[group.name]);
  const selectedPricedOption = pricedGroup?.options.find(
    (option) => option.name === selectedOptions[pricedGroup.name],
  );
  const availablePricedOptions = pricedGroup?.options.filter(
    (option) => option.stockQuantity !== 0,
  );
  const lowestChoicePrice = pricedGroup
    ? Math.min(...(availablePricedOptions?.length ? availablePricedOptions : pricedGroup.options)
      .map((option) => option.priceCents ?? item.priceCents))
    : undefined;
  const displayedPrice = selectedPricedOption
    ? selectedPricedOption.priceCents ?? item.priceCents
    : lowestChoicePrice ?? item.priceCents;
  const showFromPrice = Boolean(pricedGroup && !selectedPricedOption);
  const selectedStockOption = stockGroup?.options.find(
    (option) => option.name === selectedOptions[stockGroup.name],
  );
  const selectedStock = selectedStockOption?.stockQuantity;
  const gallery: GalleryEntry[] = [
    { imageKey: item.imageKey, label: item.name },
    ...choices.flatMap((group) =>
      group.options.flatMap((option) =>
        option.imageKey
          ? [{ imageKey: option.imageKey, label: option.name, groupName: group.name, optionName: option.name }]
          : [],
      ),
    ),
  ].filter((entry, index, entries) =>
    entries.findIndex((candidate) => candidate.imageKey === entry.imageKey) === index,
  );

  function updatePreview(options: Record<string, string>) {
    const selectedImage = choices.flatMap((group) =>
      group.options.filter((option) => option.name === options[group.name] && option.imageKey),
    )[0]?.imageKey;
    setPreviewImageKey(selectedImage ?? item.imageKey);
  }

  function choose(groupName: string, optionName: string) {
    const nextOptions = { ...selectedOptions, [groupName]: optionName };
    setSelectedOptions(nextOptions);
    updatePreview(nextOptions);
  }

  function showGalleryImage(index: number) {
    const entry = gallery[(index + gallery.length) % gallery.length];
    setPreviewImageKey(entry.imageKey);
    if (entry.groupName && entry.optionName) {
      setSelectedOptions((current) => ({ ...current, [entry.groupName!]: entry.optionName! }));
    } else if (entry.imageKey === item.imageKey) {
      setSelectedOptions((current) => {
        const next = { ...current };
        for (const group of choices) {
          if (group.options.some((option) => option.name === next[group.name] && option.imageKey)) {
            delete next[group.name];
          }
        }
        return next;
      });
    }
  }

  const galleryIndex = Math.max(0, gallery.findIndex((entry) => entry.imageKey === previewImageKey));

  function clearChoice(groupName: string) {
    const nextOptions = { ...selectedOptions };
    delete nextOptions[groupName];
    setSelectedOptions(nextOptions);
    updatePreview(nextOptions);
  }

  return (
    <article className="product">
      <div className="product-gallery">
        <button
          className="product-preview-button"
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label={`Enlarge photo of ${item.name}`}
        >
          <img className="product-preview" src={imageUrl(previewImageKey)} alt={item.name} />
        </button>
        {gallery.length > 1 && (
          <>
            <button
              className="gallery-arrow gallery-previous"
              type="button"
              aria-label="Previous product photo"
              onClick={() => showGalleryImage(galleryIndex - 1)}
            >‹</button>
            <button
              className="gallery-arrow gallery-next"
              type="button"
              aria-label="Next product photo"
              onClick={() => showGalleryImage(galleryIndex + 1)}
            >›</button>
            <div className="gallery-thumbnails" aria-label="Product photos">
              {gallery.map((entry, index) => (
                <button
                  type="button"
                  key={entry.imageKey}
                  className={index === galleryIndex ? "active" : ""}
                  aria-label={`Show ${entry.label}`}
                  aria-pressed={index === galleryIndex}
                  onClick={() => showGalleryImage(index)}
                >
                  <img src={imageUrl(entry.imageKey)} alt="" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {lightboxOpen && (
        <div
          className="product-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${item.name} photo gallery`}
          onClick={() => setLightboxOpen(false)}
        >
          <button type="button" className="lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Close photo">
            ×
          </button>
          {gallery.length > 1 && (
            <button
              className="gallery-arrow lightbox-previous"
              type="button"
              aria-label="Previous product photo"
              onClick={(event) => {
                event.stopPropagation();
                showGalleryImage(galleryIndex - 1);
              }}
            >‹</button>
          )}
          <img src={imageUrl(previewImageKey)} alt={item.name} onClick={(event) => event.stopPropagation()} />
          {gallery.length > 1 && (
            <button
              className="gallery-arrow lightbox-next"
              type="button"
              aria-label="Next product photo"
              onClick={(event) => {
                event.stopPropagation();
                showGalleryImage(galleryIndex + 1);
              }}
            >›</button>
          )}
        </div>
      )}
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
                      disabled={option.stockQuantity === 0}
                      onClick={() => choose(group.name, option.name)}
                    >
                      <img src={imageUrl(option.imageKey!)} alt="" />
                      <span>{option.name}{option.stockQuantity === 0 ? " — Sold Out" : ""}</span>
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
                    {textOptions.map((option) => (
                      <option key={option.name} value={option.name} disabled={option.stockQuantity === 0}>
                        {option.name}{option.stockQuantity === 0 ? " — Sold Out" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </fieldset>
          );
        })}
        <div className="product-meta">
          <span>
            {item.quantity > 0
              ? selectedStock !== undefined
                ? selectedStock === 0
                  ? "Sold Out"
                  : `${selectedStock} available for this choice`
                : `${item.quantity} available`
              : "Sold out"}
          </span>
        </div>
        <div className="fulfillment">{item.fulfillment}</div>
        <div className="product-cart-price">
          <strong aria-live="polite">
            {showFromPrice ? "From " : ""}
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
            }).format(displayedPrice / 100)}
          </strong>
        </div>
        <AddToCartButton
          product={{
            id: item.id,
            name: item.name,
            priceCents: displayedPrice,
            stock: item.quantity,
            selectedOptions,
            ...(selectedStock === undefined ? {} : { choiceStock: selectedStock }),
          }}
          disabled={!hasAllChoices || selectedStock === 0}
        />
        {choices.length > 0 && !hasAllChoices && (
          <p className="choice-required-note" role="status">Choose an option from each group to add this item.</p>
        )}
      </div>
    </article>
  );
}
