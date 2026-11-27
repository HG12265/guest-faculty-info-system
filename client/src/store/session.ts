import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Role, Session } from '../types';

interface SessionState {
  session: Session | null;
  setSession: (session: Session) => void;
  clearSession: () => void;
}

export const useSession = create<SessionState>()(persist(
  set => ({
    session: null,
    setSession: session => set({ session }),
    clearSession: () => set({ session: null }),
  }),
  { name: 'gf-ims-session', storage: createJSONStorage(() => sessionStorage), partialize: state => ({ session: state.session }) },
));

export const usePreferences = create<{ role: Role; setRole: (role: Role) => void }>()(persist(
  set => ({ role: 'GUEST_FACULTY', setRole: role => set({ role }) }),
  { name: 'gf-ims-preferences' },
));
