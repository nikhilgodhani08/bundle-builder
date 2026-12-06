import express from "express";
import type { Environment } from "./config/env.ts";
import { handleApiError, handleApiNotFound } from "./middleware/api-errors.ts";
import { createBundleConfigRouter } from "./modules/bundle-config/bundle-config.routes.ts";
import { healthRouter } from "./modules/health/health.routes.ts";

export function createApp(config: Environment) {
  const app = express();
  const api = express.Router();

  app.disable("x-powered-by");
  api.use("/health", healthRouter);
  api.use("/bundle-config", createBundleConfigRouter(config.bundleConfigPath));
  api.use(handleApiNotFound);
  api.use(handleApiError);
  app.use("/api", api);

  return app;
}
