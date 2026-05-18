/**
 * Minimal reproduction for lodev09/react-native-true-sheet#686
 *
 * Bug: when <TrueSheet scrollable={true}> wraps a child <ScrollView>, the
 * ScrollView's content becomes invisible after a real-app theme-style
 * re-render (many components change visual color/background at once)
 * that happens while the sheet is dismissed.
 *
 * Repro:
 *   1. Open the sheet → all content visible (yellow DEBUG box, body text,
 *      absolute-positioned overlay text at top-right).
 *   2. Swipe to dismiss.
 *   3. Tap "Flip theme" — flips the screen between light and dark, plus
 *      400+ visible cells that all change color simultaneously.
 *   4. Open the sheet again.
 *   5. Expected: same as step 1.
 *   6. Actual: only the absolute-positioned overlay text renders; every
 *      in-flow child of the ScrollView is missing.
 *   7. JS reload restores correct behavior.
 */
import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TrueSheet } from '@lodev09/react-native-true-sheet';

type Mode = 'light' | 'dark';

type Theme = {
  mode: Mode;
  bg: string;
  surface: string;
  text: string;
  border: string;
};

const lightTheme: Theme = { mode: 'light', bg: '#fff', surface: '#f4f4f5', text: '#111', border: '#e4e4e7' };
const darkTheme: Theme = { mode: 'dark', bg: '#0a0a0a', surface: '#1a1a1a', text: '#fafafa', border: '#27272a' };

const ThemeContext = createContext<Theme>(lightTheme);

/**
 * A grid of 400 cells, each consuming the theme context. Every cell repaints
 * its bg + text + border when the theme flips. This generates the volume of
 * native UIView style mutations that a real theme provider produces — the
 * bug appears to require that volume of simultaneous repaint, not just N
 * context re-renders with no visual change.
 */
function ThemedGrid() {
  return (
    <View style={styles.grid}>
      {Array.from({ length: 400 }).map((_, i) => (
        <ThemedCell key={i} index={i} />
      ))}
    </View>
  );
}

function ThemedCell({ index }: { index: number }) {
  const theme = useContext(ThemeContext);
  // Force a fresh inline style object each render so the native view actually
  // re-applies the props (not just a no-op diff).
  const style = useMemo(
    () => ({
      width: 14,
      height: 14,
      margin: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    }),
    [theme.surface, theme.border]
  );
  return <View style={style} />;
}

export default function App() {
  const [mode, setMode] = useState<Mode>('light');
  const sheetRef = useRef<TrueSheet>(null);

  const theme = mode === 'light' ? lightTheme : darkTheme;
  const flipMode = () => setMode((m) => (m === 'light' ? 'dark' : 'light'));

  return (
    <ThemeContext.Provider value={theme}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <Text style={[styles.heading, { color: theme.text }]}>
          TrueSheet repro — issue #686
        </Text>
        <Text style={[styles.body, { color: theme.text }]}>Current mode: {mode}</Text>

        <View style={styles.buttonRow}>
          <Button title="Open sheet" onPress={() => sheetRef.current?.present()} />
        </View>
        <View style={styles.buttonRow}>
          <Button title="Dismiss sheet" onPress={() => sheetRef.current?.dismiss()} />
        </View>
        <View style={styles.buttonRow}>
          <Button
            title={`Flip theme (currently ${mode}) — repaints 400 cells`}
            onPress={flipMode}
          />
        </View>

        <Text style={[styles.instructions, { color: theme.text }]}>
          Repro:{'\n'}
          1. Tap "Open sheet" → magenta sheet with yellow DEBUG text + body.{'\n'}
          2. Swipe down to dismiss.{'\n'}
          3. Tap "Flip theme" → screen + all 400 cells repaint.{'\n'}
          4. Tap "Open sheet" again.{'\n'}
          → Bug: yellow DEBUG and body content are gone. Only the
          absolute-positioned "OVERLAY" text at top-right renders.{'\n\n'}
          JS reload restores it.
        </Text>

        <ThemedGrid />
      </View>

      <TrueSheet
        ref={sheetRef}
        detents={[0.65, 1]}
        cornerRadius={24}
        grabber
        scrollable={true}
      >
        <View style={styles.sheetOuter}>
          <ScrollView style={styles.sheetScroll} contentContainerStyle={{ padding: 16 }}>
            <Text style={styles.debugText}>
              DEBUG: if you can see me, content is rendering correctly.
            </Text>
            <Text style={styles.sheetBody}>
              Body content. Try: open sheet → see DEBUG → swipe to dismiss → tap
              "Flip theme" → open sheet again. The DEBUG box and this text both
              disappear, even though the ScrollView's blue overlay is still
              painted (proving the ScrollView itself is mounted).
            </Text>
            <Text style={styles.sheetBody}>
              The absolute-positioned overlay at the top-right is a sibling of
              the ScrollView (not a child of it) — it keeps rendering after the
              bug triggers. That's the smoking gun: the ScrollView's own
              children are skipped, but siblings under the same parent View
              are fine.
            </Text>
          </ScrollView>

          <View style={styles.absoluteOverlay} pointerEvents="none">
            <Text style={styles.absoluteOverlayText}>OVERLAY (always renders)</Text>
          </View>
        </View>
      </TrueSheet>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, paddingTop: 64, gap: 8 },
  heading: { fontSize: 20, fontWeight: '600' },
  body: { fontSize: 16 },
  buttonRow: { marginVertical: 2 },
  instructions: { fontSize: 12, marginTop: 8, lineHeight: 16 },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
  },

  // Sheet content — DEBUG colors are intentional, kept to mirror the
  // diagnostic flow used to isolate this bug.
  sheetOuter: { flex: 1, backgroundColor: 'red' },
  sheetScroll: { flex: 1, backgroundColor: 'rgba(0,0,255,0.4)' },
  debugText: {
    color: 'yellow',
    fontSize: 28,
    backgroundColor: 'black',
    padding: 8,
    marginBottom: 16,
  },
  sheetBody: { color: 'white', fontSize: 16, marginBottom: 12, lineHeight: 22 },
  absoluteOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 6,
    backgroundColor: 'white',
  },
  absoluteOverlayText: { fontSize: 12, color: 'black' },
});
