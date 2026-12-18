// Numbers in the right sidebar are shown and typed the Brazilian way ("75,22"); a dot is accepted too.

export function formatDecimal(value: number, decimals: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false });
}

/** The number in a typed text ("1,5", "1.5 cm", "110%"), or null when there is none. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(/cm|mm|%|\s/gi, '').replace(',', '.');
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

export function clampNumber(value: number, min: number | null, max: number | null): number {
  let next = value;
  if (min !== null) next = Math.max(min, next);
  if (max !== null) next = Math.min(max, next);
  return next;
}
