import { createApp } from "./app.ts";
import { readEnvironment } from "./config/env.ts";

const config = readEnvironment();

createApp(config).listen(config.port, "0.0.0.0", () => {
  console.log(`API listening on port ${config.port}`);
});
