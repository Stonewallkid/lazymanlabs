// Phones short of memory wipe the graphics chip, and any canvas kept there goes blank with it: targets vanish, gliders and balloons turn black.
// This asks for a canvas to be kept in ordinary memory, so the picture is still there to send again. Use it for every canvas that becomes a texture.
export const KEEP = { willReadFrequently: true };
