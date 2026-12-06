import { readFile } from "node:fs/promises";

for (const file of ["bundle-config.types.ts", "validate-bundle-config.ts"]) {
  const paths = [
    "../backend/src/modules/bundle-config/" + file,
    "../frontend/src/features/bundle/" + file,
  ];
  const [backend, frontend] = await Promise.all(
    paths.map(async (path) => {
      const source = await readFile(new URL(path, import.meta.url), "utf8");
      return source.replaceAll("\r\n", "\n");
    }),
  );
  if (backend !== frontend) {
    console.error("Catalog contract differs:", ...paths);
    process.exitCode = 1;
  } else {
    console.log("Catalog contract matches:", file);
  }
}
