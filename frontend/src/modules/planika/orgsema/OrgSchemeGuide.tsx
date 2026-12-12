import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, ClipboardList, Layers, Lock, Monitor, FileText } from 'lucide-react';

const STEPS = [
  {
    id: 'place',
    title: 'Odjel i radno mjesto',
    lead: 'Prvo kažete gdje radite i kako se zove vaše mjesto.',
    points: ['Odjel birate iz liste koja već postoji u sistemu.', 'Radno mjesto upisujete svojim riječima.', 'Sačuvajte prije nego dodate posao.'],
  },
  {
    id: 'job',
    title: 'Jedan posao',
    lead: 'Svaki posao je zasebna kartica sa nazivom, opisom i načinom rada.',
    points: ['Naziv je kratak, opis objašnjava šta tačno radite.', 'Način: elektronski, papirno ili kombinovano.', 'Učestalost: svaki dan, sedmica, kvartal, godina ili po potrebi.'],
  },
  {
    id: 'phases',
    title: 'Faze ispod posla',
    lead: 'Posao se lomi na korake. Svaka faza ima svoj redoslijed i svoju učestalost.',
    points: ['Faze stoje jedna ispod druge, numerisane.', 'Možete dodati više faza u isti posao.', 'Fazu i posao možete kasnije izmijeniti ili obrisati.'],
  },
  {
    id: 'preview',
    title: 'Pregled poslova',
    lead: 'Prije zaključavanja otvorite karticu Pregled poslova i pročitajte cijelu šemu.',
    points: ['Vidite odjel, radno mjesto, sve poslove i sve faze.', 'Opis posla i opis faze su tu.', 'Možete se vratiti na unos i popraviti tekst.'],
  },
  {
    id: 'lock',
    title: 'Zaključavanje',
    lead: 'Kad je pregled tačan, šemu zaključate. Poslije toga je mijenja samo administrator.',
    points: ['Dugme je na pregledu: Zaključaj nakon pregleda.', 'Ako treba izmjena, pošaljite zahtjev za otključavanje.', 'Vi i dalje možete čitati svoje poslove.'],
  },
] as const;

export default function OrgSchemeGuide() {
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  return (
    <section className="overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-sm dark:border-indigo-900/40 dark:bg-dark-800">
      <div className="border-b border-indigo-100 bg-gradient-to-r from-indigo-600 to-sky-500 px-5 py-4 text-white dark:border-indigo-900">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-100">Uputstvo</p>
        <h2 className="mt-1 text-xl font-bold">Kako se popunjava organizaciona šema</h2>
      </div>

      <div className="grid gap-0 lg:grid-cols-[240px_minmax(0,1fr)]">
        <ol className="flex gap-2 overflow-x-auto border-b border-gray-100 p-3 lg:block lg:space-y-1 lg:border-b-0 lg:border-r lg:p-4 dark:border-dark-700">
          {STEPS.map((item, index) => {
            const active = index === step;
            return (
              <li key={item.id} className="min-w-[11rem] lg:min-w-0">
                <button
                  type="button"
                  onClick={() => setStep(index)}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-700 hover:bg-indigo-50 dark:text-gray-200 dark:hover:bg-dark-700'
                  }`}
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${active ? 'bg-white/20' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200'}`}>
                    {index + 1}
                  </span>
                  {item.title}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Korak {step + 1} od {STEPS.length}</p>
                <h3 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{current.title}</h3>
                <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">{current.lead}</p>
                <ul className="mt-4 space-y-2">
                  {current.points.map((point) => (
                    <li key={point} className="flex gap-2 text-sm text-gray-700 dark:text-gray-200">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    disabled={step === 0}
                    onClick={() => setStep((value) => value - 1)}
                    className="rounded-xl border border-gray-200 px-3 py-2 text-sm disabled:opacity-40 dark:border-dark-600"
                  >
                    Nazad
                  </button>
                  <button
                    type="button"
                    disabled={step === STEPS.length - 1}
                    onClick={() => setStep((value) => value + 1)}
                    className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
                  >
                    Dalje
                  </button>
                </div>
              </div>
              <GuideSketch stepId={current.id} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function GuideSketch({ stepId }: { stepId: (typeof STEPS)[number]['id'] }) {
  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-900 dark:bg-indigo-950/30">
      {stepId === 'place' && (
        <div className="space-y-2">
          <SketchLabel icon={Building2} text="Odjel" />
          <SketchBar text="Maloprodaja" hot />
          <SketchLabel icon={Building2} text="Radno mjesto" />
          <SketchBar text="Referent nabave" hot />
          <div className="ml-auto w-fit rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white">Sačuvaj</div>
        </div>
      )}
      {stepId === 'job' && (
        <div className="space-y-2 rounded-xl bg-white p-3 shadow-sm dark:bg-dark-800">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Obrada računa</p>
          <p className="text-xs leading-5 text-gray-500">Provjera ulaznih računa i knjiženje u sistem.</p>
          <div className="flex flex-wrap gap-1">
            <Pill icon={Monitor} text="Elektronski" hot />
            <Pill icon={FileText} text="Papirno" />
            <Pill icon={Layers} text="Kombinovano" />
          </div>
          <p className="text-[11px] text-indigo-700 dark:text-indigo-300">Svakodnevno</p>
        </div>
      )}
      {stepId === 'phases' && (
        <ol className="space-y-3 border-l-2 border-indigo-300 pl-4">
          {['Zaprimanje računa', 'Kontrola iznosa', 'Knjiženje'].map((title, index) => (
            <li key={title} className="relative">
              <span className="absolute -left-[1.35rem] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-semibold text-white">
                {index + 1}
              </span>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{title}</p>
              <p className="text-[11px] text-indigo-700 dark:text-indigo-300">{index === 2 ? 'Sedmično' : 'Svakodnevno'}</p>
            </li>
          ))}
        </ol>
      )}
      {stepId === 'preview' && (
        <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-dark-800">
          <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
            <ClipboardList className="h-4 w-4" />
            <p className="text-xs font-semibold uppercase tracking-wide">Pregled poslova</p>
          </div>
          <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">1. Obrada računa</p>
          <p className="text-xs text-gray-500">Elektronski · svakodnevno</p>
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">1. Zaprimanje · 2. Kontrola · 3. Knjiženje</p>
        </div>
      )}
      {stepId === 'lock' && (
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-200">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-gray-900 dark:text-white">Šema je spremna</p>
          <div className="rounded-xl bg-amber-600 px-3 py-2 text-xs font-medium text-white">Zaključaj nakon pregleda</div>
        </div>
      )}
    </div>
  );
}

function SketchLabel({ icon: Icon, text }: { icon: typeof Building2; text: string }) {
  return (
    <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-gray-500">
      <Icon className="h-3.5 w-3.5" />
      {text}
    </p>
  );
}

function SketchBar({ text, hot }: { text: string; hot?: boolean }) {
  return (
    <div className={`rounded-lg px-3 py-2 text-sm ${hot ? 'bg-white ring-2 ring-indigo-400 dark:bg-dark-800' : 'bg-white/70 dark:bg-dark-800'}`}>
      {text}
    </div>
  );
}

function Pill({ icon: Icon, text, hot }: { icon: typeof Monitor; text: string; hot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${hot ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 dark:bg-dark-700 dark:text-gray-300'}`}>
      <Icon className="h-3 w-3" />
      {text}
    </span>
  );
}
