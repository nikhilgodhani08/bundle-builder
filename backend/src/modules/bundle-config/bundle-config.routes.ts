import { Router } from "express";
import { readBundleConfig } from "./read-bundle-config.ts";

export function createBundleConfigRouter(configPath: string) {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.json(await readBundleConfig(configPath));
  });

  return router;
}
