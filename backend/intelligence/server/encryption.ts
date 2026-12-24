import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function material(version: string) {
  if (!/^(v1|v[2-9]|v[1-9][0-9]{1,3})$/.test(version))
    throw Error("Unknown key version");
  const raw =
    process.env[
      version === "v1"
        ? "PORT_DATA_KEY"
        : "PORT_DATA_KEY_" + version.toUpperCase()
    ];
  if (!raw || !/^[a-fA-F0-9]{64}$/.test(raw))
    throw Error("Missing or invalid record key");
  return Buffer.from(raw, "hex");
}
function aad(version: string, context: string) {
  if (!context) throw Error("Record context required");
  return Buffer.from(
    version === "v1" ? context : JSON.stringify([version, context]),
    "utf8",
  );
}
function decode(raw: string, length?: number) {
  const value = Buffer.from(raw, "base64url");
  if (
    !raw ||
    value.toString("base64url") !== raw ||
    (length && value.length !== length)
  )
    throw Error("Invalid encrypted record");
  return value;
}
export function encryptRecord(value: unknown, context: string) {
  const version = process.env.PORT_ACTIVE_DATA_VERSION ?? "v1";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", material(version), iv);
  cipher.setAAD(aad(version, context));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return [
    version,
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}
export function decryptRecord(value: string, context: string): unknown {
  const parts = value.split(".");
  if (parts.length !== 4) throw Error("Invalid encrypted record");
  const [version, iv, tag, data] = parts;
  const decipher = createDecipheriv(
    "aes-256-gcm",
    material(version),
    decode(iv, 12),
    { authTagLength: 16 },
  );
  decipher.setAAD(aad(version, context));
  decipher.setAuthTag(decode(tag, 16));
  return JSON.parse(
    Buffer.concat([decipher.update(decode(data)), decipher.final()]).toString(
      "utf8",
    ),
  );
}
