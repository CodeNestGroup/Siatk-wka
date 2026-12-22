// Wspólne opcje stosów ze szczegółami (mecz, ogłoszenie): bez nagłówka, wjazd z prawej, cofanie gestem.
import type { NativeStackNavigationOptions } from 'expo-router';

export const DETAIL_STACK_OPTIONS: NativeStackNavigationOptions = {
  headerShown: false,
  animation: 'slide_from_right',
  gestureEnabled: true,
  gestureDirection: 'horizontal',
  animationDuration: 320,
};
