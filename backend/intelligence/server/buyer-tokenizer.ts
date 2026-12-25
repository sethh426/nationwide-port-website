import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";

export const BUYER_TOKEN_LIMIT = 4096;
export const BUYER_TEXT_BYTES = 12000;
export const TOKENIZER_REVISION = "7ae557604adf67be50417f59c2c2f167def9a775";
const hashes = {
  "tokenizer.json": "c0382117ea329cdf097041132f6d735924b697924d6f6fc3945713e96ce87539",
  "tokenizer_config.json": "5b5d4f65d0acd3b2d56a35b56d374a36cbc1c8fa5cf3b3febbbfabf22f359583",
};
let instance: Tokenizer | undefined;
function readVerified(name: keyof typeof hashes) {
  const bytes = readFileSync(new URL("./assets/" + name, import.meta.url));
  if (createHash("sha256").update(bytes).digest("hex") !== hashes[name])
    throw Error("Buyer tokenizer asset verification failed");
  return JSON.parse(bytes.toString("utf8")) as object;
}
export function buyerTokenizer() {
  // Load once per process. Buyer text never leaves the private service.
  if (!instance) instance = new Tokenizer(readVerified("tokenizer.json"), readVerified("tokenizer_config.json"));
  return instance;
}
export function countBuyerTokens(text: string) {
  return buyerTokenizer().encode(text, { add_special_tokens: false, truncation: false }).ids.length;
}
