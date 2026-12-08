/**
 * POST /api/auth/wyloguj — wylogowanie (nowa wersja appki)
 *
 * Co to jest: kasuje ciasteczko sesji `vm_sesja`.
 * Robi: zawsze 200 { ok: true }, także gdy sesji już nie było.
 * Używany przez: components/vm/use-sesja.ts (menu konta → „Wyloguj się”).
 * Uwagi: tylko POST — wylogowanie przez GET dałoby się wywołać zwykłym linkiem/obrazkiem z innej strony.
 */
import { NextResponse } from "next/server"
import { usunSesje } from "@/lib/sesja"

export async function POST() {
  await usunSesje()
  return NextResponse.json({ ok: true })
}
