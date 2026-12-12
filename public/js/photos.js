// Reserved filenames have smaller derivatives. Other assets keep the supplied original.
export function photoSources(src, sizes) {
  if (!/^assets\/(?:menu\/[a-z-]+|room-views\/(?:single|double|family|company)-(?:ac|fan)|pool|map-(?:reception|restaurant|bar|shop))\.jpg$/.test(src)) return "";
  const base = src.slice(0, -4);
  return ` srcset="${base}-480.jpg 480w, ${base}-960.jpg 960w, ${src} 1536w" sizes="${sizes}"`;
}
