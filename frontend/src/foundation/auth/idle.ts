const ACTIVITY_KEY = 'ssa.auth.lastActivity';
const IDLE_MS = 5*60*1000; // 5 minutes

export function getLastActivityAt(): number {
    try {
        const raw = localStorage.getItem(ACTIVITY_KEY);
        if (!raw) return Date.now();
        const n = Number(raw);
        return Number.isFinite(n) ? n : Date.now();
    } catch {
        return Date.now();
    }
}

export function isIdle(): boolean {
    return Date.now() - getLastActivityAt() > IDLE_MS;
}

export function clearIdle(): void {
    try {
        localStorage.removeItem(ACTIVITY_KEY);
    } catch {
        // Ignore errors
    }
}

export const IDLE_THRESHOLD = IDLE_MS;