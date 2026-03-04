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
