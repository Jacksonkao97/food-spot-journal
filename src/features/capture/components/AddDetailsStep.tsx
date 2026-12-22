import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Controller,
  useForm,
  useWatch,
  type UseFormGetValues,
  type UseFormSetValue,
} from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type TextInput,
} from 'react-native';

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
import { usePlaceSuggestion } from '@/features/spots/hooks/usePlaceSuggestion';
import { spotChoices } from '@/features/spots/spotChoices';
import { formatDistance, type Coordinates } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Icon, StarPicker, Text, TextField } from '@/ui';

import type { SheetSpot } from '../addSheetSpots';
import {
  getDraftLocation,
  useCaptureDraftStore,
  type CaptureDraft,
  type DraftLocation,
} from '../captureDraftStore';
import { describeDraftLocation, formatTakenAt } from '../captureFormat';
import { useSaveEntry } from '../hooks/useSaveEntry';
import { useTargetSpot } from '../hooks/useTargetSpot';
import { AccessOffNotice } from './AccessOffNotice';
import { MealMap } from './MealMap';
import { VisitedSpotsModal } from './VisitedSpotsModal';

const RATING_WORDS = ['', 'Not for me', 'It was OK', 'Pretty good', 'Really good', 'Loved it'];

export type AddDetailsStepProps = {
  draft: CaptureDraft;
  /** The spot is fixed ("Add another visit"), so it can't be changed here. */
  spotLocked: boolean;
  /** Where the phone is now: the pin's starting point when the photo has no location. */
  here: Coordinates | null;
  /** True while that is still being looked up. */
  findingHere: boolean;
  /** Every spot in the journal, for "Choose a visited spot". */
  spots: readonly SheetSpot[];
  /** Makes a visited spot the one this meal is added to, or `null` for a new spot. */
  onSelectSpot: (spotId: string | null) => void;
  /** Takes or picks another photo; the current one stays until there is a new one. */
  onRetake: () => void;
  retaking?: boolean;
  /** Why picking another photo failed. */
  photoError?: string | null;
  /** Set after the user refused the camera for a retake. */
  cameraOff?: { canAskAgain: boolean } | null;
  /** The same for the gallery. */
  photosOff?: { canAskAgain: boolean } | null;
  onSaved: (entry: Entry) => void;
};

/**
 * The add drawer once there is a photo: a map with the pin, the spot, a rating, the dish and
 * notes. A new spot's name and address are looked up from the pin; the user can stop that and
 * type. Save says what is missing.
 */
