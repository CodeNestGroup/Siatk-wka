/**
 * /settings — przekierowanie ze starej appki na /ustawienia
 *
 * Co to jest: stary adres ekranu sprzed nowego wyglądu. Zostaje, żeby zakładki, skróty PWA
 * i linki w starych powiadomieniach dalej prowadziły we właściwe miejsce.
 */
import { redirect } from "next/navigation"

export default function StaryUstawienia() {
  redirect("/ustawienia")
}
