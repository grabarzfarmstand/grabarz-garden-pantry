"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { getDeliveryTierForZip } from "@/lib/delivery-zips";

type Product = {
  id: string;
  name: string;
  priceCents: number;
  stock: number;
  selectedOptions?: Record<string, string>;
  choiceStock?: number;
};

type CartLine = Product & { quantity: number };

const CART_KEY = "grabarz-market-cart";
const checkoutButtonStyle: CSSProperties = {
  width: "100%",
  marginTop: 16,
  border: 0,
  borderRadius: 999,
  padding: "14px 18px",
  backgroundColor: "#2f4d36",
  color: "#fff",
  fontSize: "1rem",
  fontWeight: 800,
};

function readCart(): CartLine[] {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || "[]") as CartLine[];
  } catch {
    return [];
  }
}

function cartLineKey(line: Pick<CartLine, "id" | "selectedOptions">) {
  const options = Object.fromEntries(
    Object.entries(line.selectedOptions ?? {}).sort(([left], [right]) => left.localeCompare(right)),
  );
  return Object.keys(options).length ? `${line.id}::${JSON.stringify(options)}` : line.id;
}

function quantityForProduct(cart: CartLine[], productId: string) {
  return cart.reduce((sum, line) => sum + (line.id === productId ? line.quantity : 0), 0);
}

