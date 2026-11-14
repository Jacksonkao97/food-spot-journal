import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';

/** Material icon names. Browse them at https://icons.expo.fyi (MaterialIcons set). */
export type IconName = ComponentProps<typeof MaterialIcons>['name'];

type IconProps = {
  name: IconName;
  size?: number;
  color: string;
};

/**
 * The one icon set the app uses. Icons are decorative by default: the control
 * that contains them carries the accessible label.
 */
export function Icon({ name, size = 24, color }: IconProps) {
  return (
    <MaterialIcons
      name={name}
      size={size}
      color={color}
      aria-hidden
      importantForAccessibility="no"
    />
  );
}
