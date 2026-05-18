# truesheet-repro-686

Minimal reproduction for [lodev09/react-native-true-sheet#686](https://github.com/lodev09/react-native-true-sheet/issues/686).

## The bug

When `<TrueSheet scrollable={true}>` wraps a child `<ScrollView>`, the ScrollView's content becomes **invisible** after any tree-wide React re-render (e.g. theme change) that happens while the sheet is dismissed. On the next `present()` the sheet shows, but every in-flow child of the ScrollView is missing. Only sibling absolute-positioned views render. A full JS bundle reload restores it.

## Run

```sh
yarn install
npx expo prebuild --platform ios --clean
npx expo run:ios
```

## Steps to reproduce

1. Tap **Open sheet** → magenta sheet appears with a yellow "DEBUG" box and body text. ✅ working.
2. Swipe the sheet down to dismiss.
3. Tap **Flip mode (re-renders ~50 components)** — this changes a context value consumed by 50 dummy components, simulating what a real theme provider does.
4. Tap **Open sheet** again.
5. **Expected:** identical to step 1.
6. **Actual:** the magenta sheet shows (so both the outer View and the inner ScrollView paint their background colors → both ARE mounted), the top-right "OVERLAY" text shows (it's a sibling of the ScrollView, not a child), but the yellow DEBUG text and body content inside the ScrollView are gone.

JS reload (cmd+R / shake → Reload) restores correct behavior immediately.

## Environment

- `@lodev09/react-native-true-sheet`: 3.9.9
- `expo`: 54
- `react-native`: 0.81
- `react`: 19.1
- iOS New Architecture (Fabric) — `newArchEnabled: true`

The original report in the issue was on `expo@~55` / `react-native@0.83.6`. This minimal repro pins the same TrueSheet version (3.9.9) but is on a slightly older Expo/RN due to using the current default `create-expo-app` template. If the bug fails to reproduce here, please ping back and I'll upgrade.

## Workaround

Remove the inner `<ScrollView>`. Render content directly into a `<View>`:

```tsx
<TrueSheet scrollable={true}>
  <View style={{ flex: 1, padding: 16 }}>
    {/* content */}
  </View>
</TrueSheet>
```

Trade-off: lose in-sheet scrolling for content that overflows the detent height.
