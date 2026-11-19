export interface SessionInfo {
  userId: string;
  email: string;
  deviceId: string;
}

export type LoginReason = 'first' | 'expired' | 'signed-out';

export type BootState =
  | { kind: 'splash' }
  | { kind: 'login'; reason: LoginReason }
  | { kind: 'locked'; session: SessionInfo; reason: 'idle' | 'manual' }
  | { kind: 'home'; session: SessionInfo; online: boolean }
  | { kind: 'error'; message: string };

export type BootInit =
  | { kind: 'login'; reason: LoginReason }
  | { kind: 'locked'; session: SessionInfo; reason: 'idle' }
  | { kind: 'home'; session: SessionInfo; online: boolean };