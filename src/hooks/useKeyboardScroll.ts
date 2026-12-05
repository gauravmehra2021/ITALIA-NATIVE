import { useCallback, useEffect, useRef } from 'react';
import {
  Keyboard,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

/** Space kept between the focused field and the top of the keyboard (room for its hint or error line). */
const GAP = 56;

/**
 * Keeps the focused text field above the keyboard in a scrolling screen.
 *
 * The app draws edge to edge, so Android no longer resizes the window for the keyboard: a
 * KeyboardAvoidingView makes the scroll area shorter, but a field that was on screen when it was
 * tapped can end up under the keyboard once it opens. When the keyboard has opened, this measures
 * the focused field inside this scroll view (fields in other screens are ignored) and scrolls just
 * enough to show it.
 *
 * Spread the result on the ScrollView: `<ScrollView {...keyboardScroll} />`.
 */
export function useKeyboardScroll() {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);

  // keyboardTop: the keyboard's top edge on screen (the app is edge to edge, so window = screen).
  const reveal = useCallback((keyboardTop: number) => {
    const scroll = ref.current;
    const input = TextInput.State.currentlyFocusedInput();
    const content = scroll?.getInnerViewRef();
    if (!scroll || !input || !content) return;
    // measureLayout succeeds only when the field is inside this scroll view; fields in other screens are ignored.
    input.measureLayout(
      content,
      () => {
        input.measureInWindow((_x, y, _w, h) => {
          const hidden = y + h + GAP - keyboardTop;
          if (hidden > 0) scroll.scrollTo({ y: offset.current + hidden, animated: true });
        });
      },
      () => undefined,
    );
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Wait a moment after the keyboard opens so the shorter scroll area has been laid out.
    const sub = Keyboard.addListener('keyboardDidShow', e => {
      if (timer) clearTimeout(timer);
      const top = e.endCoordinates.screenY;
      timer = setTimeout(() => reveal(top), 150);
    });
    return () => {
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, [reveal]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);

  return { ref, onScroll, scrollEventThrottle: 32 };
}
