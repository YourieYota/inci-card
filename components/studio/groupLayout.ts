import type React from 'react';
import type { StudioElement } from './Canvas';

// Shared flex-group layout for the studio canvas, the print page and the receipt,
// so a group renders the same everywhere.

export type ChildMode = NonNullable<StudioElement['childFlexMode']>;

// Mode a child really renders with: an unset mode falls back to the legacy default,
// which depends on the group direction and the child type.
export function effectiveChildMode(parent: StudioElement, child: StudioElement): ChildMode {
  if (child.childFlexMode) return child.childFlexMode;
  if (child.type !== 'text' && child.type !== 'group') return 'fixed';
  return parent.flexDirection === 'row' ? 'flex' : 'fill';
}

const isRow = (g: StudioElement) => g.flexDirection === 'row';
const colGap = (g: StudioElement) => g.gap ?? 4;
const rowGap = (g: StudioElement) => g.rowGap ?? g.gap ?? 4;

// Wrapping only makes sense for horizontal groups: in a vertical group it would push
// overflowing fields into a second column.
export function groupWraps(group: StudioElement, elements: StudioElement[]): boolean {
  return isRow(group) && (group.flexWrap === 'wrap' || elements.some(c => c.parentId === group.id && c.forceBreakAfter));
}

export function groupContainerStyle(el: StudioElement, elements: StudioElement[]): React.CSSProperties {
  return {
    display: 'flex',
    flexDirection: el.flexDirection || 'column',
    flexWrap: groupWraps(el, elements) ? 'wrap' : 'nowrap',
    gap: `${rowGap(el)}px ${colGap(el)}px`,
    padding: `${el.padding ?? 4}px`,
    width: '100%',
    height: '100%',
    overflow: 'visible',
    backgroundColor: el.color || 'transparent',
    borderRadius: `${el.borderRadius || 0}px`,
    borderWidth: el.borderWidth !== undefined ? `${el.borderWidth}px` : undefined,
    borderColor: el.borderWidth !== undefined && el.borderWidth > 0 ? el.borderColor || '#000000' : undefined,
    borderStyle: el.borderWidth !== undefined && el.borderWidth > 0 ? 'solid' : undefined,
    alignItems: el.alignment === 'center' ? 'center' : el.alignment === 'right' ? 'flex-end' : 'flex-start',
    justifyContent: el.verticalAlignment === 'middle' ? 'center' : el.verticalAlignment === 'bottom' ? 'flex-end' : 'flex-start',
  };
}

export function groupChildStyle(parent: StudioElement, child: StudioElement): React.CSSProperties {
  const mode = effectiveChildMode(parent, child);
  const box = child.type === 'text' || child.type === 'group';
  const row = isRow(parent);
  const width =
    mode === 'fixed' ? `${child.width}px`
    : mode === 'fill' ? '100%'
    : mode === 'auto' ? 'auto'
    : row ? (box ? 'auto' : `${child.width}px`) : (box ? '100%' : `${child.width}px`);
  // Auto-fit text shrinks its font to the room it gets, so in a row it takes the space left on the
  // line instead of its full one-line width (which would push it to the next line).
  const fitsRoom = row && child.type === 'text' && !!child.autoFitText && (mode === 'flex' || mode === 'auto');
  // "Partager" takes the room left on its line and never moves to the next one (a "label : value"
  // row must stay together); only "Contenu"/"Fixe" items move down when they don't fit.
  const flex =
    fitsRoom || mode === 'flex' ? '1 1 0%'
    : mode === 'auto' ? '0 0 auto'
    : 'none';
  return {
    width,
    minWidth: fitsRoom ? 0 : undefined,
    maxWidth: '100%',
    boxSizing: 'border-box',
    height: row && parent.flexWrap !== 'wrap' ? 'auto' : (box ? 'auto' : `${child.height}px`),
    minHeight: child.type === 'text' && mode !== 'auto' ? `${child.height}px` : undefined,
    flex,
    marginBottom: child.marginBottom ? `${child.marginBottom}px` : undefined,
    marginTop: child.marginTop ? `${child.marginTop}px` : undefined,
    transform: `translate(${child.offsetX || 0}px, ${child.offsetY || 0}px)`,
  };
}

// Inside a group the array order is the display order: move a child among its siblings only.
// 'front' = first, 'up' = one place earlier, 'down' = one place later, 'back' = last.
// Returns null when the move changes nothing.
export function moveInGroup(elements: StudioElement[], id: string, direction: 'front' | 'back' | 'up' | 'down'): StudioElement[] | null {
  const element = elements.find((e) => e.id === id);
  if (!element?.parentId) return null;
  const siblings = elements.filter((e) => e.parentId === element.parentId);
  const pos = siblings.indexOf(element);
  const to = { front: 0, up: pos - 1, down: pos + 1, back: siblings.length - 1 }[direction];
  if (to < 0 || to >= siblings.length || to === pos) return null;
  const result = elements.filter((e) => e !== element);
  result.splice(result.indexOf(siblings[to]) + (to > pos ? 1 : 0), 0, element);
  return result;
}

// Invisible full-width item placed after a child marked "Saut de ligne après" (horizontal groups only).
export function lineBreakStyle(parent: StudioElement): React.CSSProperties {
  return { flexBasis: '100%', height: 0, margin: 0, padding: 0, marginBottom: `-${rowGap(parent)}px` };
}
