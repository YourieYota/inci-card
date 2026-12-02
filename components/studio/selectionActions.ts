import type { StudioElement } from './Canvas';

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';

const isQuarterTurn = (el: StudioElement) => Math.abs(el.rotation ?? 0) % 180 === 90;

/** Visible box on the card (width/height swap on 90°/270°, like the canvas renders it). */
export const visualBox = (el: StudioElement) => {
  const w = isQuarterTurn(el) ? el.height : el.width;
  const h = isQuarterTurn(el) ? el.width : el.height;
  return { left: el.x + el.width / 2 - w / 2, top: el.y + el.height / 2 - h / 2, w, h };
};

const moveBoxTo = (el: StudioElement, left: number, top: number): StudioElement => {
  const b = visualBox(el);
  return { ...el, x: Math.round(el.x + left - b.left), y: Math.round(el.y + top - b.top) };
};

/** Top-level elements whose visible box touches the rectangle (card coordinates). */
export function elementsInRect(elements: StudioElement[], r: { x: number; y: number; w: number; h: number }) {
  return elements
    .filter((el) => !el.parentId)
    .filter((el) => {
      const b = visualBox(el);
      return b.left < r.x + r.w && b.left + b.w > r.x && b.top < r.y + r.h && b.top + b.h > r.y;
    })
    .map((el) => el.id);
}

/** Align the selected top-level elements on the selection's bounding box. */
export function alignElements(elements: StudioElement[], ids: string[], mode: AlignMode) {
  const boxes = elements.filter((el) => ids.includes(el.id) && !el.parentId).map(visualBox);
  if (boxes.length < 2) return elements;
  const left = Math.min(...boxes.map((b) => b.left));
  const top = Math.min(...boxes.map((b) => b.top));
  const right = Math.max(...boxes.map((b) => b.left + b.w));
  const bottom = Math.max(...boxes.map((b) => b.top + b.h));
  return elements.map((el) => {
    if (!ids.includes(el.id) || el.parentId) return el;
    const b = visualBox(el);
    const x = mode === 'left' ? left : mode === 'right' ? right - b.w : mode === 'hcenter' ? (left + right - b.w) / 2 : b.left;
    const y = mode === 'top' ? top : mode === 'bottom' ? bottom - b.h : mode === 'vcenter' ? (top + bottom - b.h) / 2 : b.top;
    return moveBoxTo(el, x, y);
  });
}

/** Equal spacing between the selected top-level elements; the first and last stay put. */
export function distributeElements(elements: StudioElement[], ids: string[], axis: 'x' | 'y') {
  const sel = elements.filter((el) => ids.includes(el.id) && !el.parentId);
  if (sel.length < 3) return elements;
  const pos = (el: StudioElement) => (axis === 'x' ? visualBox(el).left : visualBox(el).top);
  const size = (el: StudioElement) => (axis === 'x' ? visualBox(el).w : visualBox(el).h);
  const sorted = [...sel].sort((a, b) => pos(a) - pos(b));
  const start = pos(sorted[0]);
  const end = Math.max(...sorted.map((el) => pos(el) + size(el)));
  const gap = (end - start - sorted.reduce((s, el) => s + size(el), 0)) / (sorted.length - 1);
  const target = new Map<string, number>();
  let cursor = start;
  for (const el of sorted) {
    target.set(el.id, cursor);
    cursor += size(el) + gap;
  }
  return elements.map((el) => {
    if (!target.has(el.id)) return el;
    const b = visualBox(el);
    return axis === 'x' ? moveBoxTo(el, target.get(el.id)!, b.top) : moveBoxTo(el, b.left, target.get(el.id)!);
  });
}

/** Ids plus every descendant (group children). */
export function withDescendants(elements: StudioElement[], ids: string[]) {
  const all = new Set(ids);
  let grew = true;
  while (grew) {
    grew = false;
    for (const el of elements) {
      if (el.parentId && all.has(el.parentId) && !all.has(el.id)) {
        all.add(el.id);
        grew = true;
      }
    }
  }
  return [...all];
}

/** Copies of the selection (with group children), shifted by `offset`; returns the new list and the copies' top-level ids. */
export function duplicateElements(elements: StudioElement[], ids: string[], offset = 10) {
  const family = withDescendants(elements, ids);
  const stamp = Date.now();
  const idMap = new Map(family.map((id, i) => [id, `${id.split('_')[0]}_${stamp}_${i}`]));
  const copies: StudioElement[] = [];
  const newIds: string[] = [];
  for (const el of elements) {
    if (!idMap.has(el.id)) continue;
    // A selected group child is copied into the same group; its copy keeps the flex position.
    const shift = !el.parentId ? offset : 0;
    const id = idMap.get(el.id)!;
    copies.push({ ...el, id, parentId: el.parentId ? idMap.get(el.parentId) ?? el.parentId : undefined, x: el.x + shift, y: el.y + shift });
    if (!el.parentId || !idMap.has(el.parentId)) newIds.push(id);
  }
  return { elements: [...elements, ...copies], newIds };
}
