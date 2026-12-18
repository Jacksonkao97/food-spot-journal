import { View } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';
import { Button, Card, Chip, Text, showComingSoon } from '@/ui';

/**
 * Fields the BiteJournal design has that the data model doesn't yet: a spot's price tier and
 * extra attachments. They look like the design but only say "coming soon" when pressed.
 */

const PRICE_TIERS = ['$ <$15', '$$ $15–30', '$$$ $30–60', '$$$$ $60+'] as const;

export function PriceTierField() {
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text variant="labelMedium">Price Tier</Text>
        <Text variant="labelSmall" color="textMuted">
          Coming soon
        </Text>
      </View>
      <View style={styles.grid}>
        {PRICE_TIERS.map((tier) => (
          <Chip
            key={tier}
            label={tier}
            onPress={() => showComingSoon('Price tiers')}
            style={styles.tier}
          />
        ))}
      </View>
      <Text variant="caption" color="textMuted">
        Based on typical spend per person
      </Text>
    </View>
  );
}

export function AttachmentsField() {
  const styles = useThemedStyles(makeStyles);

  return (
    <Card style={styles.attachments}>
      <Button
        label="Attach File"
        icon="attach-file"
        variant="secondary"
        size="compact"
        onPress={() => showComingSoon('More photos and files')}
      />
      <Text variant="caption" color="textMuted" style={styles.fill} align="right">
        One photo per visit for now
      </Text>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  ({
    field: { gap: t.spacing.sm },
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
    tier: { flexBasis: '47%', flexGrow: 1, justifyContent: 'center' },
    attachments: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    fill: { flex: 1 },
  }) as const;
