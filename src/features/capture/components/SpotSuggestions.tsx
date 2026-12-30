import { useState } from 'react';
import { View } from 'react-native';

import { AT_PIN_M, type SpotSuggestion } from '@/features/spots/spotSuggestions';
import { formatDistance } from '@/lib/geo';
import { useThemedStyles, type Theme } from '@/theme';
import { Chip, Text } from '@/ui';

/** About four rows of chips, so the rest of the form stays close. */
const SHOWN_FIRST = 6;

export type SpotSuggestionsProps = {
  suggestions: readonly SpotSuggestion[];
  /** A line above them, such as why they don't fit what was typed. */
  caption?: string | null;
  onPick: (suggestion: SpotSuggestion) => void;
  /** Set when places couldn't be loaded: offers to try again. */
  onRetry?: (() => void) | null;
};

/**
 * The places a meal may have been at, as chips: a few at first, the rest behind "More". The
 * user's own spots carry a check mark.
 */
export function SpotSuggestions({
  suggestions,
  caption = null,
  onPick,
  onRetry = null,
}: SpotSuggestionsProps) {
  const styles = useThemedStyles(makeStyles);
  const [all, setAll] = useState(false);
  if (suggestions.length === 0 && !caption && !onRetry) return null;
  const shown = all ? suggestions : suggestions.slice(0, SHOWN_FIRST);
  return (
    <View role="group" aria-label="Places nearby" style={styles.root}>
      {caption ? (
        <Text variant="caption" color="textMuted" role="status" style={styles.caption}>
          {caption}
        </Text>
      ) : null}
      {shown.map((suggestion) => {
        const { key, name, distanceM, spotId } = suggestion;
        const distance = formatDistance(distanceM);
        return (
          <Chip
            key={key}
            // Right around the pin the distance says little, since GPS is off by about as much.
            label={distanceM > AT_PIN_M ? `${name} · ${distance}` : name}
            aria-label={`${name}, ${distance} away${spotId ? ', visited' : ''}`}
            icon={spotId ? 'check-circle' : undefined}
            iconColor="primary"
            onPress={() => onPick(suggestion)}
            style={styles.chip}
          />
        );
      })}
      {shown.length < suggestions.length ? (
        <Chip
          label="More"
          aria-label="More places"
          icon="expand-more"
          onPress={() => setAll(true)}
          style={styles.chip}
        />
      ) : null}
      {onRetry ? (
        <Chip label="Couldn't load places. Try again" icon="refresh" onPress={onRetry} />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
    caption: { width: '100%' },
    chip: { maxWidth: '100%', paddingHorizontal: t.spacing.md },
  }) as const;
