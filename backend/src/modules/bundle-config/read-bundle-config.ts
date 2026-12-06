import { readFile } from "node:fs/promises";
import type { BundleConfig } from "./bundle-config.types.ts";
import { validateBundleConfig } from "./validate-bundle-config.ts";

export { validateBundleConfig };

export async function readBundleConfig(path: string): Promise<BundleConfig> {
  const input: unknown = JSON.parse(await readFile(path, "utf8"));
  validateBundleConfig(input);
  return input;
}
