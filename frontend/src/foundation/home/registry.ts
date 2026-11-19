import type { HomeWidget } from './types';

const widgets = new Map<string, HomeWidget>();

export function registerHomeWidget(widget: HomeWidget): void {
  widgets.set(widget.id, widget);
}

export function getHomeWidgets(): HomeWidget[] {
  return Array.from(widgets.values()).sort((a, b) => a.order - b.order);
}