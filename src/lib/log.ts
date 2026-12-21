// Biblioteka narzędziowa do debugowania i logowania w trybie deweloperskim.
declare const __DEV__: boolean | undefined;
const DEV = typeof __DEV__ !== 'undefined' && __DEV__;

// Wyświetla ostrzeżenie na konsoli tylko w środowisku deweloperskim.
export function logWarn(context: string, detail?: unknown): void {
  if (DEV) console.warn(context, detail);
}

// Wyświetla błąd na konsoli wyłącznie podczas pracy w trybie deweloperskim.
export function logError(context: string, detail?: unknown): void {
  if (DEV) console.error(context, detail);
}
