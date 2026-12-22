import { View } from 'react-native';

import { SUGGEST_RADIUS_M, type SpotSuggestion } from '@/features/spots/spotSuggestions';
import { formatDistance } from '@/lib/geo';
import { useThemedStyles, type Theme } from '@/theme';
import { Chip } from '@/ui';

export type SpotSuggestionsProps = {
  suggestions: readonly SpotSuggestion[];
  onPick: (suggestion: SpotSuggestion) => void;
};

/** The places a meal may have been at, as chips. The user's own spots carry a check mark. */
export function SpotSuggestions({ suggestions, onPick }: SpotSuggestionsProps) {
  const styles = useThemedStyles(makeStyles);
  if (suggestions.length === 0) return null;
  return (
    <View role="group" aria-label="Places nearby" style={styles.root}>
      {suggestions.map((suggestion) => {
        const { key, name, distanceM, spotId } = suggestion;
        const distance = formatDistance(distanceM);
        return (
          <Chip
            key={key}
            // Right around the pin the distance says little, since GPS is off by about as much.
            label={distanceM > SUGGEST_RADIUS_M ? `${name} · ${distance}` : name}
            aria-label={`${name}, ${distance} away${spotId ? ', visited' : ''}`}
            icon={spotId ? 'check-circle' : undefined}
            iconColor="primary"
            onPress={() => onPick(suggestion)}
            style={styles.chip}
          />
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
    chip: { maxWidth: '100%', paddingHorizontal: t.spacing.md },
  }) as const;
