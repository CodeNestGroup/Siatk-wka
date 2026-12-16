/**
 * O aplikacji (/o-aplikacji) — publiczna strona promocyjna ESCO VolleyManager
 *
 * Co to jest: strona sprzedażowa dla organizatorów amatorskiej siatkówki (też szkół, uczelni
 *   i drużyn). Plan i decyzje: docs/strona-dla-gosci/plan.md.
 * Robi: bez sesji, ciasteczek i bazy — Next generuje ją statycznie. Gość trafia tu z „/” (app/page.tsx).
 * Używany przez: app/page.tsx (przekierowanie gości).
 * Uwagi:
 * - Mało tekstu, dużo prawdziwej appki (prośba Mateusza): zrzuty z działającej appki
 *   (public/img/oferta) i prawdziwy bilet z pulpitu do klikania (components/vm/oferta/pokaz-zapisu.tsx).
 * - Otwarcie z 3D: sekcja [data-otwarcie] z przyklejonym ekranem; boisko 3D wypełnia się koszulkami w rytm
 *   przewijania i ląduje w ekranie telefonu ([data-otwarcie-ekran]). Kontrakt progów: efekty-strony.tsx.
 * - Piłka 3D (components/vm/oferta/pilka-lot.tsx) leci przez przystanki [data-pilka]: start → … → cel,
 *   za treścią, a przed tłem sekcji. W „start” i „cel” są statyczne obrazy piłki (.of-pilka-poster)
 *   na telefon, „ogranicz ruch” i brak WebGL; gdy scena narysuje pierwszą klatkę, CSS je wygasza.
 * - Formularz jest wyłączony: zaplecze i dokumenty prawne (administrator danych, polityka prywatności)
 *   dopiero powstaną. Na razie strona służy do podglądu.
 * - Obietnice sprawdzone w kodzie: wypis ze składu do 3 h przed meczem (lib/wypisy.ts), push przy
 *   awansie z rezerwy (lib/mecze.ts) i przy nowym meczu (lib/admin-mecze.ts), akceptacja nowych kont.
 * - Style w app/o-aplikacji/oferta.css (zawężone do .of), żeby nie obciążać ekranów appki.
 */
import type { Metadata } from "next"
import Link from "next/link"
import { EscoLogo } from "@/components/vm/esco-logo"
import { Telefon } from "@/components/vm/oferta/telefon"
import { PokazZapisu } from "@/components/vm/oferta/pokaz-zapisu"
import { GaleriaAplikacji } from "@/components/vm/oferta/galeria-aplikacji"
import { PokazFinansow } from "@/components/vm/oferta/pokaz-finansow"
import { EfektyStrony } from "@/components/vm/oferta/efekty-strony"
import { PilkaLot } from "@/components/vm/oferta/pilka-lot"
import "./oferta.css"

export const metadata: Metadata = {
  title: "Zapisy i składki na siatkówkę | ESCO VolleyManager",
  description: "Zapisy na mecze, rezerwa i składki dla grup siatkarskich. Zawodnicy zapisują się sami, a Ty widzisz, kto gra i kto zapłacił.",
}

function Poster({ duzy }: { duzy?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe warianty WebP
    <img
      className="of-pilka-poster"
      src="/img/pilka-esco-480.webp"
      srcSet="/img/pilka-esco-480.webp 480w, /img/pilka-esco-960.webp 960w"
      sizes={duzy ? "(min-width: 960px) 300px, 140px" : "150px"}
      width={480}
      height={480}
      alt=""
      loading={duzy ? "eager" : "lazy"}
      decoding="async"
    />
  )
}

const DLA_ORGANIZATORA = [
  { t: "Mecze na cały miesiąc", o: "Szablon i powtarzanie. Kilka piątków dodajesz naraz." },
  { t: "Rezerwa bez pilnowania", o: "Zwolnione miejsce zajmuje pierwsza osoba z kolejki." },
  { t: "Tylko Wasi ludzie", o: "Nowe konto czeka na Twoją akceptację." },
  { t: "Sezon w liczbach", o: "Frekwencja, ranking i głosowanie na MVP." },
]

