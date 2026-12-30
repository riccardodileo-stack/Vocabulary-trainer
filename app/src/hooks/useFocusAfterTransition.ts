// Focuses a text field once the screen has finished sliding in.
//
// Why not `autoFocus`: the keyboard would open during the push animation, and iOS
// would scroll the page to make room for it before the space under the header is
// known, leaving the top of the page (e.g. the quiz word) hidden behind the header.

import { useNavigation } from 'expo-router';
import { useEffect, type RefObject } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * If the navigator sends no transition event (first screen, web), focus after this delay. Longer on
 * Android, where the event always comes but a slow phone takes its time to open the page.
 */
const FALLBACK_DELAY_MS = Platform.OS === 'android' ? 2500 : 650;

/** On Android the keyboard is asked again if it isn't there after this long, this many times. */
const KEYBOARD_CHECK_MS = 700;
const KEYBOARD_CHECKS = 2;

/** Anything that can take the focus, e.g. a TextField ref. */
type Focusable = { focus: () => void; blur?: () => void; isFocused?: () => boolean };

type TransitionEvent = { data?: { closing?: boolean } };
type TransitionListener = (type: 'transitionEnd', callback: (event: TransitionEvent) => void) => () => void;

export function useFocusAfterTransition(ref: RefObject<Focusable | null>, enabled = true) {
  const navigation = useNavigation();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let focused = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Android ignores the request while the new page is still being attached: the field gets the
    // cursor but the keyboard stays closed, and asking again does nothing until the field lets go
    const checkKeyboard = (left: number) => {
      timer = setTimeout(() => {
        const field = ref.current;
        if (!field?.isFocused?.() || Keyboard.isVisible()) return;
        field.blur?.();
        field.focus();
        if (left > 1) checkKeyboard(left - 1);
      }, KEYBOARD_CHECK_MS);
    };
    const focus = () => {
      if (!focused) {
        focused = true;
        clearTimeout(timer);
        ref.current?.focus();
        if (Platform.OS === 'android') checkKeyboard(KEYBOARD_CHECKS);
      }
    };

    // 'transitionEnd' is a native-stack event, missing from the generic navigation type
    const addListener = (navigation.addListener as unknown as TransitionListener).bind(navigation);
    const unsubscribe = addListener('transitionEnd', (event) => {
      if (!event.data?.closing) {
        focus();
      }
    });
    timer = setTimeout(focus, FALLBACK_DELAY_MS);

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [navigation, ref, enabled]);
}
