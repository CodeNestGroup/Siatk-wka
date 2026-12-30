/**
 * Zgoda z tłumaczem przeglądarki
 *
 * Co to jest: plik startowy Next.js, uruchamiany w przeglądarce, zanim ekran zacznie reagować na kliknięcia.
 * Robi: React może dalej zmieniać ekran, gdy tłumacz (Chrome, Safari) wyjął ze strony tekst, który React pamięta.
 * Używany przez: Next.js automatycznie, na każdym ekranie.
 * Uwagi: bez tego osoba czytająca appkę np. po ukraińsku po zwykłym kliknięciu widziała „Nie udało się wczytać
 * ekranu”. To znane ograniczenie Reacta: https://github.com/facebook/react/issues/11538.
 */
const usun = Node.prototype.removeChild
const wstaw = Node.prototype.insertBefore

// Tekstu, który wyjął tłumacz, już tu nie ma, więc nie ma czego usuwać.
Node.prototype.removeChild = function <T extends Node>(this: Node, element: T): T {
  return element.parentNode === this ? (usun.call(this, element) as T) : element
}

// Gdy zniknął tekst, przed którym miał stanąć nowy element, element trafia na koniec.
Node.prototype.insertBefore = function <T extends Node>(this: Node, nowy: T, przed: Node | null): T {
  return wstaw.call(this, nowy, przed?.parentNode === this ? przed : null) as T
}
