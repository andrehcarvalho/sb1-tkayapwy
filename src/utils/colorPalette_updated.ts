export const PROFESSIONAL_COLORS = [
  '#E0F7FA', // Light Cyan
  '#E8F5E9', // Light Green
  '#FFF3E0', // Light Orange
  '#F3E5F5', // Light Purple
  '#FCE4EC', // Light Pink
  '#E1F5FE', // Light Blue
  '#FBE9E7', // Light Red (Peach)
  '#F1F8E9', // Lighter Green
  '#FFFDE7', // Light Yellow
  '#ECEFF1', // Light Grey
];

/**
 * Get a random professional color (legacy function - may return duplicates)
 * @deprecated Use getAvailableProfessionalColor instead
 */
export const getRandomProfessionalColor = () => {
  const randomIndex = Math.floor(Math.random() * PROFESSIONAL_COLORS.length);
  return PROFESSIONAL_COLORS[randomIndex];
};

/**
 * Get an available professional color that is not currently in use
 * @param usedColors - Array of colors currently in use by other staff members
 * @returns A color that is not in use, or a random color if all are used
 */
export const getAvailableProfessionalColor = (usedColors: string[]): string => {
  // Normalize used colors to uppercase for comparison
  const normalizedUsedColors = usedColors.map(c => c?.toUpperCase()).filter(Boolean);
  
  // Filter out colors that are already in use
  const availableColors = PROFESSIONAL_COLORS.filter(color => 
    !normalizedUsedColors.includes(color.toUpperCase())
  );
  
  // If we have available colors, pick one randomly
  if (availableColors.length > 0) {
    const randomIndex = Math.floor(Math.random() * availableColors.length);
    return availableColors[randomIndex];
  }
  
  // If all colors are in use (more than 10 staff members), 
  // return a random color (least used approach)
  return getRandomProfessionalColor();
};

/**
 * Get color distribution statistics
 * @param usedColors - Array of colors currently in use
 * @returns Object with available and used colors count
 */
export const getColorStats = (usedColors: string[]) => {
  const normalizedUsedColors = usedColors.map(c => c?.toUpperCase()).filter(Boolean);
  const uniqueUsedColors = [...new Set(normalizedUsedColors)];

  return {
    totalColors: PROFESSIONAL_COLORS.length,
    usedColors: uniqueUsedColors.length,
    availableColors: PROFESSIONAL_COLORS.length - uniqueUsedColors.length,
    hasAvailable: uniqueUsedColors.length < PROFESSIONAL_COLORS.length
  };
};

/**
 * Converts hex color to RGB components
 * @param hex - Hex color string (with or without #)
 * @returns Object with r, g, b values (0-255)
 */
const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const cleanHex = hex.replace('#', '');

  if (cleanHex.length !== 6) {
    return null;
  }

  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);

  return { r, g, b };
};

/**
 * Converts RGB components to hex color
 * @param r - Red value (0-255)
 * @param g - Green value (0-255)
 * @param b - Blue value (0-255)
 * @returns Hex color string with #
 */
const rgbToHex = (r: number, g: number, b: number): string => {
  const toHex = (n: number) => {
    const hex = Math.round(Math.max(0, Math.min(255, n))).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

/**
 * Converts RGB to HSL color space
 * @param r - Red value (0-255)
 * @param g - Green value (0-255)
 * @param b - Blue value (0-255)
 * @returns Object with h (0-360), s (0-100), l (0-100)
 */
const rgbToHsl = (r: number, g: number, b: number): { h: number; s: number; l: number } => {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
};

/**
 * Converts HSL to RGB color space
 * @param h - Hue (0-360)
 * @param s - Saturation (0-100)
 * @param l - Lightness (0-100)
 * @returns Object with r, g, b values (0-255)
 */
const hslToRgb = (h: number, s: number, l: number): { r: number; g: number; b: number } => {
  h /= 360;
  s /= 100;
  l /= 100;

  let r, g, b;

  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;

    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
};

/**
 * Darkens a hex color by reducing lightness in HSL color space
 * This maintains the color's hue and saturation, creating a richer darker version
 * @param hexColor - Hex color string (with or without #)
 * @param percentage - Percentage to darken (0-100). 50 = 50% darker
 * @returns Darkened hex color string with #
 *
 * @example
 * darkenColor('#E0F7FA', 40) // Returns a 40% darker version maintaining vibrancy
 * darkenColor('E0F7FA', 40)  // Also accepts without #
 */
export const darkenColor = (hexColor: string, percentage: number): string => {
  const rgb = hexToRgb(hexColor);

  if (!rgb) {
    return hexColor;
  }

  // Convert to HSL
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  // Reduce lightness by the percentage
  // If lightness is 90 and percentage is 50, new lightness = 90 * (1 - 0.5) = 45
  hsl.l = Math.max(0, hsl.l * (1 - percentage / 100));

  // Convert back to RGB
  const newRgb = hslToRgb(hsl.h, hsl.s, hsl.l);

  return rgbToHex(newRgb.r, newRgb.g, newRgb.b);
};

/**
 * Determines if a background color needs light or dark text for optimal contrast
 * @param bgColor - Background hex color (with or without #)
 * @returns 'light' for white/light text, 'dark' for black/dark text
 *
 * Uses relative luminance formula: https://www.w3.org/TR/WCAG20/#relativeluminancedef
 */
export const getContrastTextColor = (bgColor: string): 'light' | 'dark' => {
  const rgb = hexToRgb(bgColor);

  if (!rgb) {
    return 'dark';
  }

  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;

  return luminance > 0.5 ? 'dark' : 'light';
};
