import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LocationSection } from '@/features/capture/components/LocationSection';
import { LocationPickerModal } from '@/features/map/components/LocationPickerModal';
import { useNearbySpots, useSpot } from '@/features/spots/hooks/useSpots';
import { useSuggestedAddress } from '@/features/spots/hooks/useSuggestedAddress';
import { spotChoices } from '@/features/spots/spotChoices';
import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Screen, Text } from '@/ui';

import { EntryFormFields } from './components/EntryFormFields';
import type { EntryWithDetails } from './entry.schema';
import {
  entryFormSchema,
  entryToForm,
  toEntryUpdate,
  type EntryFormOutput,
  type EntryFormValues,
} from './entryForm.schema';
import { useEntry, useUpdateEntry } from './hooks/useEntries';

/**
 * Edits a saved meal with the same fields as the capture flow: the spot (its
 * own, a nearby one or a new one), the dish, rating and notes, and the pin.
 */
export function EditEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: entry, isError } = useEntry(id);

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load this meal"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }
  if (entry === undefined) return <Screen padded={false}>{null}</Screen>;
  if (entry === null) {
    return (
      <Screen>
        <EmptyState icon="restaurant" title="Meal not found" message="It may have been deleted." />
      </Screen>
    );
  }

  return <EditEntryForm entry={entry} />;
}

function EditEntryForm({ entry }: { entry: EntryWithDetails }) {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const headerHeight = useHeaderHeight();
  const [pickingLocation, setPickingLocation] = useState(false);

  const { control, handleSubmit, setValue, getValues, formState } = useForm<
    EntryFormValues,
    unknown,
    EntryFormOutput
  >({
    resolver: zodResolver(entryFormSchema),
    defaultValues: entryToForm(entry),
  });
  const location = useWatch({ control, name: 'location' });
  const spotId = useWatch({ control, name: 'spotId' });

  // The meal's own spot always stays on the list, even when its pin moves away.
  const currentSpot = useSpot(entry.spotId).data ?? null;
  const nearby = useNearbySpots(location);
  const spots = useMemo(
    () => spotChoices(nearby.data ?? [], currentSpot, location),
    [nearby.data, currentSpot, location],
  );

  // Moving the meal to a new spot: suggest an address for it, unless the user typed one.
  const suggestedAddress = useSuggestedAddress(spotId === null ? location : null);
  const lastSuggestion = useRef('');
  useEffect(() => {
    if (!suggestedAddress) return;
    const current = getValues('spotAddress');
    if (current === '' || current === lastSuggestion.current) {
      setValue('spotAddress', suggestedAddress);
    }
    lastSuggestion.current = suggestedAddress;
  }, [suggestedAddress, getValues, setValue]);

  const update = useUpdateEntry();
  const onSave = handleSubmit((values) => {
    update.mutate(
      { id: entry.id, patch: toEntryUpdate(values) },
      { onSuccess: () => router.back() },
    );
  });

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={styles.fill}
    >
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <EntryFormFields
          control={control}
          spots={spots}
          locationSlot={
            <LocationSection
              location={
                location
                  ? { status: 'found', location: { ...location, source: 'manual' } }
                  : { status: 'unavailable' }
              }
              label="Where you ate"
              error={formState.errors.location?.message}
              onEdit={() => setPickingLocation(true)}
            />
          }
        />
      </ScrollView>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.footer}>
        {update.isError ? (
          <Text color="danger" role="alert">
            {"Couldn't save your changes. Please try again."}
          </Text>
        ) : null}
        <View style={styles.actions}>
          <Button
            label="Discard"
            variant="secondary"
            onPress={() => router.back()}
            style={styles.action}
          />
          <Button
            label="Save Meal"
            loading={update.isPending || update.isSuccess}
            onPress={() => void onSave()}
            style={styles.action}
          />
        </View>
      </SafeAreaView>
      <LocationPickerModal
        visible={pickingLocation}
        title="Where you ate"
        initial={location}
        onConfirm={(pin) => setValue('location', pin, { shouldDirty: true })}
        onClose={() => setPickingLocation(false)}
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (t: Theme) =>
  ({
    fill: { flex: 1 },
    content: { padding: t.spacing.lg, gap: t.spacing.xl },
    actions: { flexDirection: 'row', gap: t.spacing.md },
    action: { flex: 1 },
    footer: {
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.md,
      paddingBottom: t.spacing.lg,
      gap: t.spacing.sm,
      backgroundColor: t.colors.background,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
    },
  }) as const;
