export interface Environment {
  port: number;
  bundleConfigPath: string;
}

export function readEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): Environment {
  const port = Number(env.PORT ?? "3000");
  const bundleConfigPath =
    env.BUNDLE_CONFIG_PATH ?? "./data/bundle-config.json";

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535");
  }

  if (!bundleConfigPath.trim()) {
    throw new Error("BUNDLE_CONFIG_PATH must be a non-empty path");
  }

  return { port, bundleConfigPath };
}
