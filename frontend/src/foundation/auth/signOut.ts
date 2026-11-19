import { supabase } from '@/lib/supabase'
import { clearIdle } from './idle'

export async function signOut(): Promise<void> {
    clearIdle();
    localStorage.removeItem('ssa.auth.hadSession');
    await supabase.auth.signOut();
}