import type { CoreSnapshot } from '../core/aether';
import { aether } from '../core/aether';
import { fmtUptime } from '../utils/format';

export function AetherMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 2 28 9v14L16 30 4 23V9z" fill="none" stroke="#00ffa3" strokeWidth="1.4" opacity="0.9" />
      <path d="M16 8.5 22.5 20h-13z" fill="none" stroke="#c9d6cf" strokeWidth="1.05" opacity="0.7" />
      <circle cx="16" cy="16.4" r="2" fill="#00ffa3" className="logo-pulse" style={{ transformOrigin: 'center' }} />
    </svg>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 first:pl-0 last:pr-0">
      <span className="font-mono text-[8.5px] tracking-[0.28em] text-muted">{label}</span>
      <span className="font-mono text-[13px] font-medium leading-none" style={{ color: color ?? '#c9d6cf' }}>
        {value}
      </span>
    </div>
  );
}

const btnBase =
  'border px-2.5 py-1.5 font-mono text-[9.5px] tracking-[0.18em] transition-colors duration-200 select-none';

export function TopBar({ snap }: { snap: CoreSnapshot }) {
  const errors = snap.modules.filter((m) => m.status === 'error').length;
  const stateLabel = snap.paused ? 'ПАУЗА' : errors > 0 ? `СБОЙ · ${errors}` : 'АКТИВНО';
  const stateColor = snap.paused ? '#ffc24b' : errors > 0 ? '#ff5d6c' : '#00ffa3';

  return (
    <header className="hud-panel pointer-events-auto flex items-center gap-3 px-4 py-2" style={{ animationDelay: '40ms' }}>
      <div className="flex items-center gap-3">
        <AetherMark />
        <div className="leading-none">
          <div className="font-display text-[19px] font-black tracking-[0.08em] text-silver">
            AETHER<span className="text-neon">.</span>
          </div>
          <div className="mt-1 font-mono text-[8.5px] tracking-[0.34em] text-muted">ЖИВАЯ СИСТЕМА · CORE 2.7</div>
        </div>
      </div>

      <div className="mx-2 hidden h-8 w-px bg-silver/15 lg:block" />

      <div className="hidden divide-x divide-silver/10 lg:flex">
        <Stat label="СОСТОЯНИЕ" value={stateLabel} color={stateColor} />
        <Stat label="ЦЕЛОСТНОСТЬ" value={`${snap.coreHealth}%`} color={snap.coreHealth > 85 ? '#c9d6cf' : '#ffc24b'} />
        <Stat label="ПОТОК" value={`${snap.flow.toLocaleString('ru-RU')} ops/s`} color="#7dffc9" />
        <Stat label="АПТАЙМ" value={fmtUptime(snap.uptime)} />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <span className="mr-1 hidden font-mono text-[8.5px] tracking-[0.28em] text-muted sm:block">СКОРОСТЬ</span>
        {[0.5, 1, 2].map((s) => (
          <button
            key={s}
            onClick={() => aether.setSpeed(s)}
            className={`${btnBase} ${
              snap.speed === s
                ? 'border-neon/70 bg-neon/10 text-neon shadow-[0_0_12px_rgba(0,255,163,0.25)]'
                : 'border-silver/20 text-muted hover:border-silver/45 hover:text-silver'
            }`}
          >
            ×{s}
          </button>
        ))}
        <button
          onClick={aether.togglePause}
          className={`${btnBase} ml-1 ${
            snap.paused
              ? 'border-amberx/70 bg-amberx/10 text-amberx'
              : 'border-silver/20 text-silver/80 hover:border-silver/45 hover:text-silver'
          }`}
        >
          {snap.paused ? 'ПУСК' : 'ПАУЗА'}
        </button>
        <button
          onClick={() => aether.injectFault()}
          className={`${btnBase} border-danger/50 text-danger hover:bg-danger/10 hover:shadow-[0_0_14px_rgba(255,93,108,0.3)]`}
          title="Инъекция сбоя в случайный модуль — проверка протокола восстановления"
        >
          ТЕСТ СБОЯ
        </button>
      </div>
    </header>
  );
}
