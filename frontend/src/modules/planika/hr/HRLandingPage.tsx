import { Link, useNavigate } from 'react-router-dom';
import {
  FiUsers,
  FiHome,
  FiBriefcase,
  FiUserPlus,
  FiFileText,
  FiClipboard,
  FiClock,
  FiCalendar,
  FiBookOpen,
  FiStar,
  FiAward,
  FiUserMinus,
  FiBarChart2,
  FiGrid,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';

export type HRSectionKey =
  | 'dashboard'
  | 'employees'
  | 'departments'
  | 'ats'
  | 'onboarding'
  | 'contracts'
  | 'decisions'
  | 'attendance'
  | 'leaves'
  | 'education'
  | 'talent'
  | 'evaluations'
  | 'offboarding'
  | 'reports';

type PanelColor =
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'cyan'
  | 'amber'
  | 'rose'
  | 'slate'
  | 'blue'
  | 'green'
  | 'orange'
  | 'lime'
  | 'indigo'
  | 'red'
  | 'stone';

interface HRPanel {
  id: HRSectionKey;
  title: string;
  subtitle: string;
  description: string;
  action: string;
  icon: IconType;
  color: PanelColor;
}

export const HR_PANELS: HRPanel[] = [
  {
    id: 'dashboard',
    title: 'Pregled',
    subtitle: 'Dashboard',
    description: 'Statistike, alarmi i brzi uvid u stanje ljudskih resursa.',
    action: 'Otvori pregled',
    icon: FiBarChart2,
    color: 'emerald',
  },
  {
    id: 'ats',
    title: 'ATS',
    subtitle: 'Zapošljavanje',
    description: 'Pozicije, kandidati, intervjui i ponude kroz cijeli proces selekcije.',
    action: 'Otvori ATS',
    icon: FiBriefcase,
    color: 'cyan',
  },
  {
    id: 'onboarding',
    title: 'Onboarding',
    subtitle: 'Prijem',
    description: 'Vođenje prijema novih zaposlenika i checkliste uključivanja.',
    action: 'Otvori onboarding',
    icon: FiUserPlus,
    color: 'amber',
  },
  {
    id: 'contracts',
    title: 'Ugovori',
    subtitle: 'Dokumentacija',
    description: 'Ugovori o radu, aneksi i praćenje važenja ugovorne dokumentacije.',
    action: 'Otvori ugovore',
    icon: FiFileText,
    color: 'rose',
  },
  {
    id: 'employees',
    title: 'Zaposleni',
    subtitle: 'Kartoteka',
    description: 'Upravljanje zaposlenicima, profilima, statusima i osnovnim podacima.',
    action: 'Otvori zaposlene',
    icon: FiUsers,
    color: 'teal',
  },
  {
    id: 'departments',
    title: 'Odjeli',
    subtitle: 'Organizacija',
    description: 'Organizacijska struktura, odjeli i hijerarhija odgovornosti.',
    action: 'Otvori odjele',
    icon: FiHome,
    color: 'sky',
  },
  {
    id: 'attendance',
    title: 'Evidencije rada',
    subtitle: 'Radno vrijeme',
    description: 'Praćenje radnog vremena, prisutnosti i evidencija sati.',
    action: 'Otvori evidencije',
    icon: FiClock,
    color: 'blue',
  },
  {
    id: 'leaves',
    title: 'Odsustva',
    subtitle: 'Godišnji i bolovanja',
    description: 'Zahtjevi, odobravanja i pregled godišnjih odmora i bolovanja.',
    action: 'Otvori odsustva',
    icon: FiCalendar,
    color: 'green',
  },
  {
    id: 'evaluations',
    title: 'Evaluacije',
    subtitle: 'Performanse',
    description: 'Ocjene, GO/NO-GO procesi i praćenje performansi zaposlenika.',
    action: 'Otvori evaluacije',
    icon: FiAward,
    color: 'indigo',
  },
  {
    id: 'education',
    title: 'Edukacije',
    subtitle: 'Razvoj',
    description: 'Obuke, trening programi i praćenje edukacija zaposlenika.',
    action: 'Otvori edukacije',
    icon: FiBookOpen,
    color: 'orange',
  },
  {
    id: 'talent',
    title: 'Talent Management',
    subtitle: 'Talenti',
    description: 'Identifikacija talenata, karijerne putanje i nasljeđivanje pozicija.',
    action: 'Otvori talente',
    icon: FiStar,
    color: 'lime',
  },
  {
    id: 'decisions',
    title: 'Rješenja i odluke',
    subtitle: 'Formalni akti',
    description: 'Evidencija rješenja, odluka i službenih akata u HR procesu.',
    action: 'Otvori rješenja',
    icon: FiClipboard,
    color: 'slate',
  },
  {
    id: 'offboarding',
    title: 'Offboarding',
    subtitle: 'Odlazak',
    description: 'Procesi odlaska, checkliste i formalno zatvaranje radnog odnosa.',
    action: 'Otvori offboarding',
    icon: FiUserMinus,
    color: 'red',
  },
  {
    id: 'reports',
    title: 'Izvještaji',
    subtitle: 'Analitika',
    description: 'Headcount, fluktuacija, odsustva i ostali HR izvještaji.',
    action: 'Otvori izvještaje',
    icon: FiGrid,
    color: 'stone',
  },
];

const colorStyles: Record<
  PanelColor,
  { bg: string; icon: string; ring: string; gradient: string; art: string }
> = {
  emerald: {
    bg: 'bg-emerald-500/10',
    icon: 'text-emerald-600 dark:text-emerald-400',
    ring: 'group-hover:ring-emerald-200 dark:group-hover:ring-emerald-900/50',
    gradient: 'from-emerald-500/20 via-teal-400/10 to-green-300/10',
    art: '#10b981',
  },
  teal: {
    bg: 'bg-teal-500/10',
    icon: 'text-teal-600 dark:text-teal-400',
    ring: 'group-hover:ring-teal-200 dark:group-hover:ring-teal-900/50',
    gradient: 'from-teal-500/20 via-cyan-400/10 to-emerald-300/10',
    art: '#14b8a6',
  },
  sky: {
    bg: 'bg-sky-500/10',
    icon: 'text-sky-600 dark:text-sky-400',
    ring: 'group-hover:ring-sky-200 dark:group-hover:ring-sky-900/50',
    gradient: 'from-sky-500/20 via-blue-400/10 to-cyan-300/10',
    art: '#0ea5e9',
  },
  cyan: {
    bg: 'bg-cyan-500/10',
    icon: 'text-cyan-600 dark:text-cyan-400',
    ring: 'group-hover:ring-cyan-200 dark:group-hover:ring-cyan-900/50',
    gradient: 'from-cyan-500/20 via-sky-400/10 to-teal-300/10',
    art: '#06b6d4',
  },
  amber: {
    bg: 'bg-amber-500/10',
    icon: 'text-amber-600 dark:text-amber-400',
    ring: 'group-hover:ring-amber-200 dark:group-hover:ring-amber-900/50',
    gradient: 'from-amber-500/20 via-orange-400/10 to-yellow-300/10',
    art: '#f59e0b',
  },
  rose: {
    bg: 'bg-rose-500/10',
    icon: 'text-rose-600 dark:text-rose-400',
    ring: 'group-hover:ring-rose-200 dark:group-hover:ring-rose-900/50',
    gradient: 'from-rose-500/20 via-pink-400/10 to-orange-300/10',
    art: '#f43f5e',
  },
  slate: {
    bg: 'bg-slate-500/10',
    icon: 'text-slate-600 dark:text-slate-300',
    ring: 'group-hover:ring-slate-200 dark:group-hover:ring-slate-700/50',
    gradient: 'from-slate-500/20 via-gray-400/10 to-stone-300/10',
    art: '#64748b',
  },
  blue: {
    bg: 'bg-blue-500/10',
    icon: 'text-blue-600 dark:text-blue-400',
    ring: 'group-hover:ring-blue-200 dark:group-hover:ring-blue-900/50',
    gradient: 'from-blue-500/20 via-sky-400/10 to-indigo-300/10',
    art: '#3b82f6',
  },
  green: {
    bg: 'bg-green-500/10',
    icon: 'text-green-600 dark:text-green-400',
    ring: 'group-hover:ring-green-200 dark:group-hover:ring-green-900/50',
    gradient: 'from-green-500/20 via-emerald-400/10 to-lime-300/10',
    art: '#22c55e',
  },
  orange: {
    bg: 'bg-orange-500/10',
    icon: 'text-orange-600 dark:text-orange-400',
    ring: 'group-hover:ring-orange-200 dark:group-hover:ring-orange-900/50',
    gradient: 'from-orange-500/20 via-amber-400/10 to-yellow-300/10',
    art: '#f97316',
  },
  lime: {
    bg: 'bg-lime-500/10',
    icon: 'text-lime-700 dark:text-lime-400',
    ring: 'group-hover:ring-lime-200 dark:group-hover:ring-lime-900/50',
    gradient: 'from-lime-500/20 via-green-400/10 to-emerald-300/10',
    art: '#84cc16',
  },
  indigo: {
    bg: 'bg-indigo-500/10',
    icon: 'text-indigo-600 dark:text-indigo-400',
    ring: 'group-hover:ring-indigo-200 dark:group-hover:ring-indigo-900/50',
    gradient: 'from-indigo-500/20 via-blue-400/10 to-sky-300/10',
    art: '#6366f1',
  },
  red: {
    bg: 'bg-red-500/10',
    icon: 'text-red-600 dark:text-red-400',
    ring: 'group-hover:ring-red-200 dark:group-hover:ring-red-900/50',
    gradient: 'from-red-500/20 via-rose-400/10 to-orange-300/10',
    art: '#ef4444',
  },
  stone: {
    bg: 'bg-stone-500/10',
    icon: 'text-stone-600 dark:text-stone-300',
    ring: 'group-hover:ring-stone-200 dark:group-hover:ring-stone-700/50',
    gradient: 'from-stone-500/20 via-neutral-400/10 to-zinc-300/10',
    art: '#78716c',
  },
};

export function getHRPanel(section: string | undefined): HRPanel | undefined {
  return HR_PANELS.find((panel) => panel.id === section);
}

export default function HRLandingPage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-gray-200 bg-gradient-to-br from-white via-emerald-50/50 to-teal-50/35 px-4 py-3 shadow-sm dark:border-dark-700 dark:from-dark-800 dark:via-dark-800 dark:to-dark-900 sm:px-5">
        <Link
          to="/planika"
          className="inline-block text-xs text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
        >
          ← Planika
        </Link>
        <h1 className="mt-1 text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">
          Ljudski resursi
        </h1>
        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
          Odaberite modul. Svi radni tokovi su na jednom ekranu.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7">
        {HR_PANELS.map((panel) => {
          const styles = colorStyles[panel.color];
          const Icon = panel.icon;

          return (
            <button
              key={panel.id}
              type="button"
              onClick={() => navigate(`/planika/hr/${panel.id}`)}
              className={`group flex min-h-[4.5rem] items-start gap-2 rounded-xl border border-gray-200/80 bg-white p-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:ring-2 dark:border-dark-700 dark:bg-dark-800 ${styles.ring}`}
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${styles.bg}`}>
                <Icon className={styles.icon} size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                  {panel.title}
                </h3>
                <p className="line-clamp-2 text-[11px] leading-snug text-gray-500 dark:text-gray-400">
                  {panel.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

