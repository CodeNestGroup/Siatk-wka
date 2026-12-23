/**
 * Świeże dane ekranu po udanym zapisie w panelu admina
 *
 * Co to jest: odczyt danych do odpowiedzi API, który nie zamienia udanego zapisu w błąd.
 * Eksportuje: swiezeDane(pobierz) — dane albo undefined, gdy odczyt się nie udał.
 * Używany przez: app/api/admin/{mecze,finanse,ogloszenia,sezon,zawodnicy}/wspolne.ts.
 * Uwagi: zapis jest już wtedy zatwierdzony. Wcześniej błąd samego odczytu dawał „Spróbuj ponownie”,
 *   a ponowienie dodawało drugi wydatek albo drugi mecz. Ekran bez danych odświeża się przez router.refresh().
 */
export async function swiezeDane<T>(pobierz: () => Promise<T>): Promise<T | undefined> {
  try {
    return await pobierz()
  } catch (e) {
    console.error("[admin/swieze-dane]", e instanceof Error ? e.message : e)
    return undefined
  }
}