const PYTANIA = [
  { p: "Czy każdy musi instalować aplikację?", o: "Nie. Działa w przeglądarce. Można ją też zainstalować na Androidzie albo dodać do ekranu iPhone’a." },
  { p: "Do kiedy można się wypisać?", o: "Ze składu do 3 godzin przed meczem, z rezerwy do jego rozpoczęcia." },
  { p: "Czy aplikacja pobiera pieniądze z karty?", o: "Nie. Składki idą gotówką, przelewem albo BLIK-iem, a organizator oznacza je w panelu." },
  { p: "Kiedy VolleyManager się nie sprawdzi?", o: "Gdy prowadzicie ligę z wynikami setów albo gracie raz na kilka miesięcy w stałym składzie." },
  { p: "Czy nasze dane są bezpieczne?", o: "Hasła są zaszyfrowane, logowanie ma limit prób, a nowe konta zatwierdza organizator." },
  { p: "Ile to kosztuje?", o: "Zależy od wielkości grupy. Napisz do nas, przygotujemy wycenę." },
]

export default function OAplikacji() {
  return (
    <div className="of">
      <a className="of-skip" href="#tresc">Przejdź do treści</a>

      <header className="of-pasek">
        <Link href="/o-aplikacji" className="of-marka" aria-label="ESCO VolleyManager, początek strony">
          <span className="of-marka-esco"><EscoLogo /></span>
          <span className="of-marka-vm">Volley<b>Manager</b></span>
        </Link>
        <nav className="of-nav" aria-label="Sekcje strony">
          <a href="#sprawdz">Jak to działa</a>
          <a href="#aplikacja">Aplikacja</a>
          <a href="#finanse">Składki</a>
          <a href="#pytania">Pytania</a>
        </nav>
        <div className="of-pasek-akcje">
          <Link href="/logowanie" className="of-lnk">Zaloguj się</Link>
          <a href="#kontakt" className="of-btn of-btn-maly">Zapytaj o cenę</a>
        </div>
      </header>

      <main id="tresc">
        {/* Otwarcie: na komputerze z 3D (html[data-otw3d], ustawia PilkaLot) to wysoka sekcja z przyklejonym
            ekranem — przewijanie zapełnia boisko 3D koszulkami (scena w components/vm/oferta/), licznik i napisy
            liczy EfektyStrony z tych samych progów. Bez 3D (telefon, „ogranicz ruch”) to zwykłe hero z telefonem. */}
        <section className="of-otwarcie" id="start" data-otwarcie>
          <div className="of-otw-scena">
            <div className="of-hero-tekst of-otw-a">
              <h1 className="of-h1">Skład na piątek zbiera się sam.</h1>
              <p className="of-lead">Zapisy, rezerwa i składki dla Twojej grupy siatkarskiej. Bez list na Messengerze.</p>
              <div className="of-hero-cta">
                <a href="#kontakt" className="of-btn">Zapytaj o cenę</a>
                <a href="#sprawdz" className="of-lnk">Zobacz, jak to działa</a>
              </div>
              <p className="of-hero-maly">Przeglądarka, Android i iPhone.</p>
              <p className="of-otw-wskazowka">Przewiń, a skład zacznie się zbierać.</p>
            </div>
            <div className="of-otw-b" aria-hidden="true">
              <p className="of-otw-etyk">Zapisani na piątek</p>
              <p className="of-otw-licznik"><b data-otw-licznik>0</b><span>/12</span></p>
              <p className="of-otw-podpis" data-otw-podpis>Zawodnicy zapisują się sami.</p>
            </div>
            <div className="of-otw-c">
              <h2 className="of-h2">Tak to widzi każdy zawodnik.</h2>
              <p className="of-pod">Zapis, rezerwa i przypomnienie w jednym telefonie.</p>
              <a href="#sprawdz" className="of-lnk of-otw-dalej">Sprawdź sam</a>
            </div>
            <div className="of-otw-boisko" data-otw-boisko aria-hidden="true" />
            <div className="of-hero-scena">
              <div className="of-pilka-stacja of-pilka-start" data-pilka="start" data-pilka-obrot="-14,32">
                <Poster duzy />
              </div>
              <Telefon className="of-hero-tel">
                <div className="of-otw-ekran" data-otwarcie-ekran>
                  {/* eslint-disable-next-line @next/next/no-img-element -- zrzut appki, gotowy WebP */}
                  <img src="/img/oferta/bilet-boisko.webp" alt="Ekran appki: najbliższy mecz z boiskiem i wolnymi miejscami" width={720} height={1464} fetchPriority="high" />
                </div>
              </Telefon>
            </div>
          </div>
        </section>

        <section className="of-sekcja of-ciemna" id="sprawdz">
          <div className="of-wnetrze">
            <div className="of-naglowek">
              <div>
                <h2 className="of-h2">Sprawdź sam.</h2>
                <p className="of-pod">To prawdziwy bilet z aplikacji. Zapisz się na piątek.</p>
              </div>
              <div className="of-pilka-stacja of-pilka-mala" data-pilka="sprawdz" data-pilka-obrot="20,120" aria-hidden="true" />
            </div>
            <PokazZapisu />
          </div>
        </section>

        <section className="of-sekcja" id="aplikacja">
          <div className="of-wnetrze">
            <div className="of-naglowek">
              <div>
                <h2 className="of-h2">Wszystko w telefonie zawodnika.</h2>
                <p className="of-pod">Prawdziwe ekrany aplikacji. Kliknij, żeby przełączyć.</p>
              </div>
            </div>
            <GaleriaAplikacji />
            <div className="of-pilka-stacja of-pilka-mala of-pilka-gal" data-pilka="aplikacja" data-pilka-obrot="-8,220" aria-hidden="true" />
          </div>
        </section>

        <section className="of-sekcja of-biala" id="finanse">
          <div className="of-wnetrze of-fin-uklad">
            <div>
              <h2 className="of-h2">Wiesz, kto zapłacił.</h2>
              <p className="of-pod">Gotówkę oznaczasz jednym kliknięciem. Każdy widzi swoje wpłaty i depozyt.</p>
              <div className="of-pilka-stacja of-pilka-mala of-pilka-fin" data-pilka="finanse" data-pilka-obrot="30,300" aria-hidden="true" />
            </div>
            <PokazFinansow />
          </div>
        </section>

        <section className="of-sekcja" id="organizator">
          <div className="of-wnetrze">
            <div className="of-naglowek">
              <div>
                <h2 className="of-h2">Dla każdego, kto gra regularnie.</h2>
                <p className="of-pod">Grupy znajomych, drużyny amatorskie, sekcje szkolne i uczelniane.</p>
              </div>
              <div className="of-pilka-stacja of-pilka-mala" data-pilka="organizator" data-pilka-obrot="-20,400" aria-hidden="true" />
            </div>
            <ul className="of-cechy">
              {DLA_ORGANIZATORA.map((c) => (
                <li key={c.t}><b>{c.t}</b><span>{c.o}</span></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="of-sekcja of-biala" id="pytania">
          <div className="of-wnetrze of-faq-uklad">
            <h2 className="of-h2">Pytania</h2>
            <div className="of-faq">
              {PYTANIA.map((q) => (
                <details key={q.p}>
                  <summary>{q.p}</summary>
                  <p>{q.o}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="of-sekcja of-final" id="kontakt">
          <div className="of-wnetrze">
            <div className="of-final-gora">
              <h2 className="of-h2 of-final-tyt">Gotowi na pierwszy mecz?</h2>
              <p className="of-pod">Napisz, ilu Was jest i jak często gracie.</p>
              <div className="of-pilka-stacja of-pilka-cel" data-pilka="cel" data-pilka-obrot="0,720">
                <Poster />
              </div>
              <a href="#formularz" className="of-btn of-btn-duzy of-cta-final">Zapytaj o cenę</a>
            </div>

            <form className="of-form" id="formularz" aria-describedby="of-form-uwaga">
              <fieldset disabled>
                <legend className="of-sr">Zapytanie o cenę</legend>
                <label className="of-pole">
                  <span>E-mail</span>
                  <input type="email" name="email" autoComplete="email" placeholder="ola@example.com" />
                </label>
                <label className="of-pole">
                  <span>Ile osób gra w Waszej grupie?</span>
                  <select name="ile" defaultValue="">
                    <option value="" disabled>Wybierz</option>
                    <option>Do 15</option>
                    <option>16–30</option>
                    <option>Powyżej 30</option>
                  </select>
                </label>
                <label className="of-pole of-pole-cala">
                  <span>Wiadomość <em>(opcjonalnie)</em></span>
                  <textarea name="wiadomosc" rows={3} maxLength={1000} placeholder="Np. gramy we wtorki i piątki." />
                </label>
                <div className="of-form-dol">
                  <button type="submit" className="of-btn">Wyślij zapytanie</button>
                  <p id="of-form-uwaga">Formularz jeszcze nie wysyła wiadomości.</p>
                </div>
              </fieldset>
            </form>
          </div>
        </section>
      </main>

      <footer className="of-stopka">
        <div className="of-wnetrze of-stopka-uklad">
          <span className="of-marka-vm">ESCO Volley<b>Manager</b></span>
          <Link href="/logowanie" className="of-lnk">Zaloguj się</Link>
          <p>© 2026 ESCO. Osoby i kwoty w przykładach są fikcyjne.</p>
        </div>
      </footer>

      <PilkaLot />
      <EfektyStrony />
    </div>
  )
}
