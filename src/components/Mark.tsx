import Box from '@mui/material/Box';

/** The word mark: "clean" in Outfit 300, "tape" in 600 (look-and-feel.md, Shapes). */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <Box component="span" sx={{ fontSize: size, color: 'text.primary', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
      <Box component="span" sx={{ fontWeight: 300 }}>clean</Box>
      <Box component="span" sx={{ fontWeight: 600 }}>tape</Box>
    </Box>
  );
}
