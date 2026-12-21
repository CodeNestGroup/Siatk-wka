// Komponent renderuje SVG przedstawiające puste pudełko z liniami perspektywy.
import Svg, { Path } from 'react-native-svg';
import type { Palette } from '@/constants/app-theme';

// Główny komponent funkcyjny przyjmujący paletę kolorów jako prop.
export default function EmptyBox({ c }: { c: Palette }) {
  return (
    <Svg width={150} height={94} viewBox="0 0 372 232" accessibilityElementsHidden>
      <Path d="M132 8.5L365.8 143.5L237.2 217.8L3.4 82.8Z" fill={c.sunken} />
      <Path d="M3.4 82.8L237.2 217.8L237.2 225.9L3.4 90.9Z" fill={c.lineStrong} />
      <Path d="M365.8 143.5L237.2 217.8L237.2 225.9L365.8 151.6Z" fill={c.lineStrong} />
      <Path
        d="M132 22L342.4 143.5L237.2 204.3L26.8 82.8Z"
        fill="none"
        stroke={c.ink3}
        strokeOpacity={0.5}
        strokeWidth={2}
        strokeDasharray="6 5"
      />
      <Path d="M237.2 82.8L132 143.5" fill="none" stroke={c.ink3} strokeOpacity={0.5} strokeWidth={2} />
      <Path
        d="M244.2 78.7L244.2 45.9M125 147.6L125 114.7M244.2 45.9L125 114.7"
        fill="none"
        stroke={c.ink3}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </Svg>
  );
}
