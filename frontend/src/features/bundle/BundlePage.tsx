import { useReducer, useState } from "react";
import {
  activeVariantFor,
  quantityFor,
  reduceDraft,
  selectedProductIds,
  type Draft,
  type DraftAction,
} from "./bundle-draft";
import { ReviewPanel } from "./ReviewPanel";
import type { BundleConfig } from "./bundle-config.types";
import { ProductCard } from "./ProductCard";
import { StepAccordion } from "./StepAccordion";
import { saveBundle, type restoreBundle } from "./bundle-storage";
import type { StepId } from "./bundle-steps";
import "./bundle.css";

export function BundlePage({
  config,
  start,
}: {
  config: BundleConfig;
  start: ReturnType<typeof restoreBundle>;
}) {
  const [draft, dispatch] = useReducer(
    (state: Draft, action: DraftAction) =>
      reduceDraft(config.catalog, state, action),
    start.draft,
  );
  const [openStep, setOpenStep] = useState<StepId | null>(start.openStep);
  const selectedProducts = selectedProductIds(draft);

  return (
    <main className="bundle">
      <a className="skip" href="#review">
        Skip to review
      </a>
      <h1>Let’s get started!</h1>
      {start.notice && (
        <p className="restore-notice" role="status">
          {start.notice}
        </p>
      )}
      <div className="bundle-layout">
        <StepAccordion
          openStep={openStep}
          setOpenStep={setOpenStep}
          selectedCount={(step) =>
            config.catalog.filter(
              (product) =>
                product.step === step && selectedProducts.has(product.id),
            ).length
          }
          renderProducts={(step) => {
            const products = config.catalog.filter(
              (product) => product.step === step,
            );
            if (products.length === 0) return <p>No products available.</p>;
            return (
              <div className="cards">
                {products.map((product) => {
                  const activeVariant = activeVariantFor(draft, product);
                  const quantity = quantityFor(draft, {
                    productId: product.id,
                    variantId: activeVariant,
                  });
                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      currency={config.currency}
                      activeVariant={activeVariant}
                      quantity={quantity}
                      selected={selectedProducts.has(product.id)}
                      dispatch={dispatch}
                    />
                  );
                })}
              </div>
            );
          }}
        />
        <ReviewPanel
          config={config}
          draft={draft}
          dispatch={dispatch}
          onSave={() => saveBundle(draft, openStep, () => window.localStorage)}
        />
      </div>
    </main>
  );
}
