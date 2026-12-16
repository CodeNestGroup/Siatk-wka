/**
 * O aplikacji (/o-aplikacji) — publiczna strona promocyjna ESCO VolleyManager
 *
 * Co to jest: strona sprzedażowa dla organizatorów amatorskiej siatkówki (też szkół, uczelni
 *   i drużyn amatorskich). Plan i decyzje: docs/strona-dla-gosci/plan.md (wspólna analiza Claude + Codex
 *   dwóch designów z Claude Design).
 * Robi: same treści i pokazy na danych fikcyjnych — bez sesji, ciasteczek i bazy, więc Next
 *   generuje ją statycznie. Niezalogowany trafia tu z „/” (app/page.tsx).
 * Używany przez: app/page.tsx (przekierowanie gości), link na /logowanie (później).
 * Uwagi:
 * - Piłka 3D (components/vm/oferta/pilka-lot.tsx) leci przez „przystanki” [data-pilka]: start → … → cel.
 *   W „start” i „cel” są statyczne obrazy piłki (.of-pilka-poster) — widać je zawsze bez 3D
 *   (telefon, „ogranicz ruch”, brak WebGL); gdy scena narysuje pierwszą klatkę, CSS je wygasza.
 * - Formularz jest wyłączony („Już wkrótce”): na razie to podgląd strony, a zaplecze
 *   i dokumenty prawne (administrator danych, polityka prywatności) dopiero powstaną.
 * - Obietnice sprawdzone w kodzie appki: kreator meczu ma 5 kroków, wypis ze składu do 3 h przed
 *   meczem (lib/wypisy.ts), push przy awansie z rezerwy (lib/mecze.ts) i przy nowym meczu.
 * - Style w app/o-aplikacji/oferta.css (zawężone do .of), żeby nie obciążać ekranów appki.
 */
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, BellRing, CalendarRange, ChartColumn, Check, KeyRound, LockKeyhole, MessagesSquare, ShieldCheck, Trophy, UserCheck, X } from "lucide-react"
import { EscoLogo } from "@/components/vm/esco-logo"
import { BiletPokazowy } from "@/components/vm/oferta/bilet-pokazowy"
import { PokazRezerwy } from "@/components/vm/oferta/pokaz-rezerwy"
import { PokazFinansow } from "@/components/vm/oferta/pokaz-finansow"
import { EfektyStrony } from "@/components/vm/oferta/efekty-strony"
import { PilkaLot } from "@/components/vm/oferta/pilka-lot"
import "./oferta.css"

export const metadata: Metadata = {
  title: "Zapisy i składki na siatkówkę | ESCO VolleyManager",
  description:
    "Zawodnicy sami zapisują się na mecze, rezerwa wchodzi na zwolnione miejsca, a wpłaty za halę widzisz bez Messengera i notatek. VolleyManager dla grup amatorskich, szkół i drużyn.",
}

function Poster({ duzy }: { duzy?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized w next.config, gotowe warianty WebP
    <img
      className="of-pilka-poster"
      src="/img/pilka-esco-480.webp"
      srcSet="/img/pilka-esco-480.webp 480w, /img/pilka-esco-960.webp 960w"
      sizes={duzy ? "(min-width: 960px) 340px, 150px" : "150px"}
      width={480}
      height={480}
      alt=""
      fetchPriority={duzy ? "high" : "low"}
      loading={duzy ? "eager" : "lazy"}
      decoding="async"
    />
  )
}

