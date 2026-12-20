import { readFile } from "node:fs/promises";
import { importPKCS8, importSPKI } from "jose";

const privateKeyPath = new URL("../../keys/private.pem", import.meta.url);
const publicKeyPath = new URL("../../keys/public.pem", import.meta.url);

const [privateKeyPem, publicKeyPem] = await Promise.all([
  readFile(privateKeyPath, "utf8"),
  readFile(publicKeyPath, "utf8"),
]);

export const privateKey = await importPKCS8(privateKeyPem, "RS256");
export const publicKey = await importSPKI(publicKeyPem, "RS256");