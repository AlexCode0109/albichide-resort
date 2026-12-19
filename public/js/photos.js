// Dimensions of the full-size local originals used for responsive image selection.
export function photoSize(src) {
  if (src.startsWith("assets/room-views/")) return { width: 1104, height: 672 };
  if (src === "assets/map-reception.jpg") return { width: 1330, height: 887 };
  return { width: 1536, height: 1024 };
}

// Only these locally bundled photos have 480 and 960 px derivatives.
export function photoSources(src, sizes) {
  if (!/^assets\/(?:menu\/[a-z-]+|room-views\/(?:single|double|family|company)-(?:ac|fan)|pool|map-(?:reception|restaurant|bar|shop))\.jpg$/.test(src)) return "";
  const base = src.slice(0, -4);
  const { width } = photoSize(src);
  return ` srcset="${base}-480.jpg 480w, ${base}-960.jpg 960w, ${src} ${width}w" sizes="${sizes}"`;
}
