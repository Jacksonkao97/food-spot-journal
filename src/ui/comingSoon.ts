import { showSnackbar } from './snackbarStore';

/**
 * Placeholder for controls the design has but the app doesn't support yet
 * (account sync, appearance, export). Says so instead of doing nothing.
 */
export function showComingSoon(feature: string) {
  showSnackbar({ message: `${feature} is coming soon` });
}
