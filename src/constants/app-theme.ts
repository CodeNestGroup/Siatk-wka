// Definicje stałych tematycznych dla aplikacji ESCO VolleyManager.
export const brand = {
  primary: '#2442D6',
  primaryPressed: '#1B34B3',
  accent: '#FFD12A',
  success: '#15803D',
  danger: '#DC2626',
  ticketFrom: '#16224A',
  ticketTo: '#0D1633',
  ticketBase: '#0D1633',
  ticketInk: '#FFFFFF',
  ticketInk2: '#93A9E8',
  ticketLabel: '#7C93FF',
  ticketMuted: '#5D7099',
  ticketGradient: ['#0B1120', '#121B33', '#16204A'] as const,
  ticketAccent: '#FFD23F',
  ticketPrice: '#00E0A2',
  onPrimary: '#FFFFFF',
  reserve: '#8B5CF6',
  you: '#4DB58B',
  youEdge: '#2B7F5E',
};

// Paleta kolorów ciemnego motywu interfejsu użytkownika.
export const dark = {
  bg: '#0A0F24', bg2: '#162047', card: '#0A0F24', card2: '#162047',
  ink: '#EEF1FF', ink2: '#B4BDE3', ink3: '#8F99C6',
  line: '#212B59',
  priInk: '#FFD12A', amberInk: '#FFD12A', greenInk: '#4ADE80', redInk: '#F87171',
  tintB: '#1C2654', tintA: 'rgba(255,209,42,0.14)',
  tintG: 'rgba(74,222,128,0.12)', tintR: 'rgba(248,113,113,0.09)',
  chip: '#1C2654',
  lineStrong: '#2F3B70',
  accent: '#FFD12A',
  accentPressed: '#FFE066',
  onAccent: '#0A0F24',
  sunken: '#1C2654',
  field: '#6370AE',
  selected: '#202539',
  wordmark: '#FFFFFF',
  wordmarkShine: '#7FB2FF',
  courtTop: '#1A2452',
  courtFront: '#121A3E',
  courtRight: '#0D1433',
  courtA: '#3A59F5',
  courtB: '#2643D6',
  netPost: '#DCE3FF',
  netMesh: 'rgba(255,255,255,0.35)',
  courtGlow: 'rgba(77,107,255,0.12)',
  reserveSolid: '#A78BFA',
  reserveDeep: '#7C3AED',
  reserveInk: '#DDD3FE',
  reserveTint: 'rgba(167,139,250,0.15)',
  reserveEdge: '#7C3AED',
  veil: 'rgba(10,15,36,0.6)',
  glow: 'rgba(77,107,255,0.26)',
  tooltipBg: '#F2F4FF',
  tooltipFg: '#0E1433',
};

// Paleta kolorów jasnego motywu interfejsu użytkownika.
export const light = {
  bg: '#FFFFFF', bg2: '#F7F8FD', card: '#FFFFFF', card2: '#F7F8FD',
  ink: '#0E1433', ink2: '#4A5276', ink3: '#5E6689',
  line: '#E2E6F3',
  priInk: '#2442D6', amberInk: '#B45309', greenInk: '#15803D', redInk: '#DC2626',
  tintB: '#E9EDFB', tintA: '#FEF5E1', tintG: 'rgba(21,128,61,0.10)', tintR: 'rgba(220,38,38,0.09)',
  chip: '#E9EDFB',
  lineStrong: '#CCD3EA',
  accent: '#2442D6',
  accentPressed: '#1B34B3',
  onAccent: '#FFFFFF',
  sunken: '#E9EDFB',
  field: '#7F88AE',
  selected: '#F2F4FD',
  wordmark: '#005189',
  wordmarkShine: '#FFFFFF',
  courtTop: '#E4EAFB',
  courtFront: '#C9D3F1',
  courtRight: '#B4C2EC',
  courtA: '#2B49DC',
  courtB: '#1D36B8',
  netPost: '#0E1433',
  netMesh: 'rgba(14,20,51,0.35)',
  courtGlow: 'rgba(36,66,214,0.06)',
  reserveSolid: '#8B5CF6',
  reserveDeep: '#6D28D9',
  reserveInk: '#5B21B6',
  reserveTint: '#F3EEFF',
  reserveEdge: '#6D28D9',
  veil: 'rgba(242,244,251,0.6)',
  glow: 'rgba(36,66,214,0.13)',
  tooltipBg: '#0E1433',
  tooltipFg: '#FFFFFF',
};

// Zdefiniowane promienie zaokrąglenia rogów dla różnych elementów UI.
export const radius = { pill: 999, xs: 8, sm: 10, md: 12, lg: 14, xl: 24, ticket: 24, dot: 3, tag: 6 };
// Standardowe odstępy i marginesy używane w układzie aplikacji.
export const space  = { screen: 16, gap: 12, cardPad: 16, rowPad: 12, xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

// Funkcja generująca konfigurację cieni zależną od motywu.
export const shadow = (isDark: boolean) => ({
  card:    { shadowColor: '#14205E', shadowOffset: { width: 0, height: 2 }, shadowOpacity: isDark ? 0.3 : 0.06, shadowRadius: 8, elevation: 1 },
  ticket:  { shadowColor: '#060C1C', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.5, shadowRadius: 28, elevation: 8 },
  primary: { shadowColor: brand.primary, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 6 },
  sheet:   { shadowColor: '#14205E', shadowOffset: { width: 0, height: 20 }, shadowOpacity: isDark ? 0.6 : 0.22, shadowRadius: 30, elevation: 12 },
});

// Typ reprezentujący pełną paletę kolorów dostępną w aplikacji.
export type Palette = typeof dark;
// Zwraca odpowiednią paletę kolorów na podstawie trybu jasnego lub ciemnego.
export const paletteFor = (isDark: boolean): Palette => (isDark ? dark : light);
// Minimalny dopuszczalny rozmiar obszaru dotyku dla elementów interaktywnych.
export const touch = { min: 44 };
// Konfiguracja parametrów animacji i przejść między widokami.
export const motion = { enter: 280, enterMin: 240, enterMax: 320, stagger: 40, maxStaggerItems: 5, switchView: 280, pressScale: 0.98, pressDuration: 120, toast: 250, fade: 150, maxDuration: 1000 };

// Nazwy czcionek systemowych używanych w komponentach aplikacji.
export const fonts = {
  sans: 'Inter-Regular',
  sansMedium: 'Inter-Medium',
  sansSemiBold: 'Inter-SemiBold',
  sansBold: 'Inter-Bold',
  display: 'InstrumentSans-Regular',
  displayMedium: 'InstrumentSans-Medium',
  displaySemiBold: 'InstrumentSans-SemiBold',
};

// Standardowe rozmiary czcionek dla różnych typów tekstu w interfejsie.
export const fontSize = { micro: 11, caption: 12, small: 13, body: 14, button: 15, bodyLg: 16, lead: 17, number: 18, numberLg: 20, title: 29 };
