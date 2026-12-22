import type { ReactNode } from 'react';
import { Controller, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';

import type { SpotChoice } from '@/features/spots/spotChoices';
import { useThemedStyles, type Theme } from '@/theme';
import { RatingStars, Text, TextField } from '@/ui';

import { NOTES_MAX_LENGTH, type EntryFormOutput, type EntryFormValues } from '../entryForm.schema';
import { SpotPicker } from './SpotPicker';

export type EntryFormFieldsProps = {
  control: Control<EntryFormValues, unknown, EntryFormOutput>;
  /** Logged spots to offer, from `spotChoices`. Empty hides the picker. */
  spots: readonly SpotChoice[];
  /** Called when the user picks a spot themselves, so the form stops choosing for them. */
  onSpotPicked?: () => void;
  /** Drawn at the end of the "Where" section, such as the location card. */
  locationSlot?: ReactNode;
};

/**
 * The entry details inputs: which spot (a nearby one or a new one), the dish,
 * the rating and notes. The owner of the form handles location and submit.
 */
export function EntryFormFields({
  control,
  spots,
  onSpotPicked,
  locationSlot,
}: EntryFormFieldsProps) {
  const styles = useThemedStyles(makeStyles);
  const spotId = useWatch({ control, name: 'spotId' });

  return (
    <View style={styles.root}>
      <View style={styles.section}>
        <Controller
          control={control}
          name="dishName"
          render={({ field, fieldState }) => (
            <TextField
              label="Dish"
              labelAside="Optional"
              hint="What did you eat?"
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
              <Text variant="labelMedium" aria-hidden importantForAccessibility="no">
                Rating
              </Text>
              <View style={styles.ratingRow}>
                <RatingStars aria-label="Rating" value={field.value} onChange={field.onChange} />
                <Text variant="label" color="textMuted" tabular aria-hidden>
                  {field.value > 0 ? `${field.value}/5` : '–/5'}
                </Text>
              </View>
              <Text variant="caption" color={fieldState.error ? 'danger' : 'textMuted'}>
                {fieldState.error?.message ?? 'Tap a star'}
              </Text>
            </View>
          )}
        />
      </View>

      <View style={styles.section}>
        <Text variant="headline" role="heading">
          Where
        </Text>
        {spots.length > 0 ? (
          <Controller
            control={control}
            name="spotId"
            render={({ field }) => (
              <SpotPicker
                spots={spots}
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
                  label="Spot Name"
                  hint="Name of the restaurant, cafe, or food cart"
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
                  labelAside="Optional"
                  hint="Suggested from the map when it can be."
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
        {locationSlot}
      </View>

      <Controller
        control={control}
        name="notes"
        render={({ field, fieldState }) => (
          <TextField
            label="Tasting Notes"
            labelAside="Optional"
            hint="Highlight dishes ordered and memorable flavours"
            placeholder="What stood out? Would you order it again?"
            multiline
            maxLength={NOTES_MAX_LENGTH}
            showCount
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            ref={field.ref}
          />
        )}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.xl },
    section: { gap: t.spacing.md },
    rating: { gap: 6 },
    ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  }) as const;
