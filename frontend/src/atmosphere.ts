import { useEffect, useState, type CSSProperties } from "react";

// Prefer the dominant family of mid-tone colors over borders and lettering.
function sample(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(image, 0, 0, 32, 32);
  const pixels = ctx.getImageData(0, 0, 32, 32).data;
  const bins = Array.from({ length: 12 }, () => ({
    weight: 0,
    r: 0,
    g: 0,
    b: 0,
  }));
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    const high = Math.max(r, g, b),
      low = Math.min(r, g, b),
      delta = high - low;
    if (delta < 16 || high < 35 || low > 225) continue;
    const hue =
      high === r
        ? (g - b) / delta
        : high === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta;
    const bin = bins[(Math.round(hue * 2) + 12) % 12];
    const weight = delta * (1 - Math.abs(high + low - 255) / 320);
    bin.r += r * weight;
    bin.g += g * weight;
    bin.b += b * weight;
    bin.weight += weight;
  }
  const best = bins.reduce((a, b) => (a.weight > b.weight ? a : b));
  if (best.weight < 420) return "rgb(93 99 112)";
  const peak = Math.max(best.r, best.g, best.b);
  const channels = [best.r, best.g, best.b].map((n) =>
    Math.round(16 + (139 * n) / peak),
  );
  return "rgb(" + channels.join(" ") + ")";
}

export function useAtmosphere(cover?: string) {
  const [sampled, setSampled] = useState<{ cover: string; color: string }>();
  useEffect(() => {
    if (!cover) {
      setSampled(undefined);
      return;
    }
    const image = new Image();
    image.onload = () => {
      try {
        const color = sample(image);
        if (color) setSampled({ cover, color });
      } catch {
        // A failed canvas read leaves the category color in place.
      }
    };
    image.src = cover;
    return () => {
      image.onload = null;
    };
  }, [cover]);
  if (sampled && sampled.cover === cover)
    return { "--atmosphere": sampled.color } as CSSProperties;
}
