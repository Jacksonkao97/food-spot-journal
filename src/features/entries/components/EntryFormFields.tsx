import { Controller, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';

import type { SpotSummary } from '@/features/spots/spot.schema';
import type { WithDistance } from '@/lib/geo';
import { useThemedStyles, type Theme } from '@/theme';
import { RatingStars, Text, TextField } from '@/ui';

import type { EntryFormOutput, EntryFormValues } from '../entryForm.schema';
import { SpotPicker } from './SpotPicker';

export type EntryFormFieldsProps = {
  control: Control<EntryFormValues, unknown, EntryFormOutput>;
  /** Logged spots near the meal, nearest first. Empty hides the picker. */
  nearbySpots: readonly WithDistance<SpotSummary>[];
  /** Called when the user picks a spot themselves, so the form stops choosing for them. */
  onSpotPicked?: () => void;
};

/**
 * The entry details inputs: which spot (a nearby one or a new one), the dish,
 * the rating and notes. The owner of the form handles location and submit.
 */
export function EntryFormFields({ control, nearbySpots, onSpotPicked }: EntryFormFieldsProps) {
  const styles = useThemedStyles(makeStyles);
  const spotId = useWatch({ control, name: 'spotId' });

  return (
    <View style={styles.root}>
      <View style={styles.section}>
        <Text variant="heading" role="heading">
          {nearbySpots.length > 0 ? 'Where did you eat?' : 'New spot'}
        </Text>
        {nearbySpots.length > 0 ? (
          <Controller
            control={control}
            name="spotId"
            render={({ field }) => (
              <SpotPicker
                spots={nearbySpots}
                value={field.value}
                onChange={(id) => {
                  onSpotPicked?.();
                  field.onChange(id);
                }}
              />
            )}
          />
        ) : null}
        {spotId === null ? (
          <>
            <Controller
              control={control}
              name="spotName"
              render={({ field, fieldState }) => (
                <TextField
                  label="Spot name"
                  placeholder="e.g. Ichiran Shibuya"
                  autoCapitalize="words"
                  returnKeyType="next"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={fieldState.error?.message}
                  ref={field.ref}
                />
              )}
            />
            <Controller
              control={control}
              name="spotAddress"
              render={({ field, fieldState }) => (
                <TextField
                  label="Address"
                  hint="Optional. Filled in from the map when it can be."
                  autoCapitalize="words"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={fieldState.error?.message}
                  ref={field.ref}
                />
              )}
            />
          </>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text variant="heading" role="heading">
          The meal
        </Text>
        <Controller
          control={control}
          name="dishName"
          render={({ field, fieldState }) => (
            <TextField
              label="Dish"
              placeholder="e.g. Tonkotsu ramen"
              autoCapitalize="sentences"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              ref={field.ref}
            />
          )}
        />
        <Controller
          control={control}
          name="rating"
          render={({ field, fieldState }) => (
            <View style={styles.rating}>
              <Text variant="label" aria-hidden importantForAccessibility="no">
                Rating
              </Text>
              <RatingStars aria-label="Rating" value={field.value} onChange={field.onChange} />
              {fieldState.error ? (
                <Text variant="caption" color="danger">
                  {fieldState.error.message}
                </Text>
              ) : null}
            </View>
          )}
        />
        <Controller
          control={control}
          name="notes"
          render={({ field, fieldState }) => (
            <TextField
              label="Notes"
              hint="Optional"
              placeholder="What stood out? Would you order it again?"
              multiline
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              ref={field.ref}
            />
          )}
        />
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.xl },
    section: { gap: t.spacing.md },
    rating: { gap: t.spacing.xs },
  }) as const;
