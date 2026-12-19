import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useEntries } from '@/features/entries/hooks/useEntries';
import { useSpots } from '@/features/spots/hooks/useSpots';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { EmptyState, Icon, Screen, showComingSoon, Text } from '@/ui';

import { AppearancePicker } from './components/AppearancePicker';
import { passportCode, profileStats, type ProfileStats } from './profileStats';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

/** The You tab: your passport card, totals, most visited spots and settings. */
export function YouScreen() {
  const styles = useThemedStyles(makeStyles);
  const { data: entries, isError: entriesFailed } = useEntries();
  const { data: spots, isError: spotsFailed } = useSpots();
  const stats = useMemo(
    () => (entries && spots ? profileStats(spots, entries) : null),
    [entries, spots],
  );

  if (entriesFailed || spotsFailed) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load your totals"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  if (!stats) return <Screen padded={false}>{null}</Screen>;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <IdCard stats={stats} />
        <Totals stats={stats} />
        {stats.topSpots.length > 0 ? <TopSpots stats={stats} /> : null}
        <Settings />
      </ScrollView>
    </Screen>
  );
}

function IdCard({ stats }: { stats: ProfileStats }) {
  const styles = useThemedStyles(makeStyles);
  const since = stats.since
    ? `Holder since ${stats.since.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
    : 'No stamps yet';
  const favourite = stats.topSpots[0];

  return (
    <View style={styles.card}>
      <View style={styles.cardBody}>
        <Text variant="labelSmall" color="onPrimary" style={styles.kicker}>
          FOOD PASSPORT
        </Text>
        <View style={styles.holder}>
          <Text variant="headline" color="onPrimary" role="heading">
            Your passport
          </Text>
          <Text variant="caption" color="onPrimary">
            {favourite ? `${since} · ${favourite.name} regular` : since}
          </Text>
        </View>
      </View>
      <View style={styles.code} aria-hidden>
        <Text variant="labelSmall" color="onPrimary" numberOfLines={1} style={styles.codeText}>
          {passportCode(stats)}
        </Text>
      </View>
    </View>
  );
}

function Totals({ stats }: { stats: ProfileStats }) {
  const styles = useThemedStyles(makeStyles);
  const totals = [
    { value: String(stats.meals), label: stats.meals === 1 ? 'meal' : 'meals' },
    { value: String(stats.spots), label: stats.spots === 1 ? 'spot' : 'spots' },
    { value: `${stats.bestStreak}d`, label: 'best streak' },
  ];
  return (
    <View style={styles.totals}>
      {totals.map((total) => (
        <View key={total.label} style={styles.total} aria-label={`${total.value} ${total.label}`}>
          <Text variant="headline" tabular>
            {total.value}
          </Text>
          <Text variant="caption" color="textMuted">
            {total.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function TopSpots({ stats }: { stats: ProfileStats }) {
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const most = stats.topSpots[0]?.visitCount ?? 1;
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text variant="section" role="heading">
          Your regulars
        </Text>
        <Text variant="caption" color="textMuted">
          by visits
        </Text>
      </View>
      {stats.topSpots.map((spot, index) => (
        <Pressable
          key={spot.id}
          role="button"
          aria-label={`${spot.name}, ${spot.visitCount} visits`}
          onPress={() => router.push({ pathname: '/spot/[id]', params: { id: spot.id } })}
          style={styles.barRow}
        >
          <Text variant="labelMedium" numberOfLines={1} style={styles.barName}>
            {spot.name}
          </Text>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                index === 0 ? styles.fillPrimary : index === 1 ? styles.fillAccent : styles.fillInk,
                { width: `${Math.max(8, (spot.visitCount / most) * 100)}%` },
              ]}
            />
          </View>
          <Text variant="labelMedium" tabular style={styles.barCount}>
            {spot.visitCount}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Settings() {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const rows = [
    { label: 'Account & sync', value: 'Coming soon', highlight: true, feature: 'Account sync' },
    { label: 'Export my journal', value: 'CSV', feature: 'Export' },
    { label: 'About', value: `v${APP_VERSION}` },
  ];
  return (
    <View style={styles.settings}>
      <View style={styles.appearance}>
        <Text variant="heading">Appearance</Text>
        <AppearancePicker />
      </View>
      {rows.map((row) => (
        <Pressable
          key={row.label}
          role="button"
          aria-label={`${row.label}, ${row.value}`}
          onPress={row.feature ? () => showComingSoon(row.feature) : undefined}
          style={({ pressed }) => [
            styles.settingRow,
            styles.settingDivider,
            pressed && row.feature && styles.pressed,
          ]}
        >
          <Text variant="heading" style={styles.settingLabel}>
            {row.label}
          </Text>
          <Text variant="labelMedium" color={row.highlight ? 'secondary' : 'textMuted'}>
            {row.value}
          </Text>
          {row.feature ? (
            <Icon name="chevron-right" size={20} color={theme.colors.textMuted} />
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    content: { padding: t.spacing.lg, paddingTop: 0, gap: t.spacing.md },
    card: { borderRadius: t.radius.xxl - 4, backgroundColor: t.colors.primary, overflow: 'hidden' },
    // Tall enough to read as a passport even before the first stamp: the kicker sits at
    // the top and the holder's name at the bottom.
    cardBody: {
      minHeight: 150,
      justifyContent: 'space-between',
      gap: t.spacing.lg,
      padding: t.spacing.lg + 2,
    },
    holder: { gap: t.spacing.xs },
    kicker: { letterSpacing: 1.6 },
    code: {
      paddingHorizontal: t.spacing.lg + 2,
      paddingVertical: t.spacing.md - 2,
      backgroundColor: t.colors.primaryRaised,
    },
    codeText: { letterSpacing: 1.4 },
    totals: { flexDirection: 'row', gap: t.spacing.sm },
    total: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: t.spacing.md,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    panel: {
      padding: t.spacing.lg,
      gap: t.spacing.md,
      borderRadius: t.radius.xl,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    panelHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: 32 },
    barName: { width: 104 },
    track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: t.colors.surfaceMuted },
    fill: { height: 10, borderRadius: 5 },
    fillPrimary: { backgroundColor: t.colors.primary },
    fillAccent: { backgroundColor: t.colors.star },
    fillInk: { backgroundColor: t.colors.text },
    barCount: { width: 20, textAlign: 'right' },
    settings: {
      borderRadius: t.radius.xl,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      overflow: 'hidden',
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      minHeight: 52,
      paddingHorizontal: t.spacing.lg,
    },
    appearance: { gap: t.spacing.md, padding: t.spacing.lg },
    settingDivider: { borderTopWidth: 1, borderTopColor: t.colors.border },
    settingLabel: { flex: 1 },
    pressed: { backgroundColor: t.colors.surfaceMuted },
  }) as const;
