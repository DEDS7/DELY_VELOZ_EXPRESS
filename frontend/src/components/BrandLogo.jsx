import { Zap } from 'lucide-react';

export default function BrandLogo({ compact = false, lightText = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex items-center justify-center w-9 h-9 rounded-lg bg-[#FACC15] text-[#111827] font-black tracking-tighter shadow-sm border border-[#EAB308]">
        <span className="text-sm leading-none">DV</span>
        <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#DC2626] flex items-center justify-center border border-white dark:border-zinc-900">
          <Zap className="w-2 h-2 text-white fill-white" />
        </span>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`font-black tracking-tight text-sm sm:text-base ${lightText ? 'text-white' : 'text-zinc-900 dark:text-zinc-100'}`}>
            DELY VELOZ <span className="text-[#EAB308]">EXPRESS</span>
          </div>
          <div className={`text-[10px] font-semibold tracking-wide uppercase ${lightText ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
            Juliaca • Azángaro • Lampa
          </div>
        </div>
      )}
    </div>
  );
}
