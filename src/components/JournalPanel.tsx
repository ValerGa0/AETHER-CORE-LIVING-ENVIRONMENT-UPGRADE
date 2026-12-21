import { useEffect, useRef, useState } from 'react';
import type { CoreSnapshot, LogLevel } from '../core/aether';
import { aether } from '../core/aether';
import { fmtClock } from '../utils/format';

const LEVEL_COLOR: Record<LogLevel, string> = {
  info: '#6f857b',
  ok: '#00ffa3',
  warn: '#ffc24b',
  error: '#ff5d6c',
  sys: '#93a89e',
};

type Filter = 'all' | 'alert' | 'core';

export function JournalPanel({ snap }: { snap: CoreSnapshot }) {
  const [filter, setFilter] = useState<Filter>('all');
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = snap.log.filter((l) =>
    filter === 'all' ? true : filter === 'alert' ? l.level === 'error' || l.level === 'warn' : l.level === 'sys' || l.level === 'ok',
  );

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [snap.log.length, filter]);

  const tasks = [...snap.tasks]
    .sort((a, b) => (a.status === 'running' ? 0 : 1) - (b.status === 'running' ? 0 : 1) || b.id - a.id)
    .slice(0, 7);

  const chip = (f: Filter, label: string) => (
    <button
      onClick={() => setFilter(f)}
      className={`border px-1.5 py-0.5 font-mono text-[8px] tracking-[0.18em] transition-colors ${
        filter === f ? 'border-neon/70 bg-neon/10 text-neon' : 'border-silver/15 text-muted hover:text-silver'
      }`}
    >
      {label}
    </button>
  );

  return (
    <section
      className="hud-panel pointer-events-auto grid h-40 grid-cols-1 gap-0 md:h-44 md:grid-cols-[1fr_320px]"
      style={{ animationDelay: '280ms' }}
    >
      {/* ── журнал событий ── */}
      <div className="flex min-w-0 flex-col border-b border-silver/10 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 border-b border-silver/10 px-3 py-1.5">
          <span className="font-mono text-[9.5px] tracking-[0.32em] text-muted">ЖУРНАЛ СОБЫТИЙ</span>
          <span className="font-mono text-[9px] text-neon">{snap.log.length}</span>
          <div className="ml-auto flex gap-1">
            {chip('all', 'ВСЕ')}
            {chip('alert', 'ТРЕВОГИ')}
            {chip('core', 'ЯДРО')}
          </div>
        </div>
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto py-1">
          {filtered.map((l) => (
            <div
              key={l.id}
              className={`log-enter flex gap-2 px-3 py-[2.5px] font-mono text-[10.5px] leading-relaxed ${
                l.level === 'error' ? 'border-l-2 border-danger bg-danger/10' : ''
              }`}
            >
              <span className="shrink-0 text-muted/75">{fmtClock(l.ts)}</span>
              <span className="w-12 shrink-0 font-medium" style={{ color: LEVEL_COLOR[l.level] }}>
                {l.source}
              </span>
              <span className={l.level === 'error' ? 'text-danger' : l.level === 'warn' ? 'text-amberx' : 'text-silver/85'}>
                {l.text}
              </span>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="px-3 py-2 font-mono text-[10px] text-muted/70">нет записей по выбранному фильтру</div>
          )}
        </div>
      </div>

      {/* ── очередь задач ── */}
      <div className="hidden min-w-0 flex-col md:flex">
        <div className="flex items-center gap-2 border-b border-silver/10 px-3 py-1.5">
          <span className="font-mono text-[9.5px] tracking-[0.32em] text-muted">ЗАДАЧИ</span>
          <span className="font-mono text-[9px] text-neon">{snap.counts.running} в работе</span>
          <button
            onClick={() => aether.spawnTask()}
            className="ml-auto border border-silver/20 px-1.5 py-0.5 font-mono text-[8px] tracking-[0.18em] text-muted transition-colors hover:border-neon hover:text-neon"
          >
            + ПОСТАВИТЬ
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
          {tasks.map((t) => {
            const done = t.status === 'done';
            const failed = t.status === 'failed';
            const c = failed ? '#ff5d6c' : done ? 'rgba(0,255,163,0.55)' : '#00ffa3';
            return (
              <div key={t.id} className={`px-1 ${done || failed ? 'opacity-55' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className="truncate text-[10.5px] text-silver/85">{t.title}</span>
                  <span className="shrink-0 font-mono text-[8.5px] text-muted">{t.moduleCode}</span>
                  <span className="ml-auto shrink-0 font-mono text-[9px]" style={{ color: c }}>
                    {failed ? 'ПРЕРВАНА' : done ? '✓ ГОТОВО' : `${Math.round(t.progress * 100)}%`}
                  </span>
                </div>
                <div className="mt-1 h-[2px] bg-silver/10">
                  <div
                    className="h-full transition-[width] duration-500 ease-out"
                    style={{ width: `${t.progress * 100}%`, background: c, boxShadow: failed || done ? 'none' : '0 0 6px #00ffa3' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