const PYTANIA = [
  {
    p: "Czy wszyscy muszą instalować aplikację?",
    o: "Nie. VolleyManager działa w przeglądarce na telefonie i komputerze. Kto chce, instaluje go na Androidzie albo dodaje do ekranu głównego iPhone’a — instrukcja jest na stronie logowania.",
  },
  {
    p: "Kto decyduje, kto dołączy do grupy?",
    o: "Organizator. Każde nowe konto czeka na jego akceptację, więc na liście są tylko osoby z Waszej grupy.",
  },
  {
    p: "Do kiedy można się wypisać?",
    o: "Ze składu do 3 godzin przed meczem, z rezerwy do samego rozpoczęcia. Przy meczu o 19:00 skład ma czas do 16:00 — potem miejsce jest już pewne.",
  },
  {
    p: "Co się dzieje, gdy ktoś się wypisze?",
    o: "Jego miejsce od razu zajmuje pierwsza osoba z rezerwy i dostaje powiadomienie. Reszta kolejki przesuwa się o jedno miejsce. Organizator nic nie musi robić.",
  },
  {
    p: "Czy aplikacja pobiera pieniądze z karty?",
    o: "Nie. Składki wpłaca się gotówką lub przelewem, a organizator jednym kliknięciem oznacza je jako zapłacone. Wpłata z góry trafia do depozytu i pokrywa kolejne mecze.",
  },
  {
    p: "Ile kosztuje VolleyManager?",
    o: "To zależy od wielkości grupy i tego, jak często gracie. Napisz do nas, a przygotujemy wycenę.",
  },
]

