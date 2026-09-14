import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { colors, type } from '../theme';

type Variant = keyof typeof type;

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
  center?: boolean;
}

// Todo texto do app passa por aqui — garante que nenhum tamanho/fonte
// seja inventado fora da escala definida em theme/typography.ts.
export function Txt({
  variant = 'body',
  color = colors.onSurface,
  center,
  style,
  ...rest
}: Props) {
  return (
    <Text
      style={[type[variant] as TextStyle, { color }, center && { textAlign: 'center' }, style]}
      {...rest}
    />
  );
}
