import { create } from 'zustand';

export type SnackbarAction = {
  label: string;
  onPress: () => void;
};

export type Snackbar = {
  /** Changes with every snackbar, so the host restarts its timer for a new one. */
  id: number;
  message: string;
  action?: SnackbarAction;
};

type SnackbarState = {
  /** The snackbar on screen, or `null`. A new one replaces it. */
  current: Snackbar | null;
  show: (snackbar: Omit<Snackbar, 'id'>) => void;
  /** Hides the snackbar `id`, or whichever is showing when no id is given. */
  hide: (id?: number) => void;
};

let nextId = 1;

/**
 * The app-wide snackbar: a short message at the bottom of the screen, with an
 * optional action such as "Undo". It lives outside any screen, so a screen can
 * show one and close (deleting a meal pops its page), and `SnackbarHost` in the
 * root layout keeps it on screen.
 */
export const useSnackbarStore = create<SnackbarState>()((set) => ({
  current: null,
  show: (snackbar) => set({ current: { ...snackbar, id: nextId++ } }),
  hide: (id) =>
    set((state) => (id === undefined || state.current?.id === id ? { current: null } : state)),
}));

/** Shows a snackbar from anywhere, including callbacks that outlive their screen. */
export const showSnackbar = (snackbar: Omit<Snackbar, 'id'>) =>
  useSnackbarStore.getState().show(snackbar);
