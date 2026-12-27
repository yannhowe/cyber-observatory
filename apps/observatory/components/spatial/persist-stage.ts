const watchCounts = new Map<string, number>();

export function ensurePortalRoot(id: string): HTMLDivElement {
  let root = document.getElementById(id) as HTMLDivElement | null;
  if (!root) {
    root = document.createElement("div");
    root.id = id;
    root.style.position = "fixed";
    root.style.zIndex = "3";
    root.style.overflow = "hidden";
    document.body.appendChild(root);
  }
  return root;
}

export function syncPortalRoot(root: HTMLElement, anchor: HTMLElement | null) {
  if (!anchor) {
    if ((watchCounts.get(root.id) ?? 0) === 0) root.style.visibility = "hidden";
    return;
  }
  const rect = anchor.getBoundingClientRect();
  root.style.visibility = rect.width > 0 && rect.height > 0 ? "visible" : "hidden";
  root.style.left = `${rect.left}px`;
  root.style.top = `${rect.top}px`;
  root.style.width = `${rect.width}px`;
  root.style.height = `${rect.height}px`;
}

export function watchAnchor(root: HTMLElement, getAnchor: () => HTMLElement | null) {
  watchCounts.set(root.id, (watchCounts.get(root.id) ?? 0) + 1);
  let frame = 0;
  const tick = () => {
    syncPortalRoot(root, getAnchor());
    frame = window.requestAnimationFrame(tick);
  };
  frame = window.requestAnimationFrame(tick);
  return () => {
    window.cancelAnimationFrame(frame);
    const next = Math.max(0, (watchCounts.get(root.id) ?? 1) - 1);
    watchCounts.set(root.id, next);
    if (next === 0) root.style.visibility = "hidden";
  };
}
