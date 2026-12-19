import { render, screen, userEvent } from '@testing-library/react-native';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

describe('PressableScale', () => {
  it('still reports every press event to its caller', async () => {
    const user = userEvent.setup();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const onPress = jest.fn();
    await render(
      <PressableScale
        role="button"
        aria-label="Add a meal"
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={onPress}
      >
        <Text>+</Text>
      </PressableScale>,
    );

    await user.press(screen.getByRole('button', { name: 'Add a meal' }));

    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('passes the pressed state to a style function', async () => {
    const style = jest.fn(() => ({}));
    await render(
      <PressableScale role="button" aria-label="Save" style={style}>
        <Text>Save</Text>
      </PressableScale>,
    );

    expect(style).toHaveBeenCalledWith({ pressed: false });
  });
});
