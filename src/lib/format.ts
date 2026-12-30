/**
 * Formatage des montants en cents vers le format québécois : "1 448,51 $"
 */
export function formatCents(cents: number): string {
  const isNegative = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const remCents = abs % 100;

  const intStr = dollars
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  const decStr = remCents.toString().padStart(2, "0");

  return `${isNegative ? "-" : ""}${intStr},${decStr}\u00A0$`;
}

export function formatTime24(time: string): string {
  return time;
}
