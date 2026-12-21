import type { CoreSnapshot, ModuleState } from '../core/aether';
import { aether, STATUS_COLOR, STATUS_LABEL } from '../core/aether';
import { fmtUptime } from '../utils/format';

interface Props {
  snap: CoreSnapshot;
  selected: ModuleState | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}

const btn =
  'flex-1 border px-2 py-1.5 font-mono text-[9px] tracking-[0.18em] transition-all duration-200 select-none';

function Bar({ label, value, color, glow = true }: { label: string; value: number; color: string; glow?: boolean }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="font-mono text-[8.5px] tracking-[0.26em] text-muted">{label}</span>
        <span className="font-mono text-[11px]" style={{ color }}>
          {Math.round(value)}%
        </span>
      </div>
      <div className="h-[4px] w-full bg-silver/10">
        <div
          className="h-full transition-[width] duration-700 ease-out"
          style={{ width: `${Math.min(100, value)}%`, background: color, boxShadow: glow ? `0 0 9px ${color}` : 'none' }}
        />
      </div>
    </div>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i / Math.max(1, data.length - 1)) * 100},${30 - (v / max) * 26}`).join(' ');
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-11 w-full">
      <polyline points={pts} fill="none" stroke="#00ffa3" strokeWidth="1.3" opacity="0.9" vectorEffect="non-scaling-stroke" />
      <polyline points={`0,32 ${pts} 100,32`} fill="rgba(0,255,163,0.08)" stroke="none" />
    </svg>
  );
}

export function InspectorPanel({ snap, selected, onSelect, onClose }: Props) {
  return (
    <aside
      className="hud-panel pointer-events-auto hidden w-[280px] shrink-0 flex-col md:flex lg:w-[300px]"
      style={{ animationDelay: '200ms' }}
    >
      <div className="flex items-center justify-between border-b border-silver/10 px-3 py-2">
        <span className="font-mono text-[9.5px] tracking-[0.32em] text-muted">
          {selected ? 'КОМПОНЕНТ' : 'ЯДРО · ОБЗОР'}
        </span>
        {selected && (
          <button
            onClick={onClose}
            className="font-mono text-[11px] text-muted transition-colors hover:text-danger"
            title="Сбросить выбор"
          >
            ✕
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {selected ? (
          <ModuleView snap={snap} m={selected} onSelect={onSelect} />
        ) : (
          <CoreView snap={snap} />
        )}
      </div>
    </aside>
  );
}

function CoreView({ snap }: { snap: CoreSnapshot }) {
  const integrityColor = snap.coreHealth > 85 ? '#00ffa3' : snap.coreHealth > 60 ? '#ffc24b' : '#ff5d6c';
  return (
    <div className="flex h-full flex-col">
      <div className="font-display text-[22px] font-bold leading-tight text-silver">
        AETHER<span className="text-neon"> CORE</span>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
        Единое ядро живой системы: состояние, шина событий, модули, задачи и протокол восстановления.
      </p>

      <div className="mt-4 flex items-end gap-2">
        <span className="font-display text-[40px] font-black leading-none" style={{ color: integrityColor }}>
          {snap.coreHealth}
          <span className="text-[18px]">%</span>
        </span>
        <span className="mb-1 font-mono text-[8.5px] tracking-[0.26em] text-muted">
          ЦЕЛОСТНОСТЬ
          <br />ЯДРА
        </span>
      </div>

      <div className="mt-3 border border-silver/10 bg-abyss/40 p-2">
        <div className="mb-1 flex justify-between font-mono text-[8.5px] tracking-[0.24em] text-muted">
          <span>ПОТОК ВЫЧИСЛЕНИЙ</span>
          <span className="text-neon-soft">{snap.flow.toLocaleString('ru-RU')} ops/s</span>
        </div>
        <Sparkline data={snap.flowHistory} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px]">
        {[
          ['МОДУЛИ', `${snap.counts.active}/${snap.modules.length}`, '#c9d6cf'],
          ['ЗАДАЧИ В РАБОТЕ', String(snap.counts.running), '#7dffc9'],
          ['ВЫПОЛНЕНО', String(snap.counts.done), '#00ffa3'],
          ['СБОЕВ ЗА СЕАНС', String(snap.counts.faults), snap.counts.faults ? '#ff5d6c' : '#67807a'],
        ].map(([l, v, c]) => (
          <div key={l} className="border border-silver/10 bg-abyss/40 px-2.5 py-2">
            <div className="text-[8px] tracking-[0.22em] text-muted">{l}</div>
            <div className="mt-1 text-[15px] font-medium" style={{ color: c }}>
              {v}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between font-mono text-[9px] text-muted">
        <span>АПТАЙМ {fmtUptime(snap.uptime)}</span>
        <span>ЦИКЛ #{snap.tick}</span>
      </div>

      <p className="mt-auto pt-4 font-mono text-[9px] leading-relaxed tracking-[0.14em] text-muted/80">
        → ВЫБЕРИТЕ УЗЕЛ В 3D-СРЕДЕ ИЛИ В СПИСКЕ СЛЕВА, ЧТОБЫ РАСКРЫТЬ КОМПОНЕНТ
      </p>
    </div>
  );
}

function ModuleView({ snap, m, onSelect }: { snap: CoreSnapshot; m: ModuleState; onSelect: (id: string | null) => void }) {
  const c = STATUS_COLOR[m.status];
  const integrityColor = m.integrity > 80 ? '#00ffa3' : m.integrity > 55 ? '#ffc24b' : '#ff5d6c';
  const moduleTasks = snap.tasks.filter((t) => t.moduleId === m.id).slice(-3).reverse();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] tracking-[0.2em] text-muted">{m.code}</span>
        <span
          className="border px-1.5 py-0.5 font-mono text-[8px] tracking-[0.2em]"
          style={{ color: c, borderColor: `${c}66`, background: `${c}14` }}
        >
          {STATUS_LABEL[m.status]}
        </span>
      </div>
      <div className="mt-1.5 font-display text-[17px] font-bold leading-tight text-silver">{m.name}</div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted">{m.role}</p>

      <div className="mt-4 space-y-3">
        <Bar label="ЦЕЛОСТНОСТЬ" value={m.integrity} color={integrityColor} />
        <Bar label="НАГРУЗКА" value={m.load * 100} color={c} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 font-mono">
        <div className="border border-silver/10 bg-abyss/40 px-2.5 py-2">
          <div className="text-[8px] tracking-[0.22em] text-muted">ПРОПУСКНАЯ</div>
          <div className="mt-1 text-[14px] text-neon-soft">{m.throughput.toLocaleString('ru-RU')} op/s</div>
        </div>
        <div className="border border-silver/10 bg-abyss/40 px-2.5 py-2">
          <div className="text-[8px] tracking-[0.22em] text-muted">СЕАНС ЯДРА</div>
          <div className="mt-1 text-[14px] text-silver">{fmtUptime(snap.uptime)}</div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 font-mono text-[8.5px] tracking-[0.26em] text-muted">ЗАДАЧИ КОНТУРА</div>
        {moduleTasks.length === 0 && <div className="font-mono text-[10px] text-muted/70">очередь пуста</div>}
        <div className="space-y-1.5">
          {moduleTasks.map((t) => (
            <div key={t.id} className="border border-silver/10 bg-abyss/40 px-2 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[10.5px] text-silver/85">{t.title}</span>
                <span
                  className="font-mono text-[9px]"
                  style={{ color: t.status === 'done' ? '#00ffa3' : t.status === 'failed' ? '#ff5d6c' : '#7dffc9' }}
                >
                  {t.status === 'done' ? '✓' : t.status === 'failed' ? '✗' : `${Math.round(t.progress * 100)}%`}
                </span>
              </div>
              {t.status === 'running' && (
                <div className="mt-1 h-[2px] bg-silver/10">
                  <div
                    className="h-full bg-neon transition-[width] duration-500"
                    style={{ width: `${t.progress * 100}%`, boxShadow: '0 0 6px #00ffa3' }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-auto flex gap-1.5 pt-4">
        <button onClick={() => onSelect(m.id)} className={`${btn} border-silver/25 text-silver/85 hover:border-neon hover:text-neon`}>
          ФОКУС
        </button>
        <button
          onClick={() => aether.spawnTask(m.id)}
          className={`${btn} border-silver/25 text-silver/85 hover:border-neon hover:text-neon`}
        >
          +ЗАДАЧА
        </button>
        <button
          onClick={() => aether.resetModule(m.id)}
          className={`${btn} border-silver/25 text-silver/85 hover:border-reco hover:text-reco`}
        >
          РЕСТАРТ
        </button>
        <button
          onClick={() => aether.injectFault(m.id)}
          className={`${btn} border-danger/50 text-danger hover:bg-danger/10`}
        >
          СБОЙ
        </button>
      </div>
    </div>
  );
}
