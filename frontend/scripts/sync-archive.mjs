import { copyFile, mkdir, readFile } from "node:fs/promises";
const source = new URL("../../backend/assets/swatches/", import.meta.url);
const target = new URL("../public/specimens/", import.meta.url);
await mkdir(target, { recursive: true });
const catalog = JSON.parse(
  await readFile(new URL("catalog.json", source), "utf8"),
);
await Promise.all(
  catalog.map(({ id }) =>
    copyFile(new URL(id + ".png", source), new URL(id + ".png", target)),
  ),
);
