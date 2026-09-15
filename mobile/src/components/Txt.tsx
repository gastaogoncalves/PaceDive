import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { type, useCores } from '../theme';
import type { Paleta } from '../theme/paletas';

type Variant = keyof typeof type;

interface Props extends TextProps {
  variant?: Variant;
  /** Sem cor explícita, usa o texto de ênfase alta da paleta ativa. */
  color?: string;
  center?: boolean;
}

// Todo texto do app passa por aqui — garante que nenhum tamanho/fonte
// seja inventado fora da escala definida em theme/typography.ts.
export function Txt({
  variant = 'body',
  color,
  center,
  style,
  ...rest
}: Props) {
  const colors = useCores();
  return (
    <Text
      style={[type[variant] as TextStyle, { color: color ?? colors.onSurface }, center && { textAlign: 'center' }, style]}
      {...rest}
    />
  );
}
