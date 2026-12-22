import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { currentLocationQuery } from '@/features/capture/hooks/useCurrentLocation';

import { askForLocation } from '../locateMe';

/**
 * Asks for location permission once, when the app opens, then looks up where the phone is
 * so the Map tab can open there straight away.
 */
export function useLocationOnOpen() {
  const queryClient = useQueryClient();

  useEffect(() => {
    void askForLocation().then((granted) => {
      // staleTime 0: a lookup from before the permission was granted found nothing.
      if (granted) void queryClient.prefetchQuery({ ...currentLocationQuery, staleTime: 0 });
    });
  }, [queryClient]);
}
