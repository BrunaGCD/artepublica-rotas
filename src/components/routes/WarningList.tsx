import { JSX } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { RouteArtwork, RouteWarning } from '@utils';

import { warningText } from './texts';

type WarningListProps = {
  warnings: RouteWarning[];
  artworksById: Map<number, RouteArtwork>; // para trocar o ID da obra pelo nome no aviso
};

// Os avisos do backend em texto, que o leitor de tela anuncia quando aparecem.
function WarningList({ warnings, artworksById }: WarningListProps): JSX.Element | null {
  if (warnings.length === 0) return null;

  return (
    <View aria-live='polite' style={styles.list}>
      <Text role='heading' aria-level={3} style={styles.title}>
        Avisos
      </Text>
      {warnings.map((warning) => (
        <Text key={warning.code} style={styles.warning}>
          {warningText(warning, artworksById)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderLeftWidth: 4,
    borderLeftColor: '#FFC003',
    backgroundColor: '#FFF8E1',
    padding: 12,
    gap: 6,
  },
  title: {
    fontWeight: '700',
  },
  warning: {
    color: '#333333',
  },
});

export default WarningList;
