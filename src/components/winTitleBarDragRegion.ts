
export function setIsDragRegion(element: HTMLElement | null | undefined, value: boolean | null | undefined): void {
  if (!element) return;
  if (value === true || value === false) {
    element.setAttribute('IsDragRegion', String(value));
  } else {
    element.removeAttribute('IsDragRegion');
  }
}

export function getIsDragRegion(element: HTMLElement | null | undefined): boolean | null {
  if (!element || typeof element.getAttribute !== 'function') return null;
  const value = element.getAttribute('IsDragRegion');
  if (value === null) return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return null;
}

export function clearIsDragRegion(element: HTMLElement | null | undefined): void {
  if (!element) return;
  element.removeAttribute('IsDragRegion');
}
