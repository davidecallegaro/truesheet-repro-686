/**
 * Minimal reproduction for lodev09/react-native-true-sheet#686
 *
 * Bug: when <TrueSheet scrollable={true}> wraps a child <ScrollView>, the
 * ScrollView's content becomes invisible after any tree-wide React re-render
 * (e.g. theme/appearance change) that happens while the sheet is dismissed.
 *
 * Repro:
 *   1. Open the sheet → all content visible (yellow DEBUG box, body text,
 *      absolute-positioned overlay text at top-right).
 *   2. Dismiss the sheet.
 *   3. Tap "Flip mode" — this changes a context value consumed by 50 dummy
 *      components, mimicking what a real theme provider does on theme switch.
 *   4. Open the sheet again.
 *   5. Expected: same as step 1.
 *   6. Actual: only the absolute-positioned overlay text renders. The
 *      ScrollView's own background still paints (so it IS mounted), but every
 *      in-flow child of the ScrollView — including the hardcoded yellow text
 *      on a hardcoded black background — is missing.
 *   7. Pressing the JS reload button restores correct behavior immediately.
 */
import React, { createContext, useContext, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TrueSheet } from '@lodev09/react-native-true-sheet';

// A trivial context that exists only to cause a tree-wide re-render when
// its value changes. Real apps hit this via theme providers, locale changes,
// design-system context, etc. The shape doesn't matter — what matters is
// that many components in the tree consume it and re-render together.
const ModeContext = createContext<'light' | 'dark'>('light');

/** 50 dummy consumers. They have zero visual effect (height: 0, fontSize: 1)
 *  but each re-renders when ModeContext flips, generating the same volume of
 *  React reconciliation as a real theme-provider tree. */
function DummyConsumers() {
  return (
    <View style={{ height: 0, overflow: 'hidden' }}>
      {Array.from({ length: 50 }).map((_, i) => (
        <DummyConsumer key={i} index={i} />
      ))}
    </View>
  );
}

function DummyConsumer({ index }: { index: number }) {
  const mode = useContext(ModeContext);
  return <Text style={{ fontSize: 1 }}>{mode}-{index}</Text>;
}

export default function App() {
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const sheetRef = useRef<TrueSheet>(null);

  const flipMode = () => setMode((m) => (m === 'light' ? 'dark' : 'light'));

  return (
    <ModeContext.Provider value={mode}>
      <View style={styles.root}>
        <Text style={styles.heading}>TrueSheet repro — issue #686</Text>
        <Text style={styles.body}>Current mode: {mode}</Text>

        <View style={styles.buttonRow}>
          <Button title="Open sheet" onPress={() => sheetRef.current?.present()} />
        </View>
        <View style={styles.buttonRow}>
          <Button title="Dismiss sheet" onPress={() => sheetRef.current?.dismiss()} />
        </View>
        <View style={styles.buttonRow}>
          <Button
            title="Flip mode (re-renders ~50 components)"
            onPress={flipMode}
          />
        </View>

        <Text style={styles.instructions}>
          Repro:{'\n'}
          1. Tap "Open sheet" → magenta sheet with yellow DEBUG text + body.{'\n'}
          2. Swipe down to dismiss.{'\n'}
          3. Tap "Flip mode".{'\n'}
          4. Tap "Open sheet" again.{'\n'}
          → Bug: yellow DEBUG text and body content are gone. Only the
          absolute-positioned overlay text at top-right renders.{'\n\n'}
          JS reload restores it.
        </Text>

        <DummyConsumers />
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
              "Flip mode" → open sheet again. The DEBUG box and this text both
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

          {/* Sibling of ScrollView (NOT a child). Renders correctly even when
              the bug triggers. */}
          <View style={styles.absoluteOverlay} pointerEvents="none">
            <Text style={styles.absoluteOverlayText}>OVERLAY (always renders)</Text>
          </View>
        </View>
      </TrueSheet>
    </ModeContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    padding: 24,
    paddingTop: 64,
    gap: 12,
    backgroundColor: '#fff',
  },
  heading: { fontSize: 20, fontWeight: '600' },
  body: { fontSize: 16 },
  buttonRow: { marginVertical: 4 },
  instructions: { fontSize: 13, marginTop: 16, lineHeight: 18, color: '#444' },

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
