import { JSX, ReactNode } from 'react';

import { StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import { amarelo, magenta } from '@utils';

type PageHeaderProps = {
  title: string;
  right?: ReactNode; // botão do lado direito da faixa, como o "Sair" da montagem
};

// A faixa amarela com o título em magenta, igual à das páginas Sobre e Glossário.
function PageHeader({ title, right }: PageHeaderProps): JSX.Element {
  return (
    <View style={styles.band}>
      <Text style={styles.title}>{title}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    width: '100%',
    minHeight: 48,
    backgroundColor: amarelo,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: magenta,
  },
});

export default PageHeader;
