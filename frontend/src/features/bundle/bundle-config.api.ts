import { requestJson } from "../../api/request-json.ts";
import type { BundleConfig } from "./bundle-config.types.ts";
import { validateBundleConfig } from "./validate-bundle-config.ts";

export async function getBundleConfig(
  signal: AbortSignal,
): Promise<BundleConfig> {
  const config = await requestJson("/api/bundle-config", signal);
  validateBundleConfig(config);
  return config;
}
