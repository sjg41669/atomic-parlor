/** Exposes game internals on window.__ap in development builds only (for testing). */
export function devHook(name: string, obj: unknown): void {
  if (import.meta.env.DEV) ((window as any).__ap ??= {})[name] = obj;
}
