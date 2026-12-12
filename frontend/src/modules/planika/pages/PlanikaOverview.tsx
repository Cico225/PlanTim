import { PLANIKA_SUBMODULES } from '../constants';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

const colorStyles: Record<string, { bg: string; icon: string; ring: string }> = {
  orange: {
    bg: 'bg-orange-500/10',
    icon: 'text-orange-600 dark:text-orange-400',
    ring: 'hover:ring-orange-200 dark:hover:ring-orange-900/50',
  },
  teal: {
    bg: 'bg-teal-500/10',
    icon: 'text-teal-600 dark:text-teal-400',
    ring: 'hover:ring-teal-200 dark:hover:ring-teal-900/50',
  },
  pink: {
    bg: 'bg-pink-500/10',
    icon: 'text-pink-600 dark:text-pink-400',
    ring: 'hover:ring-pink-200 dark:hover:ring-pink-900/50',
  },
  purple: {
    bg: 'bg-purple-500/10',
    icon: 'text-purple-600 dark:text-purple-400',
    ring: 'hover:ring-purple-200 dark:hover:ring-purple-900/50',
  },
  green: {
    bg: 'bg-green-500/10',
    icon: 'text-green-600 dark:text-green-400',
    ring: 'hover:ring-green-200 dark:hover:ring-green-900/50',
  },
  yellow: {
    bg: 'bg-yellow-500/10',
    icon: 'text-yellow-600 dark:text-yellow-400',
    ring: 'hover:ring-yellow-200 dark:hover:ring-yellow-900/50',
  },
  indigo: {
    bg: 'bg-indigo-500/10',
    icon: 'text-indigo-600 dark:text-indigo-400',
    ring: 'hover:ring-indigo-200 dark:hover:ring-indigo-900/50',
  },
};

export default function PlanikaOverview() {
  const { t } = useTranslation();

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] flex-col gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-gray-900 dark:text-white">{t('planika.title')}</h1>
          <p className="truncate text-sm text-gray-500 dark:text-gray-400">Moduli Planika operacija</p>
        </div>
        <Link
          to="/uputstvo"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-medium text-orange-800 hover:bg-orange-100 dark:border-orange-800/50 dark:bg-orange-950/40 dark:text-orange-200"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Uputstvo
        </Link>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 lg:grid-cols-4">
        {PLANIKA_SUBMODULES.map((submodule, index) => {
          const styles = colorStyles[submodule.color] ?? colorStyles.orange;
          return (
            <motion.div
              key={submodule.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.03 }}
            >
              <Link
                to={submodule.route}
                className={`group flex h-full items-start gap-2.5 rounded-xl border border-gray-200 bg-white p-2.5 ring-1 ring-transparent transition hover:-translate-y-0.5 hover:shadow-md dark:border-dark-700 dark:bg-dark-800 ${styles.ring}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${styles.bg}`}>
                  <submodule.icon className={styles.icon} size={15} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {t(submodule.nameKey)}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-gray-500 dark:text-gray-400">
                    {t(submodule.descriptionKey)}
                  </span>
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
