// The one way a length is written on screen: Brazilian comma, trailing zeros kept (12,3 / 12,30), with the number
// of decimals chosen in Configurações Pessoais unless the caller asks for a fixed one.
import { type DecimalPlaces, readUserSettings } from './user-settings';

/** The sample shown next to "Casas decimais" in Configurações Pessoais: 12,34 or 12,3. */
export function decimalsPreview(decimals: DecimalPlaces): string {
  return formatMeasure(12.34, decimals);
}

export function formatMeasure(value: number, decimals: DecimalPlaces = readUserSettings().decimals): string {
  const factor = 10 ** decimals;
  // "+ 0" turns a rounded -0 into 0, so a tiny negative never prints as "-0,00".
  const rounded = Math.round(value * factor) / factor + 0;
  return rounded.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
