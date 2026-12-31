import { spriteUrl } from '../art/draw';
import { PERKS } from '../engine/perks';
import { SYMBOLS } from '../engine/symbols';

type Child = Node | string | number | false | null | undefined;
type Props = Record<string, unknown>;

/** h('button.big', { onclick }, 'Text') */
export function h(tag: string, props: Props | null, ...children: (Child | Child[])[]): HTMLElement {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === false || value === undefined || value === null) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener);
    else if (key === 'style') el.setAttribute('style', String(value));
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const c of children.flat()) if (c !== false && c !== null && c !== undefined) el.append(c instanceof Node ? c : String(c));
  return el;
}

export function icon(id: string, size = 1, label = ''): HTMLElement {
  return h('img.px', { src: spriteUrl(id), alt: label, width: 16 * size, height: 16 * size, draggable: 'false' });
}

export const nameOf = (id: string) => (SYMBOLS[id] ?? PERKS[id])!.name;

/** Turns `{weed_nug}` into an icon with its name; neighbours in a list get commas. */
export function rich(text: string): Node[] {
  const out: Node[] = [];
  const parts = text.split(/(\{\w+\})/);
  parts.forEach((part, i) => {
    const m = /^\{(\w+)\}$/.exec(part);
    if (!m) {
      if (part === ' ' && parts[i - 1] && parts[i + 1]) out.push(document.createTextNode(', '));
      else if (part) out.push(document.createTextNode(part));
      return;
    }
    out.push(h('span.ref', null, icon(m[1]!), nameOf(m[1]!)));
  });
  return out;
}
