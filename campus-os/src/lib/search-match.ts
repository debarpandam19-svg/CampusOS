/**
 * Splits text into lowercase searchable segments on whitespace, punctuation,
 * camelCase boundaries, and letter/digit transitions (e.g., "CS301" -> ["cs", "301"]).
 */
function extractSearchSegments(text: string): string[] {
  const spaced = text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .replace(/(\d)([A-Za-z])/g, "$1 $2")
    .toLowerCase();

  return spaced.split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
}

/**
 * Returns true if every token in `query` matches the start of at least one
 * word/segment across `fields`.
 */
export function matchesSearchQuery(
  query: string,
  fields: (string | null | undefined)[]
): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;

  const nonEmptyFields = fields.filter((f): f is string => Boolean(f));
  if (nonEmptyFields.length === 0) return false;

  const tokens = extractSearchSegments(trimmed);
  if (tokens.length === 0) {
    const lower = trimmed.toLowerCase();
    return nonEmptyFields.some((f) => f.toLowerCase().includes(lower));
  }

  const segments: string[] = [];
  for (const field of nonEmptyFields) {
    segments.push(...extractSearchSegments(field));
  }

  if (segments.length === 0) return false;

  return tokens.every((token) =>
    segments.some((segment) => segment.startsWith(token))
  );
}
