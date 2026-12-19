import { readFile, writeFile, unlink } from "node:fs/promises";

const output = new URL("../dist/index.html", import.meta.url);
const fallback = new URL("../public/home-fallback.html", import.meta.url);
let html = await readFile(output, "utf8");
const content = await readFile(fallback, "utf8");
const marker = '<div id="root"></div>';
if (!html.includes(marker)) throw new Error("Expected empty React root was not found in built index.html");
html = html.replace(marker, '<div id="root">' + content + '</div>');
await writeFile(output, html);
await unlink(new URL("../dist/home-fallback.html", import.meta.url)).catch(() => {});
console.log("Prerendered homepage content into dist/index.html");
