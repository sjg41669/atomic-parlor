import { createShell } from '../ui/shell';
import type { MountGame } from './types';

export const stubGame = (title: string): MountGame => (host, ctx) => {
  const shell = createShell(host, { title, phone: ctx.phone, stats: [], actions: [], onBack: ctx.exit });
  shell.setMessage('Coming soon');
  return () => shell.destroy();
};
