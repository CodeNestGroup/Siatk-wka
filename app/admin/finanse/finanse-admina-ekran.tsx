"use client"

/**
 * Ekran Finanse w panelu admina — nowa wersja appki
 *
 * Co to jest: widok 1:1 z prototypu Claude Design (Admin.dc.html, zakładka „Finanse”): stan kasy
 * (4 liczby), „Do załatwienia” (mecze do rozliczenia i zaległe składki, razem pod jednym meczem),
 * depozyty zawodników oraz historia operacji z filtrem wpływy/wydatki, kategorią, szukaniem i eksportem CSV.
 * Okno operacji: dodawanie, edycja i usuwanie (zawsze przez okno potwierdzenia z listą zmian).
 * Eksportuje: FinanseAdminaEkran({ poczatkowe, ja }).
 * Używany przez: app/admin/finanse/page.tsx.
 * Uwagi:
 * - „Rozlicz” prowadzi do meczu na ekranie Mecze (tam jest rozliczenie; ten sam adres co w kolejce
 *   na pulpicie), cały wiersz depozytu — do karty zawodnika (tam „Doładuj depozyt”). Celowo bez
 *   dodatkowych przycisków: jedna akcja na wiersz, żeby ekran nie obrósł linkami (prośba Mateusza).
 * - „Przypomnij” (nagłówek „Do załatwienia”) wysyła dłużnikom push z kwotą — /api/admin/finanse/przypomnij.
 * - Zgłoszenie jednego przelewu za kilka meczów (ta sama osoba i chwila zgłoszenia) stoi na górze jako jedna pozycja
 *   z sumą, żeby zgadzała się z wyciągiem z konta. Potwierdza się je jednym kliknięciem; pojedyncze mecze też można.
 * - Pod meczem lista osób bez wpłaty rozwija się; na start otwarty jest pierwszy mecz i te, w których
 *   ktoś zgłosił wpłatę. Depozyty i historia pokazują początek listy, reszta po „Pokaż wszystkie”.
 * - „Oznacz wpłatę” przy meczu już rozliczonym dopisuje wpływ w kasie (decyzja Mateusza) — mówi o tym okno.
 * - „Hala i składki” (karta-hali.tsx): czy składki z meczów miesiąca pokryły halę. „Dodaj koszt hali” otwiera to samo
 *   okno operacji z wypełnioną kategorią, tytułem i datą z tego miesiąca — data decyduje, do którego miesiąca trafi koszt.
 * - Zamknięcie edytowanej operacji ze zmianami i nowej z wpisanym tytułem albo kwotą pyta o ich odrzucenie.
 * - Po zapisie API odsyła świeże dane; router.refresh() z components/vm/siec.tsx odświeża liczniki w AppShell.
 */
import { useState } from "react"
import Link from "next/link"
import { Check, ChevronRight, Download, Plus, Search, X } from "lucide-react"
import { PrzyciskOdRazu, useAkcja } from "@/components/vm/przycisk-akcji"
import { Awatar, PrzyciskGlowny, tabWOknie, useBlokadaPrzewijania, usePowrotFokusu, useToast } from "@/components/vm/ui"
import { MONG, WD, dzienTyg, fmtD, fmtDR, opisZgloszenia, kwota as kw } from "@/components/vm/mecz-format"
import { useSwiezeDane } from "@/components/vm/use-swieze-dane"
import type { DaneFinansowAdmina, KodKategorii, Operacja } from "@/lib/admin-finanse"
import { useWstecz } from "@/components/vm/use-wstecz"
import { KartaHali } from "./karta-hali"
import { OknoPotwierdzenia, Wybierak, norm, plural, type Potwierdzenie } from "../mecze/formularz-meczu"

const KAT: { id: KodKategorii; l: string }[] = [
  { id: "mecz", l: "Składki" }, { id: "hala", l: "Hala" }, { id: "sprzet", l: "Sprzęt" },
  { id: "sponsor", l: "Sponsor" }, { id: "depozyt", l: "Depozyty" }, { id: "inne", l: "Inne" },
]
const katL = (k: KodKategorii) => KAT.find((c) => c.id === k)?.l ?? "Inne"
const MIESIAC_MIEJSCOWNIK = ["styczniu", "lutym", "marcu", "kwietniu", "maju", "czerwcu", "lipcu", "sierpniu", "wrześniu", "październiku", "listopadzie", "grudniu"]
const PRZELEW = "Przelew na konto"

const dzienMeczu = (iso: string, dzis: string) => `${WD[dzienTyg(iso)]}, ${Number(iso.slice(8))} ${MONG[Number(iso.slice(5, 7)) - 1]}${iso.slice(0, 4) === dzis.slice(0, 4) ? "" : " " + iso.slice(0, 4)}`
const dataPelna = (iso: string) => iso.split("-").reverse().join(".")

