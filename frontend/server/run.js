// Spec 1890: node numbers.mjs <request.json> prints the match's player numbers. Built by `npm run build:numbers`.
import { readFile } from "node:fs/promises";
import { savedNumbers } from "../src/server/playerNumbers.ts";

const read = async (path) => JSON.parse(await readFile(path, "utf8"));
process.stdout.write(JSON.stringify(await savedNumbers(await read(process.argv[2]), read)));
