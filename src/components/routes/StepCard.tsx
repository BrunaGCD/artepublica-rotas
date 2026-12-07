import { JSX, ReactNode } from 'react';

import { StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import { branco, magenta, rosa } from '@utils';

type StepCardProps = {
  number: number;
  title: string;
  children: ReactNode;
};

// Um passo da tela num cartão, com o número na bolinha magenta, como os marcadores do mapa.
function StepCard({ number, title, children }: StepCardProps): JSX.Element {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.numberCircle}>
          <Text style={styles.number}>{number}</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: rosa,
    borderRadius: 8,
    backgroundColor: branco,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  numberCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: magenta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    color: branco,
    fontWeight: '700',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
});

export default StepCard;
