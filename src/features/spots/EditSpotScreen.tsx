import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LocationPickerModal } from '@/features/map/components/LocationPickerModal';
import { StaticMap } from '@/features/map/components/StaticMap';
import { useThemedStyles, type Theme } from '@/theme';
import { Button, Card, EmptyState, Screen, Text, TextField } from '@/ui';

import { AttachmentsField, PriceTierField } from './components/PlannedFields';
import { useSpot, useUpdateSpot } from './hooks/useSpots';
import type { SpotSummary } from './spot.schema';
import {
  spotFormSchema,
  spotToForm,
  toSpotUpdate,
  type SpotFormOutput,
  type SpotFormValues,
} from './spotForm.schema';

/** Renames a spot, fixes its address or moves its pin. Its visits keep their own locations. */
export function EditSpotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: spot, isError } = useSpot(id);

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load this spot"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }
  if (spot === undefined) return <Screen padded={false}>{null}</Screen>;
  if (spot === null) {
    return (
      <Screen>
        <EmptyState icon="storefront" title="Spot not found" message="It may have been deleted." />
      </Screen>
    );
  }

  return <EditSpotForm spot={spot} />;
}

function EditSpotForm({ spot }: { spot: SpotSummary }) {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const headerHeight = useHeaderHeight();
  const [pickingLocation, setPickingLocation] = useState(false);

  const { control, handleSubmit, setValue } = useForm<SpotFormValues, unknown, SpotFormOutput>({
    resolver: zodResolver(spotFormSchema),
    defaultValues: spotToForm(spot),
  });
  const location = useWatch({ control, name: 'location' });

  const update = useUpdateSpot();
  const onSave = handleSubmit((values) => {
    update.mutate({ id: spot.id, patch: toSpotUpdate(values) }, { onSuccess: () => router.back() });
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
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="Spot Name"
              hint="Name of the restaurant or food cart"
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
          name="address"
          render={({ field, fieldState }) => (
            <TextField
              label="Address"
              labelAside="Optional"
              autoCapitalize="words"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              ref={field.ref}
            />
          )}
        />
        <PriceTierField />
        <View style={styles.section}>
          <Text variant="labelMedium">Location</Text>
          <Card>
            <View style={styles.map}>
              <StaticMap coordinates={location} height={140} />
            </View>
            <View style={styles.pinRow}>
              <Text variant="caption" color="textMuted" style={styles.fill}>
                {"The spot's pin on your map. Each visit keeps the location it was logged at."}
              </Text>
              <Button label="Move pin" size="compact" onPress={() => setPickingLocation(true)} />
            </View>
          </Card>
        </View>
        <AttachmentsField />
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
            label="Save Spot"
            loading={update.isPending || update.isSuccess}
            onPress={() => void onSave()}
            style={styles.action}
          />
        </View>
      </SafeAreaView>
      <LocationPickerModal
        visible={pickingLocation}
        title={`Move ${spot.name}`}
        pinTitle="Spot location"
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
    section: { gap: 6 },
    map: { borderRadius: t.radius.md, overflow: 'hidden' },
    pinRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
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
