export interface BundleConfig {
  currency: string;
  catalog: Product[];
  startingConfiguration: {
    lines: { productId: string; variantId?: string; quantity: number }[];
    activeVariants: Record<string, string>;
  };
}

export interface Product {
  id: string;
  name: string;
  description: string;
  image: string;
  step: "cameras" | "plan" | "sensors" | "protection";
  group: "Cameras" | "Sensors" | "Accessories" | "Plan";
  kind: "hardware" | "subscription";
  badge?: string;
  learnMoreUrl?: string;
  variants?: { id: string; label: string; swatch: string }[];
  price: {
    currentCents: number;
    originalCents?: number;
    period: "once" | "month";
  };
  selectionMode?: "required-single" | "optional-single";
  quantityLimits?: { min?: number; max?: number };
}
