export const inputCls =
  'w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3.5 py-2.5 text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:ring-2 focus:ring-[#FACC15] focus:border-[#EAB308] focus:outline-none transition';

export const labelCls = 'block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5';

export function PageHeader({ icon: Icon, title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 pb-2">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5 text-zinc-900 dark:text-white">
          {Icon ? <Icon className="w-5 h-5 text-[#EAB308] shrink-0" /> : null}
          <span>{title}</span>
        </h2>
        {subtitle ? (
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-2xl">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}

export function TabBar({ tabs, activeTab, onChange }) {
  return (
    <div
      role="tablist"
      className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3 overflow-x-auto"
    >
      {tabs.map((t) => {
        const active = activeTab === t.id;
        const dangerActive = t.tone === 'danger' && active;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
              dangerActive
                ? 'bg-[#DC2626] text-white shadow-xs'
                : active
                  ? 'bg-[#111827] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#111827] shadow-xs'
                  : 'bg-white dark:bg-[#111827] text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:border-[#EAB308] hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <span>{t.label}</span>
            {typeof t.count === 'number' ? (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                  dangerActive
                    ? 'bg-white/20 text-white'
                    : active
                      ? 'bg-[#FACC15]/20 text-[#FACC15] dark:bg-[#111827]/15 dark:text-[#111827]'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {t.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function SectionCard({ title, icon: Icon, actions, children, className = '' }) {
  return (
    <section
      className={`bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden ${className}`}
    >
      {title || actions ? (
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2 text-zinc-900 dark:text-white">
            {Icon ? <Icon className="w-4 h-4 text-[#EAB308] shrink-0" /> : null}
            <span>{title}</span>
          </h3>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
