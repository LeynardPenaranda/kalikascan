// utils/formatCount.ts
export function formatCount(n?: number | null) {
  const num = typeof n === "number" ? n : 0;

  if (num < 1000) return String(num);

  if (num < 1_000_000) {
    const v = num / 1000;
    const rounded = Math.round(v * 10) / 10; // 1 decimal
    return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}k`;
  }

  if (num < 1_000_000_000) {
    const v = num / 1_000_000;
    const rounded = Math.round(v * 10) / 10;
    return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}M`;
  }

  const v = num / 1_000_000_000;
  const rounded = Math.round(v * 10) / 10;
  return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}B`;
}
