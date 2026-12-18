import { h } from '../ui/dom';
const stub = (t: string) => (host: HTMLElement, _phone: boolean, back: () => void, _x?: () => void) => {
  const el = h('div', { style: 'padding:40px' }, `<h1>${t}</h1>`);
  const b = h('button', { class: 'btn' }, 'Back');
  b.onclick = back;
  el.appendChild(b);
  host.appendChild(el);
  return () => el.remove();
};
export const mountStats = stub('Stats');
export const mountSettings = stub('Settings');
export const mountThemes = stub('Themes');
