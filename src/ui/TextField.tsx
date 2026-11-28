import { useState, type ComponentProps } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Text } from './Text';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'aria-label'> & {
  /** Visible label, also the input's accessible name. */
  label: string;
  /** Validation message. Turns the outline red and replaces the hint. */
  error?: string;
  /** Helper text under the input. */
  hint?: string;
  ref?: ComponentProps<typeof TextInput>['ref'];
};

/** A labelled text input with an optional hint and validation message. */
export function TextField({
  label,
  error,
  hint,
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
      <Text variant="label" aria-hidden importantForAccessibility="no">
        {label}
      </Text>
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
      {message ? (
        <Text variant="caption" color={error ? 'danger' : 'textMuted'}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.xs },
    input: {
      ...t.typography.body,
      color: t.colors.text,
      backgroundColor: t.colors.surface,
      minHeight: t.minTouchTarget,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
      borderRadius: t.radius.md,
      // textMuted, not border: an input's outline needs 3:1 contrast (WCAG 1.4.11).
      borderWidth: 1,
      borderColor: t.colors.textMuted,
    },
    multiline: { minHeight: 96, textAlignVertical: 'top' },
    focused: { borderColor: t.colors.primary, borderWidth: 2 },
    invalid: { borderColor: t.colors.danger, borderWidth: 2 },
  }) as const;
