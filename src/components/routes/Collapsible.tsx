import { JSX, ReactNode, useState } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import { magenta } from '@utils';

type CollapsibleProps = {
  label: string; // o que aparece no botão, como "Ver ordem e trechos"
  children: ReactNode;
};

// Uma parte recolhida que abre e fecha com um clique, para a lista longa não ocupar a tela.
function Collapsible({ label, children }: CollapsibleProps): JSX.Element {
  const [open, setOpen] = useState(false); // começa fechada

  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} style={styles.header}>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={22} color={magenta} />
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      {open && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  label: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  content: {
    paddingLeft: 26, // alinhado com o texto do botão, depois da seta
    paddingTop: 4,
    gap: 4,
  },
});

export default Collapsible;
