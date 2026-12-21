import type { CoreSnapshot } from '../core/aether';
import { STATUS_COLOR, STATUS_LABEL } from '../core/aether';

interface Props {
  snap: CoreSnapshot;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export function ModulesPanel({ snap, selectedId, onSelect }: Props) {
  const healthy = snap.modules.filter((m) => m.status !== 'error').length;

  return (
    <aside
      className="hud-panel pointer-events-auto flex w-[234px] shrink-0 flex-col lg:w-[262px]"
      style={{ animationDelay: '120ms' }}
    >
      <div className="flex items-center justify-between border-b border-silver/10 px-3 py-2">
        <span className="font-mono text-[9.5px] tracking-[0.32em] text-muted">МОДУЛИ</span>
        <span className="font-mono text-[9.5px] text-neon">
          {healthy}/{snap.modules.length}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        {snap.modules.map((m) => {
          const c = STATUS_COLOR[m.status];
          const selected = selectedId === m.id;
          return (
            <button
              key={m.id}
              onClick={() => onSelect(selected ? null : m.id)}
              className={`group w-full border-l-2 px-2.5 py-2 text-left transition-all duration-200 ${
                selected
                  ? 'border-neon bg-neon/[0.07] shadow-[inset_0_0_18px_rgba(0,255,163,0.07)]'
                  : 'border-transparent hover:bg-silver/[0.045] hover:border-silver/30'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="dot-live h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    background: c,
                    color: c,
                    animationDuration: m.status === 'error' ? '0.8s' : m.status === 'recovering' ? '1.2s' : '2.2s',
                  }}
                />
                <span className="font-mono text-[9px] tracking-wider text-muted">{m.code}</span>
                <span className="truncate text-[11.5px] font-semibold tracking-wide text-silver/90">{m.name}</span>
                <span className="ml-auto font-mono text-[10px]" style={{ color: c }}>
                  {Math.round(m.load * 100)}%
                </span>
              </div>
              <div className="mt-1.5 h-[3px] w-full bg-silver/10">
                <div
                  className="h-full transition-[width] duration-700 ease-out"
                  style={{ width: `${Math.round(m.load * 100)}%`, background: c, boxShadow: `0 0 8px ${c}` }}
                />
              </div>
              {m.status !== 'active' && (
                <div className="mt-1 font-mono text-[8px] tracking-[0.22em]" style={{ color: c }}>
                  {STATUS_LABEL[m.status]}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 border-t border-silver/10 px-3 py-2">
        {[
          ['#00ffa3', 'АКТ'],
          ['#d8ffe9', 'ЗАНЯТ'],
          ['#ffc24b', 'ПЕРЕГРЕВ'],
          ['#ff5d6c', 'СБОЙ'],
        ].map(([c, l]) => (
          <span key={l} className="flex items-center gap-1.5 font-mono text-[8px] tracking-[0.18em] text-muted">
            <span className="h-1 w-1 rounded-full" style={{ background: c, boxShadow: `0 0 5px ${c}` }} />
            {l}
          </span>
        ))}
      </div>
    </aside>
  );
}
