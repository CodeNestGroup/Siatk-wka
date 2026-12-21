// Logi tylko w trybie deweloperskim. W buildzie release React Native dalej pisze console.*
// do logcat (czytelne przez adb), więc żadne szczegóły błędów nie mogą tam trafiać.
declare const __DEV__: boolean | undefined;
const DEV = typeof __DEV__ !== 'undefined' && __DEV__;

export function logWarn(context: string, detail?: unknown): void {
  if (DEV) console.warn(context, detail);
}

export function logError(context: string, detail?: unknown): void {
  if (DEV) console.error(context, detail);
}
