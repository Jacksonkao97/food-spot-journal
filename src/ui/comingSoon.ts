import { showSnackbar } from './snackbarStore';

/**
 * Placeholder for controls the BiteJournal design has but the app doesn't support yet
 * (saved spots, favourites, price tiers, categories, attachments). Says so instead of doing nothing.
 */
export function showComingSoon(feature: string) {
  showSnackbar({ message: `${feature} is coming soon` });
}
