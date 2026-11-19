import type { SettingsSection } from './types';

const sections = new Map<string, SettingsSection>();

export function registerSettingsSection(section: SettingsSection): void {
  sections.set(section.id, section);
}

export function getSettingsSections(): SettingsSection[] {
  return Array.from(sections.values()).sort((a, b) => a.order - b.order);
}

export function getSettingsSection(id: string): SettingsSection | undefined {
  return sections.get(id);
}