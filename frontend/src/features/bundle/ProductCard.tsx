import { DisplayPrice } from "./DisplayPrice";
import type { DraftAction } from "./bundle-draft";
import { SelectionControl } from "./SelectionControl";
import { useState, type Dispatch } from "react";
import type { Product } from "./bundle-config.types";

interface Props {
  product: Product;
  currency: string;
  activeVariant?: string;
  quantity: number;
  selected: boolean;
  dispatch: Dispatch<DraftAction>;
}

export function ProductCard({
  product,
  currency,
  activeVariant,
  quantity,
  selected,
  dispatch,
}: Props) {
  const [failedImage, setFailedImage] = useState<string>();
  const variant = product.variants?.find((v) => v.id === activeVariant);
  return (
    <article
      className={selected ? "product selected" : "product"}
      aria-label={product.name}
    >
      <div className="product-media">
        {product.badge && <span className="badge">{product.badge}</span>}
        <div className="product-photo">
          {failedImage === product.image ? (
            <span role="img" aria-label={product.name}>
              Image unavailable
            </span>
          ) : (
            <img
              src={product.image}
              alt={product.name}
              onError={() => setFailedImage(product.image)}
            />
          )}
        </div>
      </div>
      <div className="product-details">
        <h3>{product.name}</h3>
        <p>
          {product.description}
          {product.learnMoreUrl && (
            <>
              {" "}
              <a
                href={product.learnMoreUrl}
                aria-label={`Learn More about ${product.name}`}
              >
                Learn More
              </a>
            </>
          )}
        </p>
        {product.variants && (
          <div
            className="chips"
            role="group"
            aria-label={`Colors for ${product.name}`}
          >
            {product.variants.map((v) => (
              <button
                type="button"
                key={v.id}
                onClick={() =>
                  dispatch({
                    type: "select-variant",
                    productId: product.id,
                    variantId: v.id,
                  })
                }
                aria-pressed={v.id === activeVariant}
              >
                <img
                  src={v.swatch}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                  }}
                />
                {v.label}
                {v.id === activeVariant && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        )}
        <div className="product-bottom">
          <SelectionControl
            product={product}
            variantId={activeVariant}
            label={variant ? `${product.name}, ${variant.label}` : product.name}
            quantity={quantity}
            onAction={dispatch}
          />
          <DisplayPrice price={product.price} currency={currency} />
        </div>
      </div>
    </article>
  );
}
