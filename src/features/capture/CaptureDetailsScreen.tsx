import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EntryFormFields } from '@/features/entries/components/EntryFormFields';
import {
  emptyEntryForm,
  entryFormSchema,
  toNewEntry,
  type EntryFormOutput,
  type EntryFormValues,
} from '@/features/entries/entryForm.schema';
import { useNearbySpots } from '@/features/spots/hooks/useSpots';
import { useSuggestedAddress } from '@/features/spots/hooks/useSuggestedAddress';
import { AttachmentsField, PriceTierField } from '@/features/spots/components/PlannedFields';
import { spotChoices } from '@/features/spots/spotChoices';
import type { Coordinates } from '@/lib/geo';
import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Screen, Text } from '@/ui';

import { formatTakenAt } from './CaptureReviewScreen';
import { getDraftLocation, useCaptureDraftStore, type CaptureDraft } from './captureDraftStore';
import { LocationSection } from './components/LocationSection';
import { useSaveEntry } from './hooks/useSaveEntry';
import { useTargetSpot } from './hooks/useTargetSpot';

/**
 * Last step of the capture flow: pick a nearby spot or name a new one, name the
 * dish, rate it and save. Saving stores the photo, writes everything in one
 * transaction and opens the spot. From "Add another visit", that spot is picked
 * already, and its location stands in when the photo has none.
 */
export function CaptureDetailsScreen() {
  const router = useRouter();
  const draft = useCaptureDraftStore((s) => s.draft);

  if (!draft) {
    return (
      <Screen>
        <EmptyState
          icon="photo-camera"
          title="No photo yet"
          message="Take a photo of your meal to start a new entry."
          action={<Button label="Open camera" fullWidth onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  return <DetailsForm draft={draft} />;
}

function DetailsForm({ draft }: { draft: CaptureDraft }) {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const headerHeight = useHeaderHeight();

  const targetSpot = useTargetSpot();
  const draftLocation = getDraftLocation(draft, targetSpot);
  const found = draftLocation.status === 'found' ? draftLocation.location : null;
  const lat = found?.lat;
  const lng = found?.lng;
  // Stable while the pin stays put, so effects and queries only rerun when it moves.
  const location = useMemo<Coordinates | null>(
    () => (lat !== undefined && lng !== undefined ? { lat, lng } : null),
    [lat, lng],
  );

  const { control, handleSubmit, setValue, getValues, formState } = useForm<
    EntryFormValues,
    unknown,
    EntryFormOutput
  >({
    resolver: zodResolver(entryFormSchema),
    defaultValues: { ...emptyEntryForm, location },
  });

  // Keep the form's location in step with the draft (device fix arriving, pin moved).
  const submitted = formState.isSubmitted;
  useEffect(() => {
    setValue('location', location, { shouldValidate: submitted });
  }, [location, setValue, submitted]);

  // Suggest the nearest logged spot until the user picks one themselves.
  const nearby = useNearbySpots(location);
  const spots = useMemo(
    () => spotChoices(nearby.data ?? [], targetSpot, location),
    [nearby.data, targetSpot, location],
  );
  const spotPicked = useRef(false);
  const targetSpotId = targetSpot?.id;
  useEffect(() => {
    if (!nearby.data) return;
    const current = getValues('spotId');
    if (!spotPicked.current) {
      setValue('spotId', nearby.data[0]?.id ?? null);
    } else if (
      current !== null &&
      current !== targetSpotId &&
      !nearby.data.some((spot) => spot.id === current)
    ) {
      // The pin moved away from the spot they picked.
      setValue('spotId', null);
    }
  }, [nearby.data, targetSpotId, getValues, setValue]);

  // "Add another visit": the user picked the spot on its screen, so it wins over suggestions.
  useEffect(() => {
    if (!targetSpotId) return;
    spotPicked.current = true;
    setValue('spotId', targetSpotId);
  }, [targetSpotId, setValue]);

  // Prefill a new spot's address, unless the user has typed their own.
  const suggestedAddress = useSuggestedAddress(location);
  const lastSuggestion = useRef('');
  useEffect(() => {
    if (!suggestedAddress) return;
    const current = getValues('spotAddress');
    if (current === '' || current === lastSuggestion.current) {
      setValue('spotAddress', suggestedAddress);
    }
    lastSuggestion.current = suggestedAddress;
  }, [suggestedAddress, getValues, setValue]);

  const save = useSaveEntry();
  const onSave = handleSubmit((values) => {
    save.mutate(
      { photoUri: draft.photo.uri, entry: toNewEntry(values, { visitedAt: draft.capturedAt }) },
      {
        // Replacing the capture modal with the spot closes the flow, which clears the draft.
        onSuccess: (entry) =>
          router.replace({ pathname: '/spot/[id]', params: { id: entry.spotId } }),
      },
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
        <View style={styles.photoRow}>
          <Image
            source={{ uri: draft.photo.uri }}
            style={styles.thumbnail}
            contentFit="cover"
            accessibilityLabel="Your meal photo"
          />
          <View style={styles.fill}>
            <Text variant="label">Meal Photo</Text>
            <Text variant="caption" color="textMuted">
              {formatTakenAt(draft.capturedAt)}
            </Text>
          </View>
        </View>
        <View style={styles.section}>
          <Text variant="headline" role="heading">
            Choose Spot on Map
          </Text>
          <LocationSection
            location={draftLocation}
            error={formState.errors.location?.message}
            onEdit={() => router.push('/capture/location')}
          />
        </View>
        <EntryFormFields
          control={control}
          spots={spots}
          onSpotPicked={() => (spotPicked.current = true)}
        />
        <PriceTierField />
        <AttachmentsField />
      </ScrollView>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.footer}>
        {save.isError ? (
          <Text color="danger" role="alert">
            {"Couldn't save this meal. Please try again."}
          </Text>
        ) : null}
        <View style={styles.actions}>
          <Button
            label="Discard"
            variant="secondary"
            onPress={() => router.dismissTo('/journal')}
            style={styles.action}
          />
          <Button
            label="Save Visit"
            loading={save.isPending || save.isSuccess}
            onPress={() => void onSave()}
            style={styles.action}
          />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (t: Theme) =>
  ({
    fill: { flex: 1 },
    content: { padding: t.spacing.lg, gap: t.spacing.xl },
    section: { gap: t.spacing.md },
    photoRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    actions: { flexDirection: 'row', gap: t.spacing.md },
    action: { flex: 1 },
    thumbnail: {
      width: 72,
      height: 72,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surfaceMuted,
    },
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
