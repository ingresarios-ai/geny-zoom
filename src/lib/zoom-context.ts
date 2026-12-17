import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import type { ZoomContextPayload } from "./types";

export interface UnpackedZoomContext {
  iv: Buffer;
  aad: Buffer;
  cipherText: Buffer;
  tag: Buffer;
}

export function unpackZoomContext(contextHeader: string): UnpackedZoomContext {
  let buf = Buffer.from(contextHeader, "base64");
  if (buf.length < 1 + 2 + 4 + 16) {
    throw new Error("El encabezado X-Zoom-App-Context es demasiado corto.");
  }

  const ivLength = buf.readUInt8(0);
  buf = buf.subarray(1);
  if (buf.length < ivLength + 2) {
    throw new Error("Longitud de IV inválida en X-Zoom-App-Context.");
  }
  const iv = buf.subarray(0, ivLength);
  buf = buf.subarray(ivLength);

  const aadLength = buf.readUInt16LE(0);
  buf = buf.subarray(2);
  if (buf.length < aadLength + 4) {
    throw new Error("Longitud de AAD inválida en X-Zoom-App-Context.");
  }
  const aad = buf.subarray(0, aadLength);
  buf = buf.subarray(aadLength);

  const cipherLength = buf.readInt32LE(0);
  if (cipherLength < 0) {
    throw new Error("Longitud de texto cifrado inválida.");
  }
  buf = buf.subarray(4);
  if (buf.length < cipherLength + 16) {
    throw new Error("Etiqueta de autenticación faltante en X-Zoom-App-Context.");
  }
  const cipherText = buf.subarray(0, cipherLength);
  const tag = buf.subarray(cipherLength);

  return { iv, aad, cipherText, tag };
}

export function decryptZoomAppContext(
  contextHeader: string,
  clientSecret: string,
  nowMs = Date.now()
): ZoomContextPayload {
  if (!contextHeader || !clientSecret) {
    throw new Error("Falta el contexto de Zoom o ZOOM_CLIENT_SECRET.");
  }

  const key = createHash("sha256").update(clientSecret).digest();
  const { iv, aad, cipherText, tag } = unpackZoomContext(contextHeader);

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(cipherText),
    decipher.final(),
  ]);
  const payload = JSON.parse(
    decrypted.toString("utf8")
  ) as ZoomContextPayload;

  if (typeof payload.exp === "number") {
    // Zoom exp can be seconds or milliseconds depending on SDK/context version
    const expMs = payload.exp < 1e12 ? payload.exp * 1000 : payload.exp;
    if (nowMs > expMs) {
      throw new Error("El contexto de Zoom ha expirado.");
    }
  }

  return payload;
}

export function isZoomHostContext(payload: ZoomContextPayload): boolean {
  const role = String(payload.role ?? "").toLowerCase();
  return role === "host" || role === "cohost" || role === "panelist";
}

export function encryptZoomAppContextForTest(
  payload: ZoomContextPayload,
  clientSecret: string
): string {
  const key = createHash("sha256").update(clientSecret).digest();
  const iv = randomBytes(12);
  const aad = Buffer.from("zoom-app-context", "utf8");
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad);
  const cipherText = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  const ivLen = Buffer.alloc(1);
  ivLen.writeUInt8(iv.length, 0);
  const aadLen = Buffer.alloc(2);
  aadLen.writeUInt16LE(aad.length, 0);
  const cipherLen = Buffer.alloc(4);
  cipherLen.writeInt32LE(cipherText.length, 0);

  return Buffer.concat([
    ivLen,
    iv,
    aadLen,
    aad,
    cipherLen,
    cipherText,
    tag,
  ]).toString("base64");
}
