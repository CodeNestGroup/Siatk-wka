/**
 * Skrypt motywu (jasny / ciemny / według systemu) — uruchamiany przed pierwszym malowaniem
 *
 * Co to jest: krótki skrypt wstrzykiwany w <head> przez app/layout.tsx. Czyta wybór motywu
 * z localStorage i ustawia na <html> atrybut `data-motyw` ("light" albo "dark"), od którego
 * zależą tokeny w app/nowy-wyglad.css. Bez zapisanego wyboru obowiązuje motyw systemu —
 * wcześniej domyślny był jasny, więc ekrany gościa świeciły w nocy mimo ciemnego systemu.
 * Eksportuje: KLUCZ_MOTYWU (klucz w localStorage), SKRYPT_MOTYWU (treść skryptu jako tekst).
 * Używany przez: app/layout.tsx (wstrzyknięcie), components/vm/use-motyw.ts (zmiana motywu).
 * Uwagi: bez skryptu w <head> strona najpierw mignęłaby jasnym motywem, a dopiero po
 * załadowaniu Reacta przełączyła się na ciemny. Wybór motywu to wygoda jednej przeglądarki,
 * więc trzymamy go w localStorage, a nie w bazie. Plik bez "use client", bo importuje go
 * serwerowy layout.
 */

export const KLUCZ_MOTYWU = "vm_motyw"

export const SKRYPT_MOTYWU = `(function(){try{var p=localStorage.getItem("${KLUCZ_MOTYWU}")||"system";var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-motyw",d?"dark":"light")}catch(e){document.documentElement.setAttribute("data-motyw","light")}})()`
