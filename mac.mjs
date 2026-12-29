// Compatibility entry for older Mac launch shortcuts.
import { fileURLToPath } from "node:url";
import { main } from "./local.mjs";
export { launch } from "./local.mjs";
if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url))
  await main();
