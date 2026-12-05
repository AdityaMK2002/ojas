import { randomBytes } from "node:crypto";

/** Human-friendly order reference, e.g. OJ-M3K9XQ-7F2A. Uniqueness is enforced by a DB index. */
export function newOrderNumber(): string {
  const time = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = randomBytes(2).toString("hex").toUpperCase();
  return `OJ-${time}-${rand}`;
}
