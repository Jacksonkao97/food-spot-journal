import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';

import { SpotPicker } from '@/features/entries/components/SpotPicker';
import {
  emptyEntryForm,
  entryFormSchema,
  toNewEntry,
  type EntryFormOutput,
  type EntryFormValues,
} from '@/features/entries/entryForm.schema';
import type { Entry } from '@/features/entries/entry.schema';
import { useNearbySpots } from '@/features/spots/hooks/useSpots';
import { useSuggestedAddress } from '@/features/spots/hooks/useSuggestedAddress';
import { spotChoices } from '@/features/spots/spotChoices';
import { formatDistance, type Coordinates } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Icon, StarPicker, Text, TextField } from '@/ui';

import type { SheetSpot } from '../addSheetSpots';
import { getDraftLocation, type CaptureDraft } from '../captureDraftStore';
import { describeDraftLocation, formatTakenAt } from '../captureFormat';
import { useSaveEntry } from '../hooks/useSaveEntry';
import { useTargetSpot } from '../hooks/useTargetSpot';
import { CameraOffNotice } from './CameraOffNotice';
import { VisitedSpotsModal } from './VisitedSpotsModal';

const RATING_WORDS = ['', 'Not for me', 'It was OK', 'Pretty good', 'Really good', 'Loved it'];

export type AddDetailsStepProps = {
  draft: CaptureDraft;
  /** The spot is fixed ("Add another visit"), so it can't be changed here. */
  spotLocked: boolean;
  /** The user chose "New spot" before the photo. */
  newSpotChosen: boolean;
  /** Every spot in the journal, for "Choose a visited spot". */
  spots: readonly SheetSpot[];
  /** Makes a visited spot the one this meal is added to. */
  onSelectSpot: (spotId: string) => void;
  /** Takes or picks another photo; the current one stays until there is a new one. */
  onRetake: () => void;
  retaking?: boolean;
  /** Why picking another photo failed. */
  photoError?: string | null;
  /** Set after the user refused the camera for a retake. */
  cameraOff?: { canAskAgain: boolean } | null;
  onPlacePin: () => void;
  onSaved: (entry: Entry) => void;
};

/**
 * The add drawer once there is a photo: where it was, the spot, the dish, a rating and notes.
 * Save turns on once the dish and the rating are filled in.
 */
