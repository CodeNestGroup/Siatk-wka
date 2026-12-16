/**
 * O aplikacji (/o-aplikacji) — publiczna strona promocyjna ESCO VolleyManager
 *
 * Co to jest: strona sprzedażowa dla organizatorów amatorskiej siatkówki (też szkół, uczelni
 *   i drużyn). Plan i decyzje: docs/strona-dla-gosci/plan.md.
 * Robi: bez sesji, ciasteczek i bazy — Next generuje ją statycznie. Gość trafia tu z „/” (app/page.tsx).
 * Używany przez: app/page.tsx (przekierowanie gości).
 * Uwagi:
 * - Sprzedaje panel organizatora (decyzja Mateusza 2026-12-16): hero z piłką-menu, potem przypięte sceny
 *   sterowane przewijaniem — kreator meczu w laptopie (rozdzial-kreator.tsx), boisko 3D z zapisami
 *   ([data-otwarcie], progi w efekty-strony.tsx), widok meczu z rezerwą i składkami (rozdzial-mecz.tsx).
 *   Aplikacja zawodnika to tylko krótka wstawka (galeria-aplikacji.tsx).
 * - Piłka 3D (components/vm/oferta/pilka-lot.tsx) leci przez przystanki [data-pilka]: start → tworzenie →
 *   boisko → mecz → aplikacja → cel, za treścią, a przed tłem sekcji. W „start” i „cel” są statyczne obrazy
 *   piłki (.of-pilka-poster) na telefon, „ogranicz ruch” i brak WebGL; po pierwszej klatce sceny CSS je wygasza.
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
import { GaleriaAplikacji } from "@/components/vm/oferta/galeria-aplikacji"
import { RozdzialKreator } from "@/components/vm/oferta/rozdzial-kreator"
import { HalaWejscie } from "@/components/vm/oferta/hala-wejscie"
import { RozdzialMecz } from "@/components/vm/oferta/rozdzial-mecz"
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

// Etykiety piłki-menu w hero; x/y to ich miejsca, gdy nie ma sceny 3D (obraz piłki w środku).
const CELE = [
  { id: "tworzenie", t: "Nowy mecz", x: "50%", y: "5%" },
  { id: "zapisy", t: "Zapisy", x: "93%", y: "36%" },
  { id: "mecz", t: "Rezerwa i składki", x: "80%", y: "90%" },
  { id: "aplikacja", t: "Aplikacja zawodnika", x: "20%", y: "90%" },
  { id: "kontakt", t: "Zapytaj o cenę", x: "7%", y: "36%" },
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
          <a href="#tworzenie">Nowy mecz</a>
          <a href="#zapisy">Zapisy</a>
          <a href="#mecz">Rezerwa i składki</a>
          <a href="#aplikacja">Aplikacja</a>
          <a href="#pytania">Pytania</a>
        </nav>
        <div className="of-pasek-akcje">
          <Link href="/logowanie" className="of-lnk">Zaloguj się</Link>
          <a href="#kontakt" className="of-btn of-btn-maly">Zapytaj o cenę</a>
        </div>
      </header>

      <main id="tresc">
        {/* Hero: przypięte na komputerze — przewijanie rozciąga okno z halą na cały ekran i wprowadza do środka
            (hala-wejscie.tsx, film z Gemini). Piłka w [data-hero-pilka] jest menu — scena (components/vm/oferta/pilka-scena.ts)
            przypina do niej etykiety [data-pilka-cel] (transform, --widac, data-tyl). Bez 3D: obraz piłki i etykiety wokół. */}
        <section className="of-hero" id="start" data-hero>
          <div className="of-hero2">
          <HalaWejscie />
          <div className="of-hero-tekst">
            <h1 className="of-h1">Skład na piątek zbiera się sam.</h1>
            <p className="of-lead">Panel dla organizatora i aplikacja dla zawodników. Zapisy, rezerwa i składki bez list na Messengerze.</p>
            <div className="of-hero-cta">
              <a href="#kontakt" className="of-btn">Zapytaj o cenę</a>
              <a href="#tworzenie" className="of-lnk">Zobacz, jak to działa</a>
            </div>
          </div>
          <nav className="of-hero-pilka" data-hero-pilka data-pilka="start" data-pilka-obrot="-14,32" aria-label="Wybierz, co chcesz zobaczyć">
            <Poster duzy />
            {CELE.map((c) => (
              <a key={c.id} className="of-hcel" data-pilka-cel={c.id} href={`#${c.id}`} style={{ ["--fx" as string]: c.x, ["--fy" as string]: c.y }}>
                <span>{c.t}</span>
              </a>
            ))}
          </nav>
          <p className="of-hala-podpis" aria-hidden="true">Piątek, 19:00.<br />Hala czeka na skład.</p>
          </div>
        </section>

        <RozdzialKreator />

        {/* Zapisy: na komputerze z 3D (html[data-otw3d], ustawia PilkaLot) wysoka sekcja z przyklejonym ekranem —
            przewijanie zapełnia boisko 3D koszulkami, licznik i napisy liczy EfektyStrony z tych samych progów.
            Bez 3D (telefon, „ogranicz ruch”) to zwykła sekcja z telefonem. */}
        <section className="of-otwarcie" id="zapisy" data-otwarcie>
          <div className="of-otw-scena">
            <div className="of-hero-tekst of-otw-a">
              <h2 className="of-h2">Zawodnicy zapisują się sami.</h2>
              <p className="of-pod">Kto pierwszy, ten gra. Reszta trafia na rezerwę.</p>
            </div>
            <div className="of-otw-b" aria-hidden="true">
              <p className="of-otw-etyk">Zapisani na piątek</p>
              <p className="of-otw-licznik"><b data-otw-licznik>0</b><span>/12</span></p>
              <p className="of-otw-podpis" data-otw-podpis>Zawodnicy zapisują się sami.</p>
            </div>
            <div className="of-otw-c">
              <h2 className="of-h2">Tak to widzi każdy zawodnik.</h2>
              <p className="of-pod">Zapis, rezerwa i przypomnienie w jednym telefonie.</p>
            </div>
            <div className="of-otw-boisko" data-otw-boisko aria-hidden="true" />
            <div className="of-hero-scena">
              <Telefon className="of-hero-tel">
                <div className="of-otw-ekran" data-otwarcie-ekran>
                  {/* eslint-disable-next-line @next/next/no-img-element -- zrzut appki, gotowy WebP */}
                  <img src="/img/oferta/bilet-boisko.webp" alt="Ekran appki: najbliższy mecz z boiskiem i wolnymi miejscami" width={720} height={1464} loading="lazy" />
                </div>
              </Telefon>
            </div>
          </div>
        </section>

        <RozdzialMecz />

        <section className="of-sekcja" id="aplikacja">
          <div className="of-wnetrze">
            <div className="of-naglowek">
              <div>
                <h2 className="of-h2">A zawodnicy mają aplikację.</h2>
                <p className="of-pod">Zapis jednym kliknięciem i przypomnienie przed meczem. Przeglądarka, Android i iPhone.</p>
              </div>
            </div>
            <GaleriaAplikacji />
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
