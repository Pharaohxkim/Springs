import { registerSettingsSection } from './registry';
import { ProfileSection } from '@/pages/settings/sections/ProfileSection';
import { SecuritySection } from '@/pages/settings/sections/SecuritySection';
import { NotificationsSection } from '@/pages/settings/sections/NotificationsSection';
import { DevicesSection } from '@/pages/settings/sections/DevicesSection';
import { AboutSection } from '@/pages/settings/sections/AboutSection';

export function registerFoundationSettings(): void {
  registerSettingsSection({ id: 'profile',       label: 'Profile',       order: 10, permission: null, component: ProfileSection });
  registerSettingsSection({ id: 'security',      label: 'Security',      order: 20, permission: null, component: SecuritySection });
  registerSettingsSection({ id: 'notifications', label: 'Notifications', order: 30, permission: null, component: NotificationsSection });
  registerSettingsSection({ id: 'devices',       label: 'Devices',       order: 40, permission: null, component: DevicesSection });
  registerSettingsSection({ id: 'about',         label: 'About',         order: 90, permission: null, component: AboutSection });
}