function money(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function deliveryZipMessage(zip: string, subtotalCents: number) {
  if (!zip) return "Enter your ZIP code to check local delivery availability.";
  if (zip.length < 5) return "Enter all 5 digits to check local delivery.";

  const tier = getDeliveryTierForZip(zip);
  if (!tier) {
    return "Local delivery is not available for this ZIP. Choose $6.95 Mail Order Shipping or free Scheduled In-Town Pickup in Cave Junction at checkout.";
  }
  if (subtotalCents < tier.minimumSubtotalCents) {
    return `${tier.description} Add ${money(tier.minimumSubtotalCents - subtotalCents)} to your cart to qualify.`;
  }
  return `${tier.description} Your matching delivery option will appear at checkout.`;
}

function saveCart(cart: CartLine[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event("grabarz-cart-change"));
}

export function AddToCartButton({
  product,
  disabled = false,
}: {
  product: Product;
  disabled?: boolean;
}) {
  const [added, setAdded] = useState(false);
  const [cartCounts, setCartCounts] = useState({ product: 0, choice: 0 });
  const choiceKey = cartLineKey(product);

  useEffect(() => {
    const updateCounts = () => {
      const cart = readCart();
      setCartCounts({
        product: quantityForProduct(cart, product.id),
        choice: cart
          .filter((line) => cartLineKey(line) === choiceKey)
          .reduce((sum, line) => sum + line.quantity, 0),
      });
    };
    updateCounts();
    window.addEventListener("grabarz-cart-change", updateCounts);
    return () => window.removeEventListener("grabarz-cart-change", updateCounts);
  }, [choiceKey, product.id]);

  const soldOut =
    product.stock < 1 ||
    product.choiceStock === 0 ||
    cartCounts.product >= product.stock ||
    (product.choiceStock !== undefined && cartCounts.choice >= product.choiceStock);

  function addToCart() {
    const cart = readCart();
    const existing = cart.find((line) => cartLineKey(line) === choiceKey);
    const sameChoiceQuantity = cart
      .filter((line) => cartLineKey(line) === choiceKey)
      .reduce((sum, line) => sum + line.quantity, 0);
    if (
      quantityForProduct(cart, product.id) >= product.stock ||
      (product.choiceStock !== undefined && sameChoiceQuantity >= product.choiceStock)
    ) return false;

    if (existing) {
      existing.quantity += 1;
    } else {
      if (product.stock < 1 || product.choiceStock === 0) return false;
      cart.push({ ...product, quantity: 1 });
    }

    saveCart(cart);
    return true;
  }

  return (
    <button type="button" onClick={() => {
      if (!addToCart()) return;
      setAdded(true);
      window.setTimeout(() => setAdded(false), 3000);
    }} disabled={soldOut || disabled}>
      {soldOut ? "Sold Out" : added ? "Added!" : "Add to cart"}
    </button>
  );
}

export function CartButton() {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [deliveryZip, setDeliveryZip] = useState("");

  useEffect(() => {
    const update = () => setCart(readCart());
    window.addEventListener("grabarz-cart-change", update);

    const url = new URL(window.location.href);
    const checkoutResult = url.searchParams.get("checkout");
    if (checkoutResult === "success") {
      saveCart([]);
    } else {
      update();
    }
    if (checkoutResult === "success" || checkoutResult === "cancelled") {
      url.searchParams.delete("checkout");
      url.searchParams.delete("session_id");
      window.history.replaceState({}, "", url);
    }

    return () => window.removeEventListener("grabarz-cart-change", update);
  }, []);

  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const total = cart.reduce(
    (sum, line) => sum + line.priceCents * line.quantity,
    0,
  );

  function changeQuantity(key: string, amount: number) {
    const currentCart = readCart();
    const target = currentCart.find((line) => cartLineKey(line) === key);
    const sameChoiceQuantity = target
      ? currentCart
        .filter((line) => cartLineKey(line) === key)
        .reduce((sum, line) => sum + line.quantity, 0)
      : 0;
    if (
      amount > 0 &&
      target &&
      (quantityForProduct(currentCart, target.id) >= target.stock ||
        (target.choiceStock !== undefined && sameChoiceQuantity >= target.choiceStock))
    ) return;
    const next = currentCart
      .map((line) =>
        cartLineKey(line) === key
          ? {
              ...line,
              quantity: Math.min(
                line.stock,
                line.choiceStock ?? line.stock,
                line.quantity + amount,
              ),
            }
          : line,
      )
      .filter((line) => line.quantity > 0);

    saveCart(next);
  }

  function removeItem(key: string) {
    saveCart(readCart().filter((line) => cartLineKey(line) !== key));
  }

  async function startCheckout() {
    setCheckingOut(true);
    setCheckoutError("");
    try {
      const requestBody: {
        items: { id: string; quantity: number; selectedOptions?: Record<string, string> }[];
        deliveryZip?: string;
      } = {
        items: cart.map(({ id, quantity, selectedOptions }) => ({ id, quantity, selectedOptions })),
      };
      if (/^\d{5}$/.test(deliveryZip)) requestBody.deliveryZip = deliveryZip;

      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error("We could not start checkout. Please try again.");
      }
      if (
        !response.ok ||
        !result ||
        typeof result !== "object" ||
        !("url" in result) ||
        typeof result.url !== "string"
      ) {
        const message =
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "We could not start checkout. Please try again.";
        throw new Error(message);
      }
      window.location.assign(result.url);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "We could not start checkout. Please try again.");
      setCheckingOut(false);
    }
  }

  return (
    <>
      <button className="cart-button" type="button" onClick={() => setOpen(true)}>
        Cart ({itemCount})
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,.45)",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <div
            style={{
              background: "#fffdf8",
              color: "#30352a",
              width: "min(420px, 100%)",
              height: "100%",
              overflowY: "auto",
              padding: 24,
            }}
          >
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
            <h2>Your cart</h2>
            <section className="cart-delivery-check" aria-labelledby="cart-delivery-title">
              <h3 id="cart-delivery-title">Check local delivery</h3>
              <label htmlFor="cart-delivery-zip">Delivery ZIP code</label>
              <input
                id="cart-delivery-zip"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                value={deliveryZip}
                onChange={(event) =>
                  setDeliveryZip(event.target.value.replace(/\D/g, "").slice(0, 5))
                }
              />
              <p role="status" aria-live="polite">
                {deliveryZipMessage(deliveryZip, total)}
              </p>
            </section>

            {cart.length === 0 ? (
              <p>Your cart is empty.</p>
            ) : (
              <>
                {cart.map((line) => (
                  <div
                    key={cartLineKey(line)}
                    style={{
                      borderBottom: "1px solid #ddd6c8",
                      padding: "14px 0",
                    }}
                  >
                    <strong>{line.name}</strong>
                    {line.selectedOptions && Object.keys(line.selectedOptions).length > 0 && (
                      <p className="cart-line-choices">
                        {Object.entries(line.selectedOptions).map(([group, option]) => `${group}: ${option}`).join(" · ")}
                      </p>
                    )}
                    <p>{money(line.priceCents)} each</p>
                    <button
                      type="button"
                      onClick={() => changeQuantity(cartLineKey(line), -1)}
                    >
                      −
                    </button>{" "}
                    {line.quantity}{" "}
                    <button
                      type="button"
                      onClick={() => changeQuantity(cartLineKey(line), 1)}
                      disabled={
                        quantityForProduct(cart, line.id) >= line.stock ||
                        (line.choiceStock !== undefined && line.quantity >= line.choiceStock)
                      }
                    >
                      +
                    </button>{" "}
                    <button
                      type="button"
                      onClick={() => removeItem(cartLineKey(line))}
                    >
                      Remove
                    </button>
                  </div>
                ))}

                <h3>Subtotal: {money(total)}</h3>
                {checkoutError && <p role="alert">{checkoutError}</p>}
                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={checkingOut}
                  aria-busy={checkingOut}
                  style={{
                    ...checkoutButtonStyle,
                    cursor: checkingOut ? "wait" : "pointer",
                    opacity: checkingOut ? 0.75 : 1,
                  }}
                >
                  {checkingOut ? "Opening checkout…" : "Checkout"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
