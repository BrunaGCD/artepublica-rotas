import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import { branco, magenta, rosa, vinho } from '@utils';

import { IconName } from './texts';

type RouteCardProps = {
  title: string;
  subtitle: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
};

// Cartão clicável de um roteiro guardado (ou do roteiro novo, na montagem). O escolhido fica magenta.
function RouteCard({ title, subtitle, icon, selected, onPress }: RouteCardProps): JSX.Element {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, (selected || pressed) && styles.selected]}>
      {({ pressed }) => {
        const filled = selected || pressed; // magenta cheio: escolhido ou sendo apertado
        return (
          <>
            <MaterialIcons name={icon} size={26} color={filled ? branco : magenta} />
            <View style={styles.texts}>
              <Text numberOfLines={2} style={filled ? [styles.title, styles.filledText] : styles.title}>
                {title}
              </Text>
              <Text style={filled ? [styles.subtitle, styles.filledText] : styles.subtitle}>{subtitle}</Text>
            </View>
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 220, // no celular, um cartão por linha; no computador, três ou quatro
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    backgroundColor: rosa,
  },
  selected: {
    backgroundColor: magenta,
  },
  texts: {
    flexShrink: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    color: vinho,
  },
  filledText: {
    color: branco,
  },
});

export default RouteCard;