export function AddDetailsStep({
  draft,
  spotLocked,
  newSpotChosen,
  spots,
  onSelectSpot,
  onRetake,
  retaking = false,
  photoError = null,
  cameraOff = null,
  onPlacePin,
  onSaved,
}: AddDetailsStepProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  const targetSpot = useTargetSpot();
  const draftLocation = getDraftLocation(draft, targetSpot);
  const where = describeDraftLocation(draft, draftLocation);
  const found = draftLocation.status === 'found' ? draftLocation.location : null;
  const lat = found?.lat;
  const lng = found?.lng;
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

  // The form's location follows the draft: device lookup, EXIF or a pin placed on the map.
  const submitted = formState.isSubmitted;
  useEffect(() => {
    setValue('location', location, { shouldValidate: submitted });
  }, [location, setValue, submitted]);

  const nearby = useNearbySpots(location);
  const choices = useMemo(
    () => spotChoices(nearby.data ?? [], targetSpot, location),
    [nearby.data, targetSpot, location],
  );

  // The nearest spot is picked until the user picks one (here or before the photo).
  const spotPicked = useRef(newSpotChosen);
  const targetSpotId = targetSpot?.id;
  useEffect(() => {
    if (!nearby.data || spotPicked.current) return;
    setValue('spotId', nearby.data[0]?.id ?? null);
  }, [nearby.data, setValue]);
  useEffect(() => {
    if (!targetSpotId) return;
    spotPicked.current = true;
    setValue('spotId', targetSpotId);
  }, [targetSpotId, setValue]);

  // A new spot's address comes from reverse geocoding unless the user typed their own.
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

  // The same for its name, when the pin was put on a store on the map.
  const placeName = draft.placeName ?? '';
  const lastPlaceName = useRef('');
  useEffect(() => {
    if (getValues('spotName') === lastPlaceName.current) setValue('spotName', placeName);
    lastPlaceName.current = placeName;
  }, [placeName, getValues, setValue]);

  const [choosingVisited, setChoosingVisited] = useState(false);
  const [changingSpot, setChangingSpot] = useState(false);
  const spotId = useWatch({ control, name: 'spotId' });
  const dishName = useWatch({ control, name: 'dishName' });
  const rating = useWatch({ control, name: 'rating' });
  const ready = dishName.trim().length > 0 && rating > 0;
  const chosen = choices.find((choice) => choice.id === spotId) ?? null;

  const save = useSaveEntry();
  const onSave = handleSubmit((values) => {
    save.mutate(
      { photoUri: draft.photo.uri, entry: toNewEntry(values, { visitedAt: draft.capturedAt }) },
      { onSuccess: onSaved },
    );
  });

  const locationError = formState.errors.location?.message;

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="headline" role="heading">
          {spotLocked ? 'Add a visit' : 'Add a meal'}
        </Text>

        <View style={styles.photoBox}>
          <Image
            source={{ uri: draft.photo.uri }}
            style={styles.photo}
            contentFit="cover"
            accessibilityLabel={
              draft.source === 'gallery' ? 'Photo you picked' : 'Photo you just took'
            }
          />
          <Pressable
            role="button"
            aria-label={draft.source === 'gallery' ? 'Choose another' : 'Retake'}
            aria-busy={retaking}
            disabled={retaking}
            onPress={onRetake}
            style={styles.retake}
          >
            <Icon name="replay" size={16} color={theme.colors.onCamera} />
            <Text variant="labelMedium" color="onCamera">
              {draft.source === 'gallery' ? 'Choose another' : 'Retake'}
            </Text>
          </Pressable>
          <View style={styles.timeChip}>
            <Text variant="labelMedium">{formatTakenAt(draft.capturedAt)}</Text>
          </View>
        </View>

        {photoError ? (
          <Text variant="caption" color="danger" role="alert">
            {photoError}
          </Text>
        ) : null}

        {cameraOff ? <CameraOffNotice canAskAgain={cameraOff.canAskAgain} /> : null}

        <View style={[styles.locationRow, locationError ? styles.invalid : null]}>
          <Icon
            name={where.icon}
            size={18}
            color={where.missing ? theme.colors.warning : theme.colors.primary}
          />
          <Text variant="caption" style={styles.fill} numberOfLines={1}>
            {where.text}
          </Text>
          <Pressable
            role="button"
            aria-label={where.missing ? 'Place pin' : 'Adjust pin'}
            onPress={onPlacePin}
            hitSlop={8}
          >
            <Text variant="labelMedium" color="primary">
              {where.missing ? 'Place pin' : 'Adjust pin'}
            </Text>
          </Pressable>
        </View>
        {locationError ? (
          <Text variant="caption" color="danger" role="alert">
            {locationError}
          </Text>
        ) : null}

        {spotLocked || (chosen && !changingSpot) ? (
          <View style={styles.spotRow}>
            <Icon name="storefront" size={20} color={theme.colors.primary} />
            <Text variant="heading" numberOfLines={1} style={styles.fill}>
              {chosen?.name ?? targetSpot?.name ?? ''}
              <Text variant="body" color="textMuted">
                {chosen?.distanceM != null ? ` · ${formatDistance(chosen.distanceM)}` : ''}
              </Text>
            </Text>
            {spotLocked ? (
              <Icon name="check" size={20} color={theme.colors.primary} />
            ) : (
              <Pressable
                role="button"
                aria-label="Change spot"
                onPress={() => setChangingSpot(true)}
                hitSlop={8}
              >
                <Text variant="labelMedium" color="primary">
                  Change
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.section}>
            {spots.length > 0 ? (
              <Button
                label="Choose a visited spot"
                icon="storefront"
                variant="secondary"
                fullWidth
                onPress={() => setChoosingVisited(true)}
              />
            ) : null}
            {choices.length > 0 ? (
              <Controller
                control={control}
                name="spotId"
                render={({ field }) => (
                  <SpotPicker
                    spots={choices}
                    value={field.value}
                    onChange={(value) => {
                      spotPicked.current = true;
                      field.onChange(value);
                      if (value !== null) setChangingSpot(false);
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
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="e.g. Ichiran Shibuya"
                      error={fieldState.error?.message}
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
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              </>
            ) : null}
          </View>
        )}

        <Controller
          control={control}
          name="dishName"
          render={({ field, fieldState }) => (
            <TextField
              label="Dish"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              placeholder="What did you eat?"
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="rating"
          render={({ field }) => (
            <View style={styles.section}>
              <View style={styles.ratingHeader}>
                <Text variant="labelMedium" aria-hidden importantForAccessibility="no">
                  How was it?
                </Text>
                <Text variant="labelMedium" color={field.value ? 'secondary' : 'textMuted'}>
                  {field.value ? RATING_WORDS[field.value] : 'Tap a star'}
                </Text>
              </View>
              <StarPicker aria-label="Rating" value={field.value} onChange={field.onChange} />
            </View>
          )}
        />

        <Controller
          control={control}
          name="notes"
          render={({ field, fieldState }) => (
            <TextField
              label="Notes"
              labelAside="Optional"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              placeholder="What stood out?"
              multiline
              error={fieldState.error?.message}
            />
          )}
        />
      </ScrollView>

      <VisitedSpotsModal
        visible={choosingVisited}
        spots={spots}
        selectedId={spotId}
        onSelect={(id) => {
          spotPicked.current = true;
          onSelectSpot(id);
          setValue('spotId', id);
          setChangingSpot(false);
        }}
        onClose={() => setChoosingVisited(false)}
      />

      <View style={styles.footer}>
        {save.isError ? (
          <Text color="danger" role="alert">
            {"Couldn't save this meal. Please try again."}
          </Text>
        ) : null}
        <Button
          label="Save to journal"
          fullWidth
          disabled={!ready}
          aria-describedby={ready ? undefined : 'save-hint'}
          loading={save.isPending || save.isSuccess}
          onPress={() => void onSave()}
        />
        {ready ? null : (
          <Text nativeID="save-hint" variant="caption" color="textMuted" align="center">
            Add a dish name and a rating to save
          </Text>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (t: Theme) =>
  ({
    fill: { flex: 1, minWidth: 0 },
    content: { gap: t.spacing.md + 2, paddingBottom: t.spacing.lg },
    section: { gap: t.spacing.sm },
    photoBox: { height: 150, borderRadius: t.radius.xl, overflow: 'hidden' },
    photo: { width: '100%', height: '100%' },
    retake: {
      position: 'absolute',
      top: t.spacing.sm + 2,
      right: t.spacing.sm + 2,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 36,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.photoScrim,
    },
    timeChip: {
      position: 'absolute',
      left: t.spacing.sm + 2,
      bottom: t.spacing.sm + 2,
      paddingHorizontal: t.spacing.md,
      paddingVertical: 6,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface,
    },
    locationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      minHeight: 44,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    invalid: { borderColor: t.colors.danger },
    spotRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm + 2,
      minHeight: 52,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    ratingHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    footer: { gap: t.spacing.sm, paddingTop: t.spacing.sm },
  }) as const;
