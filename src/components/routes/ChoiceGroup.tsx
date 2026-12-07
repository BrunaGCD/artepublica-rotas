import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { branco, magenta, rosa, useTheme } from '@utils';

import { ChoiceOption } from './texts';

type ChoiceGroupProps<Value extends string> = {
  options: ChoiceOption<Value>[];
  selected: Value;
  onChange: (value: Value) => void;
};

// Botões lado a lado para escolher uma opção só (modo, tipo de roteiro): a escolhida fica magenta.
function ChoiceGroup<Value extends string>({ options, selected, onChange }: ChoiceGroupProps<Value>): JSX.Element {
  const { theme } = useTheme();

  return (
    <View style={styles.group}>
      {options.map((option) => {
        const isSelected = option.value === selected;
        const color = isSelected ? branco : magenta;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.option, isSelected && styles.selected]}
          >
            <MaterialIcons name={option.icon} size={22} color={color} />
            <Text style={[styles.label, { color, fontFamily: theme.button.font.fontFamily }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    gap: 8,
    maxWidth: 480, // no computador os botões não esticam a tela toda
  },
  option: {
    flex: 1, // no celular os botões dividem a largura
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
    backgroundColor: rosa,
  },
  selected: {
    backgroundColor: magenta,
  },
  label: {
    fontWeight: '600',
    fontSize: 13,
  },
});

export default ChoiceGroup;
