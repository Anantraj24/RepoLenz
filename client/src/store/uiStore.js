import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useUiStore = create(
  persist(
    (set) => ({
      theme: 'dark',
      sidebarOpen: false,
      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === 'dark' ? 'light' : 'dark',
        })),
      setTheme: (theme) => set({ theme: theme === 'light' ? 'light' : 'dark' }),
      setSidebarOpen: (open) => set({ sidebarOpen: Boolean(open) }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    }),
    {
      name: 'repolenz-ui-preferences',
      partialize: (state) => ({ theme: state.theme }),
    },
  ),
);
