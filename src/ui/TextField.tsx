import { useState, type ComponentProps } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { fontFamilyFor, useTheme, useThemedStyles, type Theme } from '@/theme';

import { Text } from './Text';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'aria-label'> & {
  /** Visible label, also the input's accessible name. */
  label: string;
  /** Validation message. Turns the outline red and replaces the hint. */
  error?: string;
  /** Helper text under the input. */
  hint?: string;
  /** Small text at the right of the label, such as "Optional". */
  labelAside?: string;
  /** Shows "12/2000" under the input. Needs `maxLength`. */
  showCount?: boolean;
  ref?: ComponentProps<typeof TextInput>['ref'];
};

/** A labelled text input with an optional hint and validation message. */
export function TextField({
  label,
  error,
  hint,
  labelAside,
  showCount = false,
  multiline,
  onFocus,
  onBlur,
  ref,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  const message = error ?? hint;

  return (
    <View style={styles.root}>
      {/* The input carries the label as its accessible name, so this copy is hidden from screen readers. */}
      <View style={styles.labelRow}>
        <Text variant="labelMedium" aria-hidden importantForAccessibility="no">
          {label}
        </Text>
        {labelAside ? (
          <Text variant="labelSmall" color="textMuted">
            {labelAside}
          </Text>
        ) : null}
      </View>
      <TextInput
        ref={ref}
        aria-label={label}
        accessibilityHint={message}
        multiline={multiline}
        placeholderTextColor={theme.colors.textMuted}
        selectionColor={theme.colors.primary}
        cursorColor={theme.colors.primary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          error !== undefined && styles.invalid,
        ]}
        {...rest}
      />
      {message || showCount ? (
        <View style={styles.helperRow}>
          <Text variant="caption" color={error ? 'danger' : 'textMuted'} style={styles.helper}>
            {message}
          </Text>
          {showCount && rest.maxLength !== undefined ? (
            <Text variant="labelSmall" color="textMuted" tabular aria-hidden>
              {`${rest.value?.length ?? 0}/${rest.maxLength}`}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: 6 },
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    helperRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
    helper: { flex: 1 },
    // Breeze inset field: surface-2 fill with a hairline, primary outline on focus.
    input: {
      ...t.typography.bodyLarge,
      fontFamily: fontFamilyFor(t.typography.bodyLarge.fontWeight),
      fontWeight: undefined,
      color: t.colors.text,
      backgroundColor: t.colors.surfaceMuted,
      minHeight: t.minTouchTarget,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.md,
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    multiline: { minHeight: 96, textAlignVertical: 'top' },
    focused: { borderColor: t.colors.primary },
    invalid: { borderColor: t.colors.danger },
  }) as const;
