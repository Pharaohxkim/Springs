export type NotificationKind = 'info' | 'success' | 'warning' | 'danger';

export interface AppNotification {
  id: string;
  kind: NotificationKind | string;
  title: string;
  body: string | null;
  payload: Record<string, unknown>;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}