/**
 * Tło logowania: animowane zdjęcie hali + hasło obok formularza
 *
 * Co to jest: pełnoszerokie tło ekranu logowania — zdjęcie hali siatkarskiej
 * (public/img/hala-noc-logowanie.webp, 1536×1024, ~180 KB, wygenerowane w ChatGPT; nowa nazwa pliku,
 * żeby Service Worker nie podał starego zdjęcia z pamięci) przyciemnione granatem z palety, ożywione samym CSS:
 * bardzo powolny najazd kamery, kołyszące się snopy światła z reflektorów i unoszący się kurz.
 * Obok karty logowania sam napis „Do zobaczenia na boisku.” (bez podpisów — tak chciał Mateusz).
 * Zamiast kropki na końcu hasła jest mała piłka siatkowa (PilkaSiatkowa, .glog-kropka) — od niej
 *   po zalogowaniu „rozlewa się” nakładka wczytywania (app/logowanie/page.tsx).
 * Eksportuje: TloLogowania() — warstwa tła (wkładana do .glog), HasloLogowania() — tekst
 * po prawej stronie formularza.
 * Używany przez: app/logowanie/page.tsx.
 * Uwagi:
 * - Wcześniej w tle grał film z Gemini (4 MB). Miał błędy (od ~5,3 s wyginała się siatka), więc grał
 *   4,8 s, stawał i się rozmywał — wyglądało to jak zawieszony film, a pilnowanie zatrzymania co klatkę
 *   raz zapętliło przewijanie na 100% CPU. Teraz nic nie jest dociągane ani pilnowane w JS.
 * - Animujemy tylko transform/opacity (karta graficzna, bez przerysowywania strony); rozmycie snopów
 *   jest stałe, więc liczy się raz. Przy „ogranicz ruch” animacje są wyłączone (zostaje zdjęcie).
 * - Snopy (.glog-snop-1…4) mają pozycje pod 4 lampy z tego zdjęcia — po podmianie zdjęcia trzeba je przestawić.
 *   Zdjęcie i snopy są w dwóch scenach .glog-scena o proporcjach zdjęcia, kadrowanych jak cover,
 *   więc snopy trafiają w lampy na każdym ekranie (telefon pionowo, szeroki monitor).
 * - Style: .glog* w app/nowy-wyglad.css.
 */
import { PilkaSiatkowa } from "@/components/vm/pilka-siatkowa"

export function TloLogowania() {
  return (
    <div className="glog-tlo" aria-hidden="true">
      <div className="glog-scena">
        {/* eslint-disable-next-line @next/next/no-img-element -- dekoracja w tle, stały plik z public */}
        <img className="glog-hala" src="/img/hala-noc-logowanie.webp" alt="" fetchPriority="high" decoding="async" />
      </div>
      <div className="glog-scena glog-swiatla">
        <span className="glog-snop glog-snop-1" />
        <span className="glog-snop glog-snop-2" />
        <span className="glog-snop glog-snop-3" />
        <span className="glog-snop glog-snop-4" />
      </div>
      <span className="glog-kurz" />
    </div>
  )
}

export function HasloLogowania() {
  return (
    <div className="glog-haslo">
      <h2 className="glog-h">Do zobaczenia<br />na boisku<PilkaSiatkowa className="glog-kropka" /></h2>
    </div>
  )
}
