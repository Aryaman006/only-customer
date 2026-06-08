/**
 * AES-256-GCM symmetric encryption for pickup OTPs.
 *
 * Why this approach:
 *   - OTP plaintext survives refresh / device change / browser restart — it lives
 *     in the DB row, not the client. The server decrypts on demand.
 *   - Only the server can decrypt (key is an env var, never sent to the client).
 *   - SHA-256 hash (pickup_otp_hash) is kept separately for rider verification.
 *   - No new tables required.
 *
 * Ciphertext format (all hex, colon-separated):
 *   <iv_12bytes>:<authTag_16bytes>:<ciphertext>
 */
import crypto from "node:crypto";

const ALG = "aes-256-gcm";

function getKey(): Buffer {
  const hex = process.env.OTP_ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error(
      "OTP_ENCRYPTION_KEY must be a 64-char hex string (32 bytes). " +
        "Generate with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }
  return Buffer.from(hex, "hex");
}

export function encryptOtp(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12); // 96-bit IV recommended for GCM
  const cipher = crypto.createCipheriv(ALG, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag(); // 128-bit auth tag
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptOtp(ciphertext: string): string {
  const key = getKey();
  const parts = ciphertext.split(":");
  if (parts.length !== 3) throw new Error("Invalid OTP ciphertext format");
  const [ivHex, tagHex, dataHex] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const data = Buffer.from(dataHex, "hex");
  const decipher = crypto.createDecipheriv(ALG, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(data).toString("utf8") + decipher.final("utf8");
}
