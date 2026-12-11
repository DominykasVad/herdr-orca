// Whether the sidebar is the rail, one answer for every sidebar view. Every sidebar block is as
// wide as the sidebar, so each view goes by its own measured width, which follows a drag as it
// happens; before its first measurement, by the layout's sidebar size.
import { layout, shared, setShared } from "herdr";
import { findNode } from "./find-node.js";

export const RAIL = 160;
const SETTLE_MS = 400;

export const sidebarPx = () => findNode(layout(), "sidebar")?.size?.px ?? Infinity;
export const isCollapsed = (width) => (width ?? sidebarPx()) < RAIL;

// A view root's on_size_change handler. It re-renders the view when the sidebar crosses the rail
// width, and once the sidebar has stayed wide for a moment it saves that width to sidebar.width,
// so » after dragging to the rail opens it at the width it had, not the width of the last click.
export function trackWidth(view) {
  return (size, cx) => {
    const was = isCollapsed(view.width);
    view.width = size.width;
    if (was !== isCollapsed(view.width)) cx.notify();
    view.settle?.cancel();
    view.settle = size.width < RAIL ? null : cx.timer.after(SETTLE_MS, () => {
      const px = sidebarPx();
      if (px >= RAIL && px !== Infinity && shared("sidebar.width") !== px) setShared("sidebar.width", px);
    });
  };
}
