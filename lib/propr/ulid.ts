import crypto from "node:crypto";

const CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

let lastTimestampMs = 0;
const lastRandomChars = new Uint8Array(16);

function encodeTime(timeMs: number): string {
  let value = Math.max(0, Math.floor(timeMs));
  const chars = new Array<string>(10);
  for (let i = 9; i >= 0; i--) {
    chars[i] = CROCKFORD_BASE32[value % 32]!;
    value = Math.floor(value / 32);
  }
  return chars.join("");
}

/**
 * Generates a lexicographically sortable 26-character monotonic ULID (Crockford Base32).
 * Used as idempotent `intentId` and `orderGroupId` for Propr Live order endpoints.
 */
export function generateUlid(nowMs = Date.now()): string {
  const ts = Math.max(0, Math.floor(nowMs));

  if (ts === lastTimestampMs) {
    // Increment monotonic random portion
    for (let i = 15; i >= 0; i--) {
      if (lastRandomChars[i]! < 31) {
        lastRandomChars[i] = lastRandomChars[i]! + 1;
        break;
      }
      lastRandomChars[i] = 0;
    }
  } else {
    lastTimestampMs = ts;
    const bytes = crypto.randomBytes(16);
    for (let i = 0; i < 16; i++) {
      lastRandomChars[i] = bytes[i]! & 31;
    }
  }

  let rand = "";
  for (let i = 0; i < 16; i++) {
    rand += CROCKFORD_BASE32[lastRandomChars[i]!]!;
  }

  return `${encodeTime(ts)}${rand}`;
}

export function isValidUlid(value: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{26}$/.test(value);
}
