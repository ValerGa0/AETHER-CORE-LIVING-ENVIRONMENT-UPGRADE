import { useEffect, useRef } from 'react';
import { AetherScene } from '../three/AetherScene';
import { useAether } from '../core/useAether';

interface Props {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/** Связующий контур: React ↔ живая 3D-среда. */
export function AetherViewport({ selectedId, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<AetherScene | null>(null);
  const snap = useAether();
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!canvasRef.current) return;
    const scene = new AetherScene(canvasRef.current, (id) => onSelectRef.current(id));
    sceneRef.current = scene;
    scene.setSnapshot(snapRef.current);
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setSnapshot(snap);
  }, [snap]);

  useEffect(() => {
    sceneRef.current?.focus(selectedId);
  }, [selectedId]);

  return <canvas ref={canvasRef} className="fixed inset-0 z-0 h-full w-full" />;
}
