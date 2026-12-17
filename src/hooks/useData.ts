import { useState, useEffect, useRef } from "react";
export function useData<T>(
  key: string,
  read: () => Promise<T>,
  poll?: (value: T) => boolean,
) {
  const [rev, set] = useState(0);
  const [state, update] = useState<{ key: string; data?: T; error?: string }>({
    key: "",
  });
  const reader = useRef(read);
  reader.current = read;
  useEffect(() => {
    let active = true,
      timer: number;
    update({ key });
    async function run() {
      try {
        const data = await reader.current();
        if (active) {
          update({ key, data });
          if (poll?.(data)) timer = window.setTimeout(run, 3000);
        }
      } catch (e) {
        if (active) update({ key, error: (e as Error).message });
      }
    }
    if (key) run();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, rev]);
  return {
    ...(state.key === key ? state : {}),
    reload: () => set((n) => n + 1),
  };
}
export function useAction() {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  async function run(action: () => Promise<void>) {
    set(true);
    fail("");
    try {
      await action();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      set(false);
    }
  }
  return { busy, error, run };
}
