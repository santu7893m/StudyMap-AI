const MIN_ATLAS_WIDTH = 360;

export function resizedAtlasWidth(key: string, current: number, viewport: number) {
  const maxWidth = Math.max(MIN_ATLAS_WIDTH, Math.round(viewport * 0.7));
  let nextWidth: number;
  if (key === "ArrowLeft") nextWidth = current + 24;
  else if (key === "ArrowRight") nextWidth = current - 24;
  else if (key === "Home") nextWidth = MIN_ATLAS_WIDTH;
  else if (key === "End") nextWidth = maxWidth;
  else return null;
  return Math.max(MIN_ATLAS_WIDTH, Math.min(maxWidth, nextWidth));
}
