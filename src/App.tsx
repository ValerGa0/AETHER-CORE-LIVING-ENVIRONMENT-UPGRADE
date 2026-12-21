import { useCallback, useEffect, useState } from 'react';
import { useAether } from './core/useAether';
import { AetherViewport } from './components/AetherViewport';
import { TopBar } from './components/TopBar';
import { ModulesPanel } from './components/ModulesPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { JournalPanel } from './components/JournalPanel';
import { BootOverlay } from './components/BootOverlay';

export default function App() {
  const snap = useAether();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [booted, setBooted] = useState(false);

  const select = useCallback((id: string | null) => setSelectedId(id), []);
  const selected = snap.modules.find((m) => m.id === selectedId) ?? null;

  // Esc — сброс выбора и возврат камеры
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-abyss font-body text-silver">
      {/* живая 3D-среда — основная визуальная форма системы */}
      <AetherViewport selectedId={selectedId} onSelect={select} />

      {/* HUD-контур */}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col gap-2 p-2.5 sm:p-3">
        <TopBar snap={snap} />

        <div className="flex min-h-0 flex-1 items-stretch justify-between gap-2">
          <ModulesPanel snap={snap} selectedId={selectedId} onSelect={select} />
          <InspectorPanel snap={snap} selected={selected} onSelect={select} onClose={() => select(null)} />
        </div>

        <JournalPanel snap={snap} />
      </div>

      {/* подсказка управления средой */}
      <div className="pointer-events-none absolute bottom-48 left-1/2 z-10 hidden -translate-x-1/2 font-mono text-[8.5px] tracking-[0.26em] text-muted/70 lg:block">
        ЛКМ — ВЫБОР УЗЛА · КОЛЕСО — МАСШТАБ · ПЕРЕТАСКИВАНИЕ — КАМЕРА · ESC — СБРОС
      </div>

      {/* рамка и углы HUD */}
      <div className="pointer-events-none absolute inset-2 z-20 border border-silver/10">
        <div className="absolute -left-px -top-px h-5 w-5 border-l-2 border-t-2 border-neon/80" />
        <div className="absolute -right-px -top-px h-5 w-5 border-r-2 border-t-2 border-neon/80" />
        <div className="absolute -bottom-px -left-px h-5 w-5 border-b-2 border-l-2 border-neon/80" />
        <div className="absolute -bottom-px -right-px h-5 w-5 border-b-2 border-r-2 border-neon/80" />
      </div>

      {/* атмосферные слои */}
      <div className="scanlines pointer-events-none absolute inset-0 z-20" />
      <div className="vignette pointer-events-none absolute inset-0 z-20" />
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <div className="scanbar" />
      </div>

      {!booted && <BootOverlay onDone={() => setBooted(true)} />}
    </div>
  );
}
