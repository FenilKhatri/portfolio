/** Relative luminance of a 6-digit hex colour (WCAG formula). */
function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The colour a logo takes on hover: its brand colour, or the page's light tone if the brand colour is near-black. */
export function hoverColor(hex: string): string {
  return luminance(hex) < 0.02 ? "#f2efea" : `#${hex}`;
}
