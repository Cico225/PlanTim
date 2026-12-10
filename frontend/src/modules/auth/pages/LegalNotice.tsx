import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

const UPDATED = '10. decembar 2026.';

function Article({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <article>
      <h3 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
        {n}. {title}
      </h3>
      <div className="mt-1 space-y-1.5 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
        {children}
      </div>
    </article>
  );
}

export default function LegalNotice() {
  const { hash } = useLocation();

  useEffect(() => {
    const id = hash.replace('#', '');
    if (!id) return;
    const node = document.getElementById(id);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [hash]);

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-5 text-gray-800 dark:bg-gray-950 dark:text-gray-100 sm:px-5 sm:py-8">
      <div className="mx-auto max-w-3xl">
        <div className="sticky top-2 z-10 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/95 px-3 py-2 text-xs shadow-sm backdrop-blur dark:border-gray-700 dark:bg-gray-900/95">
          <Link to="/login" className="font-medium text-primary-700 hover:underline dark:text-primary-300">
            ← Nazad na prijavu
          </Link>
          <nav className="flex gap-3 text-[12px]">
            <a href="#pravila" className="text-gray-600 hover:text-primary-700 dark:text-gray-300 dark:hover:text-primary-300">
              Pravila korištenja
            </a>
            <a href="#privatnost" className="text-gray-600 hover:text-primary-700 dark:text-gray-300 dark:hover:text-primary-300">
              Politika privatnosti
            </a>
          </nav>
        </div>

        <header className="mb-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm dark:border-gray-700 dark:bg-gray-900 sm:px-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">
            PlanTim · Planika
          </p>
          <h1 className="mt-1 text-lg font-semibold text-gray-900 dark:text-white sm:text-xl">
            Pravila korištenja i politika privatnosti
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
            Jedan dokument za korisnike platforme. Obrada ličnih podataka usklađena je sa Zakonom o
            zaštiti ličnih podataka („Službeni glasnik BiH“, br. 12/25). Taj zakon usklađuje pravo
            Bosne i Hercegovine sa Uredbom (EU) 2016/679, a nadzor vodi Agencija za zaštitu ličnih
            podataka u Bosni i Hercegovini.
          </p>
          <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">Ažurirano: {UPDATED}</p>
        </header>

        <div className="space-y-4">
          <section
            id="pravila"
            className="scroll-mt-16 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm dark:border-gray-700 dark:bg-gray-900 sm:px-6 sm:py-5"
          >
            <p className="text-[11px] font-medium uppercase tracking-wide text-primary-700 dark:text-primary-300">
              Dio I
            </p>
            <h2 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Pravila korištenja</h2>
            <div className="space-y-3">
              <Article n="1" title="PlanTim">
                <p>
                  PlanTim je interna poslovna platforma Planike za projekte, dokumente, komunikaciju,
                  ljudske resurse, maloprodaju, finansije i povezane poslovne procese. Pristup imaju
                  osobe kojima je nalog dodijeljen.
                </p>
              </Article>
              <Article n="2" title="Prihvatanje">
                <p>
                  Prijava na platformu znači da prihvatate ova pravila. Ako se s njima ne slažete,
                  nemojte koristiti nalog. Prihvat pravila nije saglasnost za svaku obradu ličnih
                  podataka: pravni osnov obrade naveden je u politici privatnosti.
                </p>
              </Article>
              <Article n="3" title="Nalog">
                <p>Korisnik čuva lozinku, ne dijeli pristup i odmah javlja sumnju na neovlaštenu prijavu. Za radnje sa svog naloga odgovara korisnik, osim ako dokaže da nalog nije koristio.</p>
              </Article>
              <Article n="4" title="Dozvoljena upotreba">
                <p>Platforma se koristi za poslove Planike. Nije dozvoljeno unositi nezakonit sadržaj, zaobilaziti ovlaštenja, ometati rad sistema niti unositi štetan kod.</p>
              </Article>
              <Article n="5" title="Sadržaj">
                <p>
                  Poslovni zapisi nastali u radu ostaju u evidencijama Planike koliko to nalažu svrha
                  i propisi. Korisnik ne smije iznositi tuđe lične podatke izvan ovlaštenja.
                </p>
              </Article>
              <Article n="6" title="Dostupnost">
                <p>
                  Platforma se održava u okviru razumne poslovne pažnje. Planirani prekidi, kvar ili
                  viša sila mogu privremeno ograničiti pristup. Korisnik čuva važne radne verzije
                  prema uputi organizacije.
                </p>
              </Article>
              <Article n="7" title="Prestanak pristupa">
                <p>
                  Pristup prestaje kad prestane potreba za nalogom, na zahtjev ovlaštenog lica ili ako
                  se pravila ozbiljno krše. Prestanak naloga ne briše podatke koje zakon nalaže čuvati.
                </p>
              </Article>
              <Article n="8" title="Izmjene i pravo">
                <p>
                  O bitnoj izmjeni pravila korisnici se obavještavaju na platformi prije primjene, osim
                  kad izmjenu nalaže zakon. Na korištenje se primjenjuje pravo Bosne i Hercegovine.
                </p>
              </Article>
            </div>
          </section>

          <section
            id="privatnost"
            className="scroll-mt-16 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm dark:border-gray-700 dark:bg-gray-900 sm:px-6 sm:py-5"
          >
            <p className="text-[11px] font-medium uppercase tracking-wide text-primary-700 dark:text-primary-300">
              Dio II
            </p>
            <h2 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Politika privatnosti</h2>
            <div className="space-y-3">
              <Article n="1" title="Kontrolor podataka">
                <p>
                  Kontrolor podataka je Planika, za platformu PlanTim. Zahtjev u vezi s ličnim
                  podacima šalje se na{' '}
                  <a href="mailto:zastitapodataka@planika.ba" className="text-primary-700 underline dark:text-primary-300">
                    zastitapodataka@planika.ba
                  </a>
                  . Ako je imenovan službenik za zaštitu ličnih podataka, isti kanal služi i za
                  obraćanje službeniku (čl. 15. i 39. Zakona).
                </p>
              </Article>
              <Article n="2" title="Koji se podaci obrađuju">
                <ul className="list-disc space-y-1 pl-4">
                  <li>identitet i nalog: ime, e-pošta, uloga, ovlaštenja, šifrovana lozinka;</li>
                  <li>poslovni sadržaj koji korisnik unese u module kojima ima pristup;</li>
                  <li>tehnički zapisi prijave: vrijeme, IP adresa i osnovni podatak o uređaju, radi sigurnosti naloga.</li>
                </ul>
                <p>
                  Posebne kategorije podataka iz čl. 11. Zakona (zdravlje, biometrija i slično) ne
                  obrađuju se, osim ako poseban modul to traži radi zakonske obaveze iz radnog ili
                  socijalnog prava, uz ograničen pristup.
                </p>
              </Article>
              <Article n="3" title="Svrha i pravni osnov">
                <p>Obrada je zakonita samo na osnovu iz čl. 8. Zakona:</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>korištenje naloga i izvršavanje poslovnog ili radnog odnosa;</li>
                  <li>zakonske obaveze, uključujući radne i računovodstvene rokove čuvanja;</li>
                  <li>legitimni interes: zaštita naloga, sprečavanje zloupotrebe i sigurnost sistema, kad taj interes ne preteže nad pravima nosioca podataka.</li>
                </ul>
                <p>
                  Saglasnost (čl. 9) traži se samo za obradu koja nije neophodna za nalog. Saglasnost
                  se može povući jednako jednostavno kao što je data. Povlačenje ne dira zakonitost
                  obrade do tog trenutka niti obradu koja ima drugi pravni osnov.
                </p>
              </Article>
              <Article n="4" title="Načela">
                <p>
                  Podaci se obrađuju zakonito, pošteno i transparentno, samo za određenu svrhu, u
                  nužnom obimu, tačno, uz ograničeno čuvanje i uz mjere cjelovitosti i povjerljivosti
                  (čl. 7). Planika mora moći pokazati tu usklađenost.
                </p>
              </Article>
              <Article n="5" title="Primaoci">
                <p>
                  Podaci su vidljivi ovlaštenim korisnicima u granicama uloge. Obrađivači (smještaj
                  sistema, e-pošta i slične usluge) rade po uputi kontrolora (čl. 30). Organima se
                  podaci daju kad to zakon nalaže. Podaci se ne prodaju.
                </p>
                <p>
                  Prijenos u drugu državu ili međunarodnu organizaciju radi se samo uz uslove Zakona,
                  uključujući odluku o adekvatnosti ili odgovarajuće zaštitne mjere.
                </p>
              </Article>
              <Article n="6" title="Rok čuvanja">
                <p>
                  Podaci se čuvaju dok traje svrha, a poslije toga dok traje zakonski rok (rad,
                  računovodstvo, spor). Zatim se brišu ili anonimiziraju. Sigurnosni zapisi prijave
                  čuvaju se samo koliko je potrebno da se utvrdi neovlašten pristup, pa se brišu.
                </p>
              </Article>
              <Article n="7" title="Prava nosioca podataka">
                <p>Po čl. 17. do 24. Zakona možete tražiti:</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>pristup podacima i informaciju o obradi;</li>
                  <li>ispravku netačnog i dopunu nepotpunog podatka;</li>
                  <li>brisanje, kad je ispunjen uslov iz čl. 19;</li>
                  <li>ograničenje obrade;</li>
                  <li>prenosivost, kad se obrada zasniva na saglasnosti ili ugovoru i vrši automatski;</li>
                  <li>prigovor na obradu zasnovanu na legitimnom interesu;</li>
                  <li>da odluka sa pravnim učinkom ne bude zasnovana isključivo na automatizovanoj obradi.</li>
                </ul>
                <p>
                  Odgovor se daje bez nepotrebnog odgađanja, a najkasnije za 30 dana. Rok se može
                  produžiti za još 60 dana uz obrazloženje (čl. 14). Prvi zahtjev je bez naknade, osim
                  ako je očito neosnovan ili pretjeran. PlanTim ne donosi odluke o vama isključivo
                  automatskom obradom.
                </p>
              </Article>
              <Article n="8" title="Sigurnost i povreda podataka">
                <p>
                  Pristup je ograničen ovlaštenjem, lozinka se ne čuva u čitljivom obliku, a prenos je
                  zaštićen (čl. 34). Ako povreda ličnih podataka vjerovatno ugrožava prava, Agencija se
                  obavještava bez odgađanja, a ako je moguće najkasnije za 72 sata (čl. 35). Nosioca
                  podataka se obavještava kad povreda vjerovatno nosi visok rizik (čl. 36).
                </p>
              </Article>
              <Article n="9" title="Kolačići">
                <p>
                  Koriste se samo kolačići i lokalna pohrana potrebni za prijavu i za postavke koje
                  sami izaberete (tema i jezik). Ne koriste se za oglašavanje.
                </p>
              </Article>
              <Article n="10" title="Maloljetnici">
                <p>
                  Platforma nije namijenjena djeci. Za uslugu informacionog društva saglasnost djeteta
                  mlađeg od 16 godina mora dati ili odobriti roditelj, usvojilac ili staratelj (čl. 10).
                </p>
              </Article>
              <Article n="11" title="Prigovor i sud">
                <p>
                  Prigovor zbog obrade možete podnijeti Agenciji za zaštitu ličnih podataka u Bosni i
                  Hercegovini, Dubrovačka 6, Sarajevo, tel. +387 33 726 250,{' '}
                  <a href="mailto:azlpinfo@azlp.ba" className="text-primary-700 underline dark:text-primary-300">
                    azlpinfo@azlp.ba
                  </a>{' '}
                  (čl. 108). Zadržavate i pravo na sudsku zaštitu protiv kontrolora (čl. 110) i na
                  naknadu štete (čl. 112).
                </p>
              </Article>
            </div>
          </section>
        </div>

        <p className="mt-4 px-1 text-center text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
          Zahtjev za ostvarivanje prava pošaljite na zastitapodataka@planika.ba. U zahtjevu navedite ime, e-poštu
          naloga i koje pravo tražite.
        </p>
      </div>
    </div>
  );
}
