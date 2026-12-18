import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** Lays out `IconButton`s in an app bar's trailing slot. */
export function HeaderActions({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 8 } });
