import { useEffect, useState } from 'react';
import { AetherMark } from './TopBar';

const LINES: { text: string; ok?: string }[] = [
  { text: '> AETHER CORE 2.7 · холодный старт ядра' },
  { text: '> шина событий', ok: 'OK' },
  { text: '> реестр модулей', ok: '7/7' },
  { text: '> мониторинг телеметрии', ok: 'OK' },
  { text: '> диспетчер задач', ok: 'OK' },
  { text: '> журнал событий', ok: 'OK' },
  { text: '> 3D-контур живой среды (WebGL)', ok: 'OK' },
  { text: '> протокол восстановления после сбоев', ok: 'АКТИВЕН' },
  { text: '> контур защиты GD-06 · периметр', ok: 'ЧИСТ' },
  { text: '> передача управления оператору' },
];

export function BootOverlay({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (shown >= LINES.length) {
      const t1 = setTimeout(() => setLeaving(true), 450);
      const t2 = setTimeout(onDone, 1050);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
    const t = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 300 : 165);
    return () => clearTimeout(t);
  }, [shown, onDone]);

  const skip = () => {
    if (shown < LINES.length) setShown(LINES.length);
  };

  return (
    <div
      onClick={skip}
      className={`fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-abyss transition-opacity duration-500 ${
        leaving ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="w-[min(92vw,620px)]">
        <div className="mb-7 flex items-center gap-4">
          <AetherMark className="h-12 w-12" />
          <div>
            <div className="font-display text-[34px] font-black leading-none tracking-[0.08em] text-silver">
              AETHER<span className="text-neon">.</span>
            </div>
            <div className="mt-1.5 font-mono text-[9.5px] tracking-[0.4em] text-muted">
              ИНИЦИАЛИЗАЦИЯ ЖИВОГО ЯДРА
            </div>
          </div>
        </div>

        <div className="space-y-1.5 font-mono text-[11.5px] leading-relaxed">
          {LINES.slice(0, shown).map((l, i) => (
            <div key={i} className="log-enter flex items-baseline justify-between gap-4">
              <span className="text-silver/75">{l.text}</span>
              {l.ok && <span className="text-neon">{l.ok}</span>}
            </div>
          ))}
        </div>

        <div className="mt-7 h-[3px] w-full bg-silver/10">
          <div
            className="h-full bg-neon shadow-[0_0_12px_#00ffa3] transition-all duration-300"
            style={{ width: `${(shown / LINES.length) * 100}%` }}
          />
        </div>

        <div className="mt-3 flex justify-between font-mono text-[9px] tracking-[0.28em] text-muted">
          <span>AETHER CORE 2.7 · ОРГАНИЧЕСКИЙ ИНТЕЛЛЕКТ</span>
          <span className="animate-pulse">НАЖМИТЕ — ПРОПУСТИТЬ</span>
        </div>
      </div>
    </div>
  );
}