const ILE_OPERACJI = 10, ILE_DEPOZYTOW = 6

/** Jeden mecz w „Do załatwienia”: czeka na rozliczenie (zebrane ≠ null) albo jest rozliczony z zaległościami. */
type GrupaMeczu = { id: string; data: string; zebrane: number | null; osoby: DaneFinansowAdmina["zalegle"] }
function grupyMeczow(dane: DaneFinansowAdmina): GrupaMeczu[] {
  const g = new Map<string, GrupaMeczu>()
  for (const m of dane.doRozliczenia) g.set(m.id, { id: m.id, data: m.data, zebrane: m.zebrane, osoby: [] })
  for (const u of dane.zalegle) {
    const m = g.get(u.idMeczu) ?? { id: u.idMeczu, data: u.data, zebrane: null, osoby: [] }
    m.osoby.push(u)
    g.set(u.idMeczu, m)
  }
  // Najpierw mecze ze zgłoszoną wpłatą (tu wystarczy potwierdzić), potem od najstarszego.
  const zgl = (m: GrupaMeczu) => Number(m.osoby.some((u) => u.zgloszenie))
  return [...g.values()].sort((a, b) => zgl(b) - zgl(a) || (a.data < b.data ? -1 : 1))
}

/** Składki zgłoszone jednym przelewem (co najmniej dwie). */
type Przelew = { klucz: string; nazwa: string; idGracza: string; suma: number; skladki: DaneFinansowAdmina["zalegle"] }
const kluczPrzelewu = (u: DaneFinansowAdmina["zalegle"][number]) => (u.zgloszenie ? u.idGracza + "|" + u.zgloszenie.chwila : "")
function przelewy(dane: DaneFinansowAdmina): Przelew[] {
  const g = new Map<string, Przelew>()
  for (const u of dane.zalegle) {
    const klucz = kluczPrzelewu(u)
    if (!klucz) continue
    const p = g.get(klucz) ?? { klucz, nazwa: u.nazwa, idGracza: u.idGracza, suma: 0, skladki: [] }
    p.skladki.push(u)
    p.suma = Math.round((p.suma + u.kwota) * 100) / 100
    g.set(klucz, p)
  }
  return [...g.values()].filter((p) => p.skladki.length > 1)
}

type Typ = "all" | "in" | "out"
type Formularz = { typ: "in" | "out"; t: string; amt: string; d: string; kat: KodKategorii; kto: string; idKto: string | null }
/** `t0` = tytuł wpisany z góry (np. „Hala, 5.01”), żeby samo otwarcie okna nie liczyło się jako zmiana. */
type OknoOp = { id: string | null; f: Formularz; t0?: string }
type Dlg = { k: "opsave" } | { k: "opdel" } | { k: "odiscard" } | { k: "paid"; idMeczu: string; idGracza: string } | { k: "przelew"; klucz: string } | { k: "remind" }