export default function OAplikacji() {
  return (
    <div className="of">
      <a className="of-skip" href="#tresc">Przejdź do treści</a>

      <header className="of-pasek">
        <Link href="/o-aplikacji" className="of-marka" aria-label="ESCO VolleyManager — początek strony">
          <span className="of-marka-esco"><EscoLogo /></span>
          <span className="of-marka-vm">Volley<b>Manager</b></span>
        </Link>
        <nav className="of-nav" aria-label="Sekcje strony">
          <a href="#rezerwa">Jak to działa</a>
          <a href="#finanse">Rozliczenia</a>
          <a href="#pytania">Pytania</a>
        </nav>
        <div className="of-pasek-akcje">
          <Link href="/logowanie" className="of-lnk">Zaloguj się</Link>
          <a href="#kontakt" className="of-btn of-btn-kob of-btn-maly">Zapytaj o cenę</a>
        </div>
      </header>

      <main id="tresc">
        {/* 1. Otwarcie */}
        <section className="of-hero">
          <div className="of-hero-tekst">
            <p className="of-nad">Kto gra w piątek? Kto już zapłacił?</p>
            <h1 className="of-h1">
              Skład na piątek <span className="of-podkr">zbiera się sam.</span>
            </h1>
            <p className="of-lead">
              Aplikacja dla organizatorów amatorskiej siatkówki. Zawodnicy sami zapisują się na mecze, rezerwa
              wchodzi na zwolnione miejsca, a wpłaty za halę widzisz bez przekopywania Messengera i notatek.
            </p>
            <div className="of-hero-cta">
              <a href="#kontakt" className="of-btn of-btn-kob">Zapytaj o cenę <ArrowRight size={18} aria-hidden="true" /></a>
              <a href="#rezerwa" className="of-lnk of-lnk-strz">Zobacz, jak działa rezerwa</a>
            </div>
            <ul className="of-zaufanie">
              <li><Check size={15} aria-hidden="true" />Przeglądarka, Android i iPhone</li>
              <li><Check size={15} aria-hidden="true" />Powiadomienia na telefon</li>
              <li><Check size={15} aria-hidden="true" />Nowe konta zatwierdza organizator</li>
            </ul>
          </div>
          <div className="of-hero-scena">
            <BiletPokazowy />
            <div className="of-pilka-stacja of-pilka-start" data-pilka="start" data-pilka-obrot="-14,32">
              <Poster duzy />
            </div>
          </div>
        </section>

        {/* 2. Rezerwa */}
        <section className="of-sekcja of-ciemna" id="rezerwa">
          <div className="of-wnetrze of-rez-uklad">
            <div className="of-opis">
              <p className="of-nad of-nad-zolty">Rezerwa, która działa sama</p>
              <h2 className="of-h2" data-tytul>Ktoś się wypisuje. Kto wchodzi do gry?</h2>
              <p className="of-tekst" data-odkryj>
                Zapisy są w kolejności zgłoszeń: pierwsze miejsca to skład, reszta czeka na rezerwie. Gdy ktoś
                odpada, pierwsza osoba z rezerwy wchodzi na jego miejsce i dostaje powiadomienie. Bez pisania na
                grupie „kto wskoczy?”.
              </p>
              <div className="of-pilka-stacja of-pilka-mala" data-pilka="rezerwa" data-pilka-obrot="20,120" aria-hidden="true" />
            </div>
            <div data-odkryj><PokazRezerwy /></div>
          </div>
        </section>

        {/* 3. Organizator ↔ zawodnik */}
        <section className="of-sekcja" id="gracz">
          <div className="of-wnetrze">
            <div className="of-naglowek">
              <p className="of-nad">Organizator i zawodnicy w jednym miejscu</p>
              <h2 className="of-h2" data-tytul>Dodajesz mecz. Telefony grupy już o nim wiedzą.</h2>
            </div>
            <div className="of-gracz-uklad" data-scena>
              <div className="of-okno of-panel" data-odkryj>
                <div className="of-okno-gora"><span>Panel organizatora · Mecze</span><span className="of-chip of-chip-kob">+ Nowy mecz</span></div>
                <ul className="of-mecze">
                  <li className="of-mecz-nowy"><b>pt<br />9.01</b><span>Trening siatkówki<small>19:00–21:00 · 12 miejsc · 25 zł</small></span><em>Nowy</em></li>
                  <li><b>pn<br />5.01</b><span>Trening siatkówki<small>19:00–21:00 · 12/12</small></span><em className="of-em-ok">Komplet</em></li>
                  <li><b>pt<br />2.01</b><span>Trening siatkówki<small>Rozliczony</small></span><em className="of-em-sz">Rozegrany</em></li>
                </ul>
              </div>
              <div className="of-srodek">
                <div className="of-pilka-stacja of-pilka-mala of-pilka-gracz" data-pilka="gracz" data-pilka-obrot="-8,220" aria-hidden="true" />
                <div className="of-strzalka" aria-hidden="true"><ArrowRight size={28} /></div>
              </div>
              <div className="of-telefon" data-odkryj>
                <div className="of-telefon-ekran">
                  <p className="of-telefon-godz">20:41</p>
                  <div className="of-powiad">
                    <BellRing size={16} aria-hidden="true" />
                    <div><b>VolleyManager</b><p>Nowy mecz: piątek 9.01, 19:00. Zapisz się!</p></div>
                  </div>
                  <div className="of-telefon-karta">
                    <small>Najbliższy mecz</small>
                    <p>Piątek, 9 stycznia</p>
                    <span>19:00–21:00 · wolne 4 z 12</span>
                    <i className="of-telefon-btn">Zapisz się</i>
                  </div>
                </div>
              </div>
            </div>
            <p className="of-podpis" data-odkryj>Powiadomienia dostają osoby, które włączyły je na swoim telefonie. Widoki to przykład z fikcyjnymi danymi.</p>
          </div>
        </section>

        {/* 4. Rozliczenia */}
        <section className="of-sekcja of-biala" id="finanse">
          <div className="of-wnetrze of-fin-uklad">
            <div className="of-opis">
              <p className="of-nad">Składki bez notesu</p>
              <h2 className="of-h2" data-tytul>Kto już zapłacił za halę?</h2>
              <p className="of-tekst" data-odkryj>
                Ktoś oddaje Ci gotówkę? Jedno kliknięcie i składka jest zapłacona. Zaległości widzisz od razu, a każdy
                zawodnik sprawdza swoje wpłaty i depozyt sam — bez pytania Cię na czacie.
              </p>
              <ul className="of-lista-ok" data-odkryj>
                <li><Check size={16} aria-hidden="true" />Gotówka, przelew, BLIK — wpłatę oznaczasz w panelu</li>
                <li><Check size={16} aria-hidden="true" />Depozyt: wpłata z góry sama pokrywa kolejne mecze</li>
                <li><Check size={16} aria-hidden="true" />Eksport do CSV na koniec sezonu</li>
              </ul>
              <div className="of-pilka-stacja of-pilka-mala" data-pilka="finanse" data-pilka-obrot="30,300" aria-hidden="true" />
            </div>
            <div data-odkryj><PokazFinansow /></div>
          </div>
        </section>

        {/* 5. Seria meczów */}
        <section className="of-sekcja" id="seria">
          <div className="of-wnetrze of-seria-uklad">
            <div className="of-okno of-kreator" data-scena data-odkryj>
              <ol className="of-kroki" aria-label="Kroki kreatora meczu">
                {["Szablon", "Termin", "Składka i skład", "Miejsce", "Podsumowanie"].map((k, i) => (
                  <li key={k} className={i === 4 ? "of-krok-teraz" : ""}><i>{i < 4 ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : 5}</i>{k}</li>
                ))}
              </ol>
              <p className="of-kreator-tyt">Piątek, mecz 19:00 · co tydzień</p>
              <div className="of-daty">
                {["pt 9.01", "pt 16.01", "pt 23.01", "pt 30.01"].map((d, i) => (
                  <span key={d} style={{ transitionDelay: `${200 + i * 140}ms` }}>{d}</span>
                ))}
              </div>
              <p className="of-kreator-info">Hala sportowa · 25 zł · 12 miejsc · stały skład od razu zapisany</p>
              <span className="of-btn of-btn-kob of-btn-atrapa" aria-hidden="true">Dodaj 4 spotkania</span>
            </div>
            <div className="of-opis">
              <p className="of-nad">Raz ustawiasz, gracie cały miesiąc</p>
              <h2 className="of-h2" data-tytul>Dodaj kilka piątków naraz.</h2>
              <p className="of-tekst" data-odkryj>
                Szablon pamięta godzinę, halę, składkę i limit miejsc. Wybierasz powtarzanie, widzisz wszystkie daty
                przed zapisaniem i jednym przyciskiem dodajesz cały cykl. Stały skład trafia na listę od razu.
              </p>
              <ul className="of-mini" data-odkryj>
                <li><MessagesSquare size={18} aria-hidden="true" /><span><b>Ogłoszenia z komentarzami</b>zamiast wiadomości w kilku czatach</span></li>
                <li><ChartColumn size={18} aria-hidden="true" /><span><b>Statystyki sezonu</b>frekwencja i ranking bez arkusza</span></li>
                <li><Trophy size={18} aria-hidden="true" /><span><b>Głosowanie na MVP</b>po każdym meczu</span></li>
              </ul>
              <div className="of-pilka-stacja of-pilka-mala" data-pilka="seria" data-pilka-obrot="-20,400" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* 6. Dla kogo */}
        <section className="of-sekcja of-biala" id="dla-kogo">
          <div className="of-wnetrze">
            <p className="of-nad">Dla kogo</p>
            <h2 className="of-dla" data-tytul>
              Dla grup znajomych. Drużyn amatorskich. Sekcji szkolnych i&nbsp;uczelnianych. Dla każdego, kto gra regularnie.
            </h2>
            <div className="of-pilka-stacja of-pilka-mala of-pilka-dla" data-pilka="dla-kogo" data-pilka-obrot="10,520" aria-hidden="true" />
            <div className="of-kiedy">
              <div data-odkryj>
                <h3><Check size={20} aria-hidden="true" />Sprawdzi się, gdy</h3>
                <ul>
                  <li>gracie raz lub kilka razy w tygodniu, a skład zbiera się dziś na komunikatorze,</li>
                  <li>chętnych jest więcej niż miejsc i potrzebna jest uczciwa kolejka rezerwowych,</li>
                  <li>jedna osoba zbiera składki i płaci za halę,</li>
                  <li>chcecie znać frekwencję i statystyki sezonu bez prowadzenia arkusza.</li>
                </ul>
              </div>
              <div data-odkryj>
                <h3><X size={20} aria-hidden="true" />Nie sprawdzi się, gdy</h3>
                <ul>
                  <li>prowadzicie ligę z tabelą i wynikami setów — VolleyManager nie zapisuje wyników,</li>
                  <li>potrzebujecie płatności kartą w aplikacji — składki idą gotówką, przelewem lub BLIK-iem,</li>
                  <li>gracie raz na kilka miesięcy w stałej szóstce — wtedy wystarczy czat.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Bezpieczeństwo */}
        <section className="of-bezp" aria-label="Bezpieczeństwo">
          <div className="of-wnetrze of-bezp-uklad">
            <p data-odkryj><LockKeyhole size={20} aria-hidden="true" /><span><b>Hasła są zaszyfrowane</b>Zapisujemy tylko ich bezpieczny skrót — hasła nie zna nikt, także organizator.</span></p>
            <p data-odkryj><KeyRound size={20} aria-hidden="true" /><span><b>Limit prób logowania</b>Po kilku błędnych hasłach logowanie na chwilę się blokuje.</span></p>
            <p data-odkryj><UserCheck size={20} aria-hidden="true" /><span><b>Akceptacja nowych kont</b>Na listę trafiają tylko osoby zatwierdzone przez organizatora.</span></p>
          </div>
        </section>

        {/* 8. Pytania */}
        <section className="of-sekcja" id="pytania">
          <div className="of-wnetrze of-faq-uklad">
            <div>
              <p className="of-nad">Pytania</p>
              <h2 className="of-h2" data-tytul>Co warto wiedzieć przed pierwszym meczem?</h2>
              <p className="of-tekst">Brak odpowiedzi? <a href="#kontakt" className="of-lnk">Zapytaj nas</a>.</p>
            </div>
            <div className="of-faq">
              {PYTANIA.map((q) => (
                <details key={q.p} data-odkryj>
                  <summary>{q.p}<i aria-hidden="true" /></summary>
                  <p>{q.o}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Finał + kontakt */}
        <section className="of-sekcja of-ciemna of-final" id="kontakt">
          <div className="of-wnetrze">
            <div className="of-final-gora">
              <h2 className="of-h2 of-final-tyt" data-tytul>Gotowi na pierwszy mecz?</h2>
              <p className="of-tekst">Napisz, ilu Was jest i jak często gracie. Odpowiemy z wyceną dla Waszej grupy.</p>
              <div className="of-pilka-stacja of-pilka-cel" data-pilka="cel" data-pilka-obrot="0,720">
                <Poster />
              </div>
              <a href="#formularz" className="of-btn of-btn-zolty of-btn-duzy of-cta-final">Zapytaj o cenę <ArrowRight size={20} aria-hidden="true" /></a>
            </div>

            <form className="of-form" id="formularz" aria-describedby="of-form-wkrotce">
              <p className="of-wkrotce" id="of-form-wkrotce"><ShieldCheck size={16} aria-hidden="true" />Formularz ruszy już wkrótce — to podgląd strony.</p>
              <fieldset disabled>
                <legend className="of-sr">Zapytanie o cenę</legend>
                <label className="of-pole">
                  <span>Adres e-mail</span>
                  <input type="email" name="email" autoComplete="email" placeholder="ola@example.com" />
                  <small>Na ten adres wyślemy odpowiedź.</small>
                </label>
                <fieldset className="of-pole">
                  <legend>Ile osób zwykle gra w Waszej grupie? <em>(opcjonalnie)</em></legend>
                  <div className="of-radia">
                    {["Do 15", "16–30", "Powyżej 30", "Trudno powiedzieć"].map((r) => (
                      <label key={r}><input type="radio" name="ile" value={r} />{r}</label>
                    ))}
                  </div>
                </fieldset>
                <label className="of-pole">
                  <span>Wiadomość <em>(opcjonalnie)</em></span>
                  <textarea name="wiadomosc" rows={4} maxLength={1000} placeholder="Np. gramy we wtorki i piątki, składki zbieram gotówką." />
                  <small>Nie podawaj danych zawodników ani uczniów.</small>
                </label>
                <button type="submit" className="of-btn of-btn-zolty">Wyślij zapytanie <CalendarRange size={18} aria-hidden="true" /></button>
              </fieldset>
            </form>
          </div>
        </section>
      </main>

      <footer className="of-stopka">
        <div className="of-wnetrze of-stopka-uklad">
          <div>
            <span className="of-marka-vm">ESCO Volley<b>Manager</b></span>
            <p>Aplikacja do organizacji amatorskiej siatkówki: zapisy, rezerwa, składki i ogłoszenia.</p>
          </div>
          <Link href="/logowanie" className="of-lnk">Zaloguj się</Link>
          <p className="of-stopka-maly">© 2026 ESCO · Osoby, kwoty i terminy w przykładach na tej stronie są fikcyjne.</p>
        </div>
      </footer>

      <PilkaLot />
      <EfektyStrony />
    </div>
  )
}