export function AddDetailsStep({
  draft,
  spotLocked,
  here,
  findingHere,
  spots,
  onSelectSpot,
  onRetake,
  retaking = false,
  photoError = null,
  cameraOff = null,
  photosOff = null,
  onSaved,
}: AddDetailsStepProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  const targetSpot = useTargetSpot();
  const setManualLocation = useCaptureDraftStore((s) => s.setManualLocation);
  const known = getDraftLocation(draft, targetSpot, here);
  const draftLocation: DraftLocation =
    known.status === 'unavailable' && findingHere ? { status: 'locating' } : known;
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
  const spotPicked = useRef(false);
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

  const [choosingVisited, setChoosingVisited] = useState(false);
  const [changingSpot, setChangingSpot] = useState(false);
  const spotId = useWatch({ control, name: 'spotId' });
  const chosen = choices.find((choice) => choice.id === spotId) ?? null;

  // A new spot's name and address are looked up from the pin until the user stops it; moving
  // the pin starts again. What the user typed is never replaced.
  const [stopped, setStopped] = useState(false);
  const newSpotAt = spotId === null && nearby.data ? location : null;
  const place = usePlaceSuggestion(newSpotAt, {
    enabled: !stopped,
    // A store tapped on the map already gave the name.
    findName: !draft.placeName,
  });
  const locating = draftLocation.status === 'locating';
  const findingName = !stopped && (locating || place.findingName);
  const findingAddress = !stopped && (locating || place.findingAddress);
  const suggestedName = draft.placeName ?? place.name;
  useSuggestedValue('spotName', suggestedName, getValues, setValue);
  useSuggestedValue('spotAddress', place.address, getValues, setValue);
  const spotNameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const spotName = useWatch({ control, name: 'spotName' });
  const nameHint =
    place.name && spotName === place.name && !draft.placeName
      ? 'Found on OpenStreetMap. Change it if it’s not the right place.'
      : undefined;

  const movePin = (to: Coordinates, placeName: string | null) => {
    setStopped(false);
    setManualLocation(draft.id, to, placeName);
  };
  const pickSpot = (id: string) => {
    spotPicked.current = true;
    onSelectSpot(id);
    setValue('spotId', id);
    setChangingSpot(false);
  };

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionTop = useRef<Partial<Record<FormSection, number>>>({});
  const measure = (section: FormSection, e: LayoutChangeEvent) => {
    sectionTop.current[section] = e.nativeEvent.layout.y;
  };

  const save = useSaveEntry();
  const submit = () =>
    handleSubmit(
      (values) => {
        save.mutate(
          { photoUri: draft.photo.uri, entry: toNewEntry(values, { visitedAt: draft.capturedAt }) },
          { onSuccess: onSaved },
        );
      },
      (errors) => {
        // The form is longer than the drawer, so bring the first problem into view.
        const section = errors.location
          ? 'map'
          : errors.spotName || errors.spotAddress
            ? 'spot'
            : 'details';
        scroll.current?.scrollTo({ y: sectionTop.current[section] ?? 0 });
      },
    )();

  const locationError = formState.errors.location?.message;

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView
        ref={scroll}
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

        {cameraOff ? <AccessOffNotice what="camera" {...cameraOff} /> : null}
        {photosOff ? <AccessOffNotice what="photos" {...photosOff} /> : null}

        <View style={styles.section} onLayout={(e) => measure('map', e)}>
          <MealMap
            location={location}
            fallback={here ?? targetSpot ?? spots[0] ?? null}
            spots={spotLocked ? NO_SPOTS : spots}
            onMove={movePin}
            onSelectSpot={(spot) => {
              movePin({ lat: spot.lat, lng: spot.lng }, null);
              pickSpot(spot.id);
            }}
          />
          <View style={styles.locationRow}>
            <Icon
              name={where.icon}
              size={18}
              color={location ? theme.colors.primary : theme.colors.warning}
            />
            <View style={styles.fill}>
              <Text variant="labelMedium" role="status">
                {where.text}
              </Text>
              <Text variant="caption" color="textMuted">
                {where.hint}
              </Text>
            </View>
          </View>
          {locationError ? (
            <Text variant="caption" color="danger" role="alert">
              {locationError}
            </Text>
          ) : null}
        </View>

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
          <View style={styles.section} onLayout={(e) => measure('spot', e)}>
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
                      if (value === null) onSelectSpot(null);
                      else setChangingSpot(false);
                    }}
                  />
                )}
              />
            ) : null}
            {spotId === null ? (
              <>
                {findingName || findingAddress ? (
                  <View style={styles.finding}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                    <Text variant="caption" color="textMuted" style={styles.fill} role="status">
                      Finding the spot…
                    </Text>
                    <Button
                      label="Type it myself"
                      variant="ghost"
                      size="compact"
                      onPress={() => {
                        setStopped(true);
                        place.cancel();
                        spotNameInput.current?.focus();
                      }}
                    />
                  </View>
                ) : null}
                <Controller
                  control={control}
                  name="spotName"
                  render={({ field, fieldState }) => (
                    <TextField
                      label="Spot Name"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      placeholder={findingName ? 'Finding the name…' : 'e.g. Ichiran Shibuya'}
                      hint={nameHint}
                      error={fieldState.error?.message}
                      ref={spotNameInput}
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
                      placeholder={findingAddress ? 'Finding the address…' : undefined}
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
              labelAside="Optional"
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
          render={({ field, fieldState }) => (
            <View style={styles.section} onLayout={(e) => measure('details', e)}>
              <View style={styles.ratingHeader}>
                <Text variant="labelMedium" aria-hidden importantForAccessibility="no">
                  How was it?
                </Text>
                <Text variant="labelMedium" color={field.value ? 'secondary' : 'textMuted'}>
                  {field.value ? RATING_WORDS[field.value] : 'Tap a star'}
                </Text>
              </View>
              <StarPicker aria-label="Rating" value={field.value} onChange={field.onChange} />
              {fieldState.error ? (
                <Text variant="caption" color="danger" role="alert">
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
        onSelect={pickSpot}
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
          loading={save.isPending || save.isSuccess}
          onPress={() => void submit()}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/** The parts of the form that Save can send the user back to. */
type FormSection = 'map' | 'spot' | 'details';

const NO_SPOTS: readonly SheetSpot[] = [];

/**
 * Fills a form field with a looked-up value, and follows it when the pin moves, as long as the
 * field is empty or still holds the last suggestion.
 */
function useSuggestedValue(
  field: 'spotName' | 'spotAddress',
  suggestion: string | null,
  getValues: UseFormGetValues<EntryFormValues>,
  setValue: UseFormSetValue<EntryFormValues>,
) {
  const last = useRef('');
  useEffect(() => {
    const current = getValues(field);
    const next = suggestion ?? '';
    if (current !== next && (current === '' || current === last.current)) {
      setValue(field, next, { shouldValidate: next !== '' });
    }
    last.current = next;
  }, [field, suggestion, getValues, setValue]);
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
    locationRow: { flexDirection: 'row', gap: t.spacing.sm },
    finding: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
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
