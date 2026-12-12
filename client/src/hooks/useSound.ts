import { useCallback, useState } from 'react';
import { soundEngine } from '../utils/sound';

export function useSound() {
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  return {
    muted,
    toggleMute,
    sound: soundEngine,
  };
}
