import { useSyncExternalStore } from 'react';
import { aether } from './aether';

/** Единая точка подключения React-интерфейсов к ядру AETHER. */
export function useAether() {
  return useSyncExternalStore(aether.subscribe, aether.getSnapshot);
}
