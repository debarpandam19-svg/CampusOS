export { cn } from "cn";

/**
 * Formats a Date into local YYYY-MM-DD (avoiding UTC midnight date drift).
 */
export function getLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
