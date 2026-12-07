import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import { amarelo, branco, laranja, RouteArtwork, RouteWarning, vinho } from '@utils';

import { warningText } from './texts';

type WarningListProps = {
  warnings: RouteWarning[];
  artworksById: Map<number, RouteArtwork>; // para trocar o ID da obra pelo nome no aviso
};

// Os avisos do backend, um por linha com o ícone de atenção, e com o nome da obra no lugar do ID.
function WarningList({ warnings, artworksById }: WarningListProps): JSX.Element | null {
  if (warnings.length === 0) return null;

  return (
    <View style={styles.box}>
      {warnings.map((warning) => (
        <View key={warning.code} style={styles.warning}>
          <MaterialIcons name='warning-amber' size={18} color={laranja} />
          <Text style={styles.text}>{warningText(warning, artworksById)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderLeftWidth: 4,
    borderLeftColor: amarelo,
    backgroundColor: branco,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  text: {
    flexShrink: 1,
    color: vinho,
    fontSize: 13,
  },
});

export default WarningList;