export function FinanseAdminaEkran({ poczatkowe, ja }: { poczatkowe: DaneFinansowAdmina; ja: { id: string; nazwa: string } }) {
  const pokaz = useToast()
  const [dane, setDane] = useSwiezeDane(poczatkowe)
  const [ff, setFf] = useState<Typ>("all")
  const [fcat, setFcat] = useState<"all" | KodKategorii>("all")
  const [ffo, setFfo] = useState(false)
  const [q, setQ] = useState("")
  const [ow, setOw] = useState<OknoOp | null>(null)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const akcja = useAkcja()
  const zajety = akcja.zajety
  const [wszystkieOp, setWszystkieOp] = useState(false)
  const [wszystkieDep, setWszystkieDep] = useState(false)
  // Stan, a nie wyliczanie z danych: po potwierdzeniu wpłaty lista nie może się sama zwinąć.
  const [otwarte, setOtwarte] = useState<string[]>(() => {
    const g = grupyMeczow(poczatkowe).filter((m) => m.osoby.length)
    return g.filter((m, i) => i === 0 || m.osoby.some((u) => u.zgloszenie)).map((m) => m.id)
  })
  useBlokadaPrzewijania(!!ow && !dlg)
  usePowrotFokusu(!!ow)

  // ───── Stan kasy ─────
  const ops = dane.operacje
  const miesiac = dane.dzis.slice(0, 7)
  const saldo = ops.reduce((a, o) => a + o.kwota, 0)
  const wMies = ops.filter((o) => o.data.startsWith(miesiac))
  const wplywy = wMies.filter((o) => o.kwota > 0).reduce((a, o) => a + o.kwota, 0)
  const wydatki = -wMies.filter((o) => o.kwota < 0).reduce((a, o) => a + o.kwota, 0)
  const doZebrania = dane.zalegle.reduce((a, u) => a + u.kwota, 0)
  const mc = MIESIAC_MIEJSCOWNIK[Number(dane.dzis.slice(5, 7)) - 1]
  const kpis = [
    { l: "Stan kasy", v: kw(saldo), s: "Dostępny budżet zespołu", cls: "" },
    { l: "Wpływy w " + mc, v: kw(wplywy), s: "Składki, partnerzy i depozyty", cls: wplywy > 0 ? "ok" : "" },
    { l: "Wydatki w " + mc, v: kw(wydatki), s: "Hala i sprzęt", cls: "" },
    { l: "Do zebrania", v: kw(doZebrania), s: dane.zalegle.length + " " + plural(dane.zalegle.length, "zaległa składka", "zaległe składki", "zaległych składek"), cls: doZebrania ? "bad" : "" },
  ]
  const grupy = grupyMeczow(dane)
  const wspolne = przelewy(dane)
  // Do przypomnienia: dłużnicy z meczów sprzed dziś (dzisiejszy mecz może jeszcze trwać), bez tych,
  // którzy zgłosili wpłatę — serwer też ich pomija (przypomnijOZaleglych).
  const dluznicy = [...new Set(dane.zalegle.filter((u) => u.data < dane.dzis && !u.zgloszenie).map((u) => u.nazwa))]
  const wPrzelewie = (u: DaneFinansowAdmina["zalegle"][number]) => {
    const p = wspolne.find((x) => x.klucz === kluczPrzelewu(u))
    return p ? `, część przelewu ${kw(p.suma)}` : ""
  }
  const depT = dane.depozyty.reduce((a, d) => a + d.saldo, 0)

  // ───── Historia operacji ─────
  const pasujeTyp = (o: Operacja) => ff === "all" || (ff === "in" ? o.kwota > 0 : o.kwota < 0)
  const slowa = norm(q).trim().split(/\s+/).filter(Boolean)
  const lista = ops.filter((o) => pasujeTyp(o) && (fcat === "all" || o.kat === fcat)
    && slowa.every((w) => norm([o.tytul, katL(o.kat), o.kto, fmtD(o.data), String(Math.abs(o.kwota))].join(" ")).includes(w)))
  const opcjeKat: { id: "all" | KodKategorii; l: string; n: number }[] = [{ id: "all" as const, l: "Wszystkie kategorie", n: ops.filter(pasujeTyp).length }]
    .concat(KAT.map((c) => ({ id: c.id, l: c.l, n: ops.filter((o) => pasujeTyp(o) && o.kat === c.id).length })) as never[])
  const biezaca = opcjeKat.find((c) => c.id === fcat) ?? opcjeKat[0]

  function eksportCsv() {
    const bezpieczne = (s: string) => (/^[=+\-@\t\r]/.test(s) ? "'" + s : s) // bez formuł w arkuszu
    const wiersze = [["Data", "Tytuł", "Kategoria", "Kto zbierał lub płacił", "Kwota (zł)"]]
      .concat(lista.map((o) => [o.data, bezpieczne(o.tytul), katL(o.kat), bezpieczne(o.kto), String(o.kwota).replace(".", ",")]))
    const txt = "﻿" + wiersze.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n")
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }))
    a.download = "operacje.csv"
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    pokaz("ok", `Plik operacje.csv (${lista.length} ${plural(lista.length, "operacja", "operacje", "operacji")}) został pobrany.`)
  }

  // ───── Okno operacji ─────
  const orig = ow?.id ? ops.find((o) => o.id === ow.id) ?? null : null
  const f = ow?.f
  const kwotaF = (x: Formularz) => (x.typ === "out" ? -1 : 1) * Math.round((Number(x.amt) || 0) * 100) / 100
  const ktoL = (x: Formularz) => (x.typ === "out" ? "Kto płacił" : "Kto zbierał")
  function roznice(): { l: string; a?: string; b: string }[] {
    if (!f) return []
    const nv = { t: f.t.trim(), amt: kw(kwotaF(f)), kat: katL(f.kat), kto: f.kto || "nie podano", d: dataPelna(f.d) }
    if (!orig) return [{ l: "Tytuł", b: nv.t }, { l: "Kwota", b: nv.amt }, { l: "Kategoria", b: nv.kat }, { l: ktoL(f), b: nv.kto }, { l: "Data", b: nv.d }]
    const r: { l: string; a?: string; b: string }[] = []
    if (orig.tytul !== nv.t) r.push({ l: "Tytuł", a: orig.tytul, b: nv.t })
    if (orig.kwota !== kwotaF(f)) r.push({ l: "Kwota", a: kw(orig.kwota), b: nv.amt })
    if (orig.kat !== f.kat) r.push({ l: "Kategoria", a: katL(orig.kat), b: nv.kat })
    if ((orig.kto || "") !== (f.kto || "") || (orig.idKto ?? null) !== (f.idKto ?? null)) r.push({ l: ktoL(f), a: orig.kto || "nie podano", b: nv.kto })
    if (orig.data !== f.d) r.push({ l: "Data", a: dataPelna(orig.data), b: nv.d })
    return r
  }
  const diff = roznice()
  const owF = (p: Partial<Formularz>) => setOw((s) => (s ? { ...s, f: { ...s.f, ...p } } : s))
  const owOpen = (o: Operacja | null) => setOw({
    id: o?.id ?? null,
    f: o ? { typ: o.kwota < 0 ? "out" : "in", t: o.tytul, amt: String(Math.abs(o.kwota)), d: o.data, kat: o.kat, kto: o.kto, idKto: o.idKto }
      : { typ: "out", t: "", amt: "", d: dane.dzis, kat: "hala", kto: ja.nazwa, idKto: ja.id || null },
  })
  const kosztHali = (tytul: string, data: string) => setOw({ id: null, t0: tytul, f: { typ: "out", t: tytul, amt: "", d: data, kat: "hala", kto: ja.nazwa, idKto: ja.id || null } })
  const wpisane = !!f && !orig && (!!f.amt || f.t.trim() !== (ow?.t0 ?? ""))
  const zamknijOw = () => ((orig && diff.length) || wpisane ? setDlg({ k: "odiscard" }) : setOw(null))
  useWstecz(!!ow && !dlg, zamknijOw)
  const zapisDis = !f || !(f.t.trim() && Number(f.amt) > 0 && f.d && (!orig || diff.length))
  const osobyOpcje = [{ id: PRZELEW, t: PRZELEW }].concat(dane.osoby.map((o) => ({ id: o.id, t: o.nazwa, d: o.admin ? "Administrator" : "" })) as never[])

  // ───── Zapis ─────
  async function wyslij(url: string, method: string, body: unknown, ok: (j: Record<string, unknown>) => void) {
    akcja.start()
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { pokaz("err", j.blad || "Nie udało się zapisać zmian."); await akcja.blad(); setDlg(null); return }
      await akcja.potwierdz() // okno zamyka się dopiero po potwierdzeniu na przycisku
      if (!j.dane) return window.location.reload() // zapis się udał, nie udał się tylko odczyt świeżych danych
      setDane(j.dane)
      ok(j)
    } catch {
      pokaz("err", "Brak połączenia. Spróbuj ponownie.")
      await akcja.blad()
      setDlg(null)
    } finally {
      akcja.koniec()
    }
  }

  function okno(): Potwierdzenie | null {
    if (!dlg) return null
    if (dlg.k === "paid") {
      const u = dane.zalegle.find((x) => x.idMeczu === dlg.idMeczu && x.idGracza === dlg.idGracza)
      if (!u) return null
      return {
        kicker: "Do załatwienia", tytul: "Oznaczyć składkę jako zapłaconą?",
        linie: [`${u.nazwa}, mecz ${dataPelna(u.data)}, ${kw(u.kwota)}.`].concat(u.zgloszenie ? [`Zawodnik zgłosił wpłatę (${opisZgloszenia(u.zgloszenie)}). Sprawdź, czy pieniądze doszły.`] : []),
        uwaga: u.rozliczony ? `Mecz jest już rozliczony, więc ${kw(u.kwota)} trafi do kasy jako nowy wpływ.` : "Kwota trafi do kasy przy rozliczeniu meczu.",
        nie: "Anuluj", tak: "Oznacz wpłatę", gotowe: "Oznaczono",
        onTak: () => wyslij("/api/admin/finanse/zaplacone", "POST", { mecze: [u.idMeczu], idGracza: u.idGracza, kwota: u.kwota, zgloszenie: u.zgloszenie?.chwila }, (j) => {
          setDlg(null)
          pokaz("ok", `${u.nazwa}: składka opłacona.` + (Number(j.wplyw) > 0 ? ` Do kasy wpłynęło ${kw(Number(j.wplyw))}.` : ""))
        }),
      }
    }
    if (dlg.k === "przelew") {
      const p = wspolne.find((x) => x.klucz === dlg.klucz)
      if (!p) return null
      const odRazu = p.skladki.filter((u) => u.rozliczony).reduce((a, u) => a + u.kwota, 0), potem = p.suma - odRazu
      return {
        kicker: "Do załatwienia", tytul: `Oznaczyć wpłatę ${kw(p.suma)}?`,
        linie: [`${p.nazwa}, ${p.skladki.length} ${plural(p.skladki.length, "mecz", "mecze", "meczów")}: ${p.skladki.map((u) => `${fmtDR(u.data, dane.dzis)} (${kw(u.kwota)})`).join(", ")}.`,
          `Zawodnik zgłosił jeden przelew (${opisZgloszenia(p.skladki[0].zgloszenie!)}). Sprawdź, czy doszło ${kw(p.suma)}. Jeśli mniej, oznacz mecze pojedynczo.`],
        uwaga: !potem ? `Mecze są już rozliczone, więc ${kw(odRazu)} trafi do kasy jako nowe wpływy.` : !odRazu ? "Kwota trafi do kasy przy rozliczeniu meczów."
          : `Do kasy od razu trafi ${kw(odRazu)} za rozliczone mecze, a ${kw(potem)} przy rozliczeniu pozostałych.`,
        nie: "Anuluj", tak: "Oznacz wpłatę", gotowe: "Oznaczono",
        onTak: () => wyslij("/api/admin/finanse/zaplacone", "POST", { mecze: p.skladki.map((u) => u.idMeczu), idGracza: p.idGracza, kwota: p.suma, zgloszenie: p.skladki[0].zgloszenie?.chwila }, (j) => {
          setDlg(null)
          pokaz("ok", `${p.nazwa}: opłacono ${p.skladki.length} ${plural(p.skladki.length, "mecz", "mecze", "meczów")}.` + (Number(j.wplyw) > 0 ? ` Do kasy wpłynęło ${kw(Number(j.wplyw))}.` : ""))
        }),
      }
    }
    if (dlg.k === "remind") {
      return {
        kicker: "Do załatwienia", tytul: "Wysłać przypomnienie o składce?",
        linie: [`Osoby z zaległością (${dluznicy.length}): ${dluznicy.join(", ")}.`],
        uwaga: "Pomijamy dzisiejsze mecze i składki, przy których zawodnik zgłosił już wpłatę. Dotrze do osób z włączonymi powiadomieniami.",
        nie: "Anuluj", tak: "Wyślij", gotowe: "Wysłano",
        onTak: () => wyslij("/api/admin/finanse/przypomnij", "POST", {}, (j) => {
          setDlg(null)
          const osoby = Number(j.osoby), dotarlo = Number(j.dotarlo)
          pokaz("ok", !osoby ? "Nikogo nie trzeba przypominać." : !dotarlo ? `Nikt z ${osoby} ${plural(osoby, "osoby", "osób", "osób")} nie ma włączonych powiadomień. Przypomnij osobiście.` : `Wysłano przypomnienie do ${dotarlo} z ${osoby} ${plural(osoby, "osoby", "osób", "osób")}.` + (dotarlo < osoby ? " Pozostałym przypomnij osobiście." : ""))
        }),
      }
    }
    if (dlg.k === "odiscard") {
      return { kicker: orig ? "Edycja operacji" : "Nowa operacja", tytul: orig ? "Odrzucić niezapisane zmiany?" : "Porzucić nową operację?", linie: [orig ? "Zmiany w operacji nie zostały zapisane." : "Wpisane dane nie zostaną zapisane."], nie: "Wróć do operacji", tak: orig ? "Odrzuć zmiany" : "Porzuć", niebezpieczne: true, onTak: () => { setDlg(null); setOw(null) } }
    }
    if (!ow || !f) return null
    if (dlg.k === "opdel" && orig) {
      const auto = orig.kat === "mecz" || orig.kat === "depozyt"
      return {
        kicker: "Edycja operacji", tytul: "Usunąć operację?",
        linie: [`„${orig.tytul}”, ${kw(orig.kwota)}, ${dataPelna(orig.data)}.`, `Stan kasy zmieni się o ${kw(-orig.kwota)}. Tej operacji nie można cofnąć.`],
        uwaga: auto ? (orig.kat === "mecz" ? "Usunięcie nie cofa rozliczenia meczu ani statusu składek." : "Usunięcie nie zmienia depozytu zawodnika.") : undefined,
        nie: "Wróć do operacji", tak: "Usuń operację", gotowe: "Usunięto", usuwa: true, niebezpieczne: true,
        onTak: () => wyslij(`/api/admin/finanse/${orig.id}`, "DELETE", undefined, () => { setDlg(null); setOw(null); pokaz("ok", "Operacja została usunięta.") }),
      }
    }
    const zmiana = orig ? kwotaF(f) - orig.kwota : kwotaF(f)
    const body = { typ: f.typ, tytul: f.t.trim(), kwota: Math.abs(kwotaF(f)), data: f.d, kat: f.kat, kto: f.kto, idKto: f.idKto }
    return {
      kicker: orig ? "Edycja operacji" : "Nowa operacja", tytul: orig ? "Zapisać zmiany w operacji?" : "Dodać operację?",
      diff, uwaga: "Stan kasy zmieni się o " + kw(zmiana) + "." + (f.d > dane.dzis ? " Data jest w przyszłości, ale kwota policzy się już teraz." : ""), nie: "Wróć do operacji", tak: "Zatwierdź", gotowe: orig ? "Zapisano" : "Dodano",
      onTak: () => wyslij(orig ? `/api/admin/finanse/${orig.id}` : "/api/admin/finanse", orig ? "PATCH" : "POST", body, () => {
        setDlg(null); setOw(null)
        pokaz("ok", orig ? "Zapisano zmiany w operacji." : "Dodano operację: " + body.tytul + ".")
      }),
    }
  }

  return (
    <>
      <h1 className="sr">Panel admina: Finanse</h1>
      <div className="fn">
        <section className="card kp" aria-label="Stan kasy">
          <dl className="zst z4">
            {kpis.map((k) => (
              <div key={k.l}><dt className="mut3">{k.l}</dt><dd className={`num kv ${k.cls}`}>{k.v}</dd><dd className="mut3 ks">{k.s}</dd></div>
            ))}
          </dl>
        </section>

        <div className="fnr">
          <section className="card pcd" aria-labelledby="tdh">
            <div className="lch"><h2 id="tdh" className="h2 sm">Do załatwienia</h2>
              {grupy.length ? <span className="mut3">{grupy.length} {plural(grupy.length, "mecz", "mecze", "meczów")}</span> : null}
              {dluznicy.length ? <button type="button" className="b2 sm" style={{ marginLeft: "auto" }} onClick={() => setDlg({ k: "remind" })} disabled={zajety}>Przypomnij</button> : null}</div>
            {wspolne.map((p) => (
              <article className="fmecz" key={p.klucz}>
                <div className="fmecz-h">
                  <div>
                    <h3>{p.nazwa}: {kw(p.suma)}</h3>
                    <p>Jeden przelew za {p.skladki.length} {plural(p.skladki.length, "mecz", "mecze", "meczów")} ({p.skladki.map((u) => fmtDR(u.data, dane.dzis)).join(", ")}) · {opisZgloszenia(p.skladki[0].zgloszenie!)}</p>
                  </div>
                  <button type="button" className="b2 sm" aria-label={`Oznacz wpłatę: ${p.nazwa}, ${kw(p.suma)}, ${p.skladki.length} ${plural(p.skladki.length, "mecz", "mecze", "meczów")}`} onClick={() => setDlg({ k: "przelew", klucz: p.klucz })}>Oznacz wpłatę</button>
                </div>
              </article>
            ))}
            {grupy.map((m) => {
              const brak = m.osoby.reduce((a, u) => a + u.kwota, 0), rozwiniety = otwarte.includes(m.id)
              return (
                <article className="fmecz" key={m.id}>
                  <div className="fmecz-h">
                    <div>
                      <h3>{dzienMeczu(m.data, dane.dzis)}</h3>
                      <p>{m.zebrane === null ? "Rozliczony" : `Do kasy: ${kw(m.zebrane)}`} · {brak ? <span className="bad">brakuje {kw(brak)}</span> : <span className="ok">wszyscy zapłacili</span>}</p>
                    </div>
                    {m.zebrane !== null ? <Link className="b2 sm" href={`/admin/mecze?mecz=${m.id}&filtr=due`} aria-label={`Rozlicz mecz ${fmtDR(m.data, dane.dzis)}`}>Rozlicz mecz</Link> : null}
                  </div>
                  {m.osoby.length ? (
                    <details open={rozwiniety} onToggle={(e) => { const o = e.currentTarget.open; setOtwarte((l) => (o ? [...new Set(l.concat(m.id))] : l.filter((x) => x !== m.id))) }}>
                      <summary><ChevronRight className="i" aria-hidden="true" />{m.osoby.length} {plural(m.osoby.length, "osoba nie zapłaciła", "osoby nie zapłaciły", "osób nie zapłaciło")}</summary>
                      <ul>
                        {m.osoby.map((u) => (
                          <li key={u.idGracza}>
                            <span><b>{u.nazwa}</b>{u.zgloszenie ? <small>Zgłasza wpłatę: {opisZgloszenia(u.zgloszenie)}{wPrzelewie(u)}</small> : null}</span>
                            <button type="button" className="b2 sm" aria-label={`Oznacz wpłatę: ${u.nazwa}, ${kw(u.kwota)}, mecz ${fmtDR(u.data, dane.dzis)}`} onClick={() => setDlg({ k: "paid", idMeczu: u.idMeczu, idGracza: u.idGracza })}>Oznacz wpłatę</button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </article>
              )
            })}
            {!grupy.length ? <p className="mut3" style={{ margin: 0 }}>Wszystko rozliczone.</p> : null}
          </section>

          <div className="fnk">
          {dane.miesiace.length ? <KartaHali miesiace={dane.miesiace} dzis={dane.dzis} onDodaj={kosztHali} /> : null}
          <section className="card pcd" aria-labelledby="dph">
            <div className="lch"><h2 id="dph" className="h3">Depozyty zawodników</h2><span className="sp" /><span className="num tn" style={{ fontSize: 20 }}>{kw(depT)}</span></div>
            <div>
              {(wszystkieDep ? dane.depozyty : dane.depozyty.slice(0, ILE_DEPOZYTOW)).map((d) => (
                <Link className="tdr tdl" key={d.id} href={`/admin/zawodnicy?zawodnik=${d.id}`} aria-label={`${d.nazwa}, depozyt ${kw(d.saldo)} — otwórz kartę zawodnika`}>
                  <Awatar nazwa={d.nazwa} rozmiar="sm" />
                  <span className="olk trn">{d.nazwa}</span>
                  <span className="tn">{kw(d.saldo)}</span>
                  <ChevronRight className="i i18 mut3" aria-hidden="true" />
                </Link>
              ))}
            </div>
            {!wszystkieDep && dane.depozyty.length > ILE_DEPOZYTOW ? <button type="button" className="b2 sm fwiecej" onClick={() => setWszystkieDep(true)}>Pokaż wszystkie ({dane.depozyty.length})</button> : null}
            {!dane.depozyty.length ? <p className="mut3" style={{ margin: 0 }}>Nikt nie ma teraz depozytu.</p> : null}
          </section>
          </div>
        </div>

        <section className="card pcd" aria-labelledby="hih">
          <div className="lch">
            <h2 id="hih" className="h3">Historia operacji</h2><span className="sp" />
            <PrzyciskOdRazu wariant="b2" className="sm" ikona={Download} gotowe="Pobrano" onWykonaj={eksportCsv}>Eksport CSV</PrzyciskOdRazu>
            <button type="button" className="b2" onClick={() => owOpen(null)}><Plus className="i i18" aria-hidden="true" />Dodaj operację</button>
          </div>
          <div className="lcf">
            <div className="seg" role="tablist" aria-label="Rodzaj operacji">
              {([{ id: "all", l: "Wszystkie" }, { id: "in", l: "Wpływy" }, { id: "out", l: "Wydatki" }] as { id: Typ; l: string }[]).map((x) => (
                <button key={x.id} type="button" role="tab" aria-selected={ff === x.id} className={`sg ${ff === x.id ? "on" : ""}`} onClick={() => setFf(x.id)}>{x.l}</button>
              ))}
            </div>
            <div className={`ofl ${ffo ? "open" : ""}`}>
              <button type="button" className="oflb" aria-expanded={ffo} aria-controls="ffo" aria-label={`Kategoria operacji: ${biezaca.l}. ${ffo ? "Zwiń" : "Rozwiń"} listę`} onClick={() => setFfo((v) => !v)}>
                {biezaca.l}<span className="scn">{biezaca.n}</span><ChevronRight className="i i18 oflc" aria-hidden="true" />
              </button>
              <div className="ofo" id="ffo" role="group" aria-label="Kategorie operacji" aria-hidden={!ffo}>
                {opcjeKat.filter((c) => c.id !== fcat).map((c, i) => (
                  <button key={c.id} type="button" className="ofi" style={{ ["--i" as string]: i }} tabIndex={ffo ? 0 : -1} onClick={() => { setFcat(c.id); setFfo(false) }}>
                    {c.l}<span className="scn">{c.n}</span>
                  </button>
                ))}
              </div>
            </div>
            <label className="sq grow">
              <Search className="i i18" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj operacji" aria-label="Szukaj operacji" autoComplete="off" />
            </label>
          </div>
          <div role="table" aria-label="Operacje kasowe" className="otb">
            <div role="row" className="otr oth"><span role="columnheader">Data</span><span role="columnheader">Tytuł</span><span role="columnheader">Kategoria</span><span role="columnheader">Kto zbierał lub płacił</span><span role="columnheader" className="r">Kwota</span></div>
            {(wszystkieOp ? lista : lista.slice(0, ILE_OPERACJI)).map((o) => (
              <div role="row" className="otr" key={o.id}>
                <span role="cell" className="tn mut">{dataPelna(o.data)}</span>
                <span role="cell"><button type="button" className="olk" onClick={() => owOpen(o)}>{o.tytul || "Bez tytułu"}</button></span>
                <span role="cell" className="mut">{katL(o.kat)}</span>
                <span role="cell" className="mut">{o.kto || "nie podano"}</span>
                <span role="cell" className={`tn r ${o.kwota > 0 ? "pos" : ""}`}>{(o.kwota > 0 ? "+" : "") + kw(o.kwota)}</span>
              </div>
            ))}
            {!lista.length ? <p className="mut3 emp">Brak operacji dla wybranych filtrów.</p> : null}
          </div>
          {!wszystkieOp && lista.length > ILE_OPERACJI ? <button type="button" className="b2 sm fwiecej" onClick={() => setWszystkieOp(true)}>Pokaż wszystkie ({lista.length})</button> : null}
        </section>
      </div>

      {ow && f && !dlg ? (
        <div className="ov" role="dialog" aria-modal="true" aria-labelledby="owh" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); zamknijOw() } else tabWOknie(e) }}>
          <button type="button" className="ovb" aria-label="Zamknij okno operacji" tabIndex={-1} onClick={zamknijOw} />
          <section className="card dlg owd">
            <button type="button" className="xb xbc" autoFocus={!!orig} onClick={zamknijOw} aria-label="Zamknij okno operacji"><X className="i i20" aria-hidden="true" /></button>
            <div style={{ paddingRight: 48 }}><p className="tkl">{orig ? "Edycja operacji" : "Nowa operacja"}</p><h2 id="owh" className="dgt">{orig ? orig.tytul : "Dodaj operację"}</h2></div>
            <div className="seg" role="group" aria-label="Rodzaj operacji" style={{ alignSelf: "flex-start" }}>
              <button type="button" className={`sg ${f.typ === "in" ? "on" : ""}`} aria-pressed={f.typ === "in"} onClick={() => owF({ typ: "in" })}>Wpływ</button>
              <button type="button" className={`sg ${f.typ === "out" ? "on" : ""}`} aria-pressed={f.typ === "out"} onClick={() => owF({ typ: "out" })}>Wydatek</button>
            </div>
            <div className="edf two">
              <label className="fl wide">Tytuł<input className="in" autoFocus={!orig} value={f.t} maxLength={120} onChange={(e) => owF({ t: e.target.value })} placeholder="Np. Wynajem hali: styczeń" /></label>
              <label className="fl">Kwota (zł)<input className="in" type="number" min="0" step="0.01" inputMode="decimal" onWheel={(e) => e.currentTarget.blur()} value={f.amt} onChange={(e) => owF({ amt: e.target.value })} placeholder="0" /></label>
              <label className="fl">Data<input className="in" type="date" value={f.d} onChange={(e) => { if (e.target.value) owF({ d: e.target.value }) }} /></label>
              {f.typ === "out" && f.kat === "hala" ? <p className="mut3 wide" style={{ margin: 0, fontSize: 13 }}>Data decyduje, do którego miesiąca trafi koszt hali.</p> : null}
              <div className="fl wide"><span>Kategoria</span>
                <div className="pills" role="group" aria-label="Kategoria">
                  {KAT.map((c) => <button key={c.id} type="button" className={`pill sm ${f.kat === c.id ? "on" : ""}`} aria-pressed={f.kat === c.id} onClick={() => owF({ kat: c.id })}>{c.l}</button>)}
                </div>
              </div>
              <div className="fl wide"><span>{ktoL(f)}</span>
                <Wybierak
                  tryb="pole" opcje={osobyOpcje} wybrana={f.idKto ?? f.kto} ph="Szukaj osoby" brak="Nikt nie pasuje do wpisanego tekstu." aria="Osoba"
                  etykieta={f.kto || "Wybierz osobę"} podpis={f.idKto && dane.osoby.find((o) => o.id === f.idKto)?.admin ? "Administrator" : ""}
                  onWybierz={(id) => owF(id === PRZELEW ? { kto: PRZELEW, idKto: null } : { kto: dane.osoby.find((o) => o.id === id)?.nazwa ?? "", idKto: id })}
                />
              </div>
            </div>
            <div className="pwf">
              {orig ? <button type="button" className="b2 sm dng" onClick={() => setDlg({ k: "opdel" })}>Usuń operację</button> : null}
              <span className="sp" />
              <button type="button" className="b2" onClick={zamknijOw}>Anuluj</button>
              <PrzyciskGlowny ikona={Check} disabled={zapisDis} onClick={() => setDlg({ k: "opsave" })}>Zapisz</PrzyciskGlowny>
            </div>
          </section>
        </div>
      ) : null}
      <OknoPotwierdzenia dane={okno()} onZamknij={() => setDlg(null)} faza={akcja.faza} />
    </>
  )
}
