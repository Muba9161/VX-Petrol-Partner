import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { AppText } from "./AppText";
import { SplashMark } from "./SplashMark";

const TAGLINE = "For fuel station teams across India";
/** The splash plays for at least this long, then fades out once the app is ready. */
export const SPLASH_MIN_MS = 2500;
const EXIT_MS = 550;
const WORD_HEIGHT = 34;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

interface SplashProps {
  /** True once the app knows where to send the person (saved session checked). */
  ready: boolean;
  onDone: () => void;
}

function RisingWord({ text, delay }: { text: string; delay: number }) {
  const { colors } = useTheme();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 900,
      delay,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, delay]);

  return (
    <View style={styles.wordMask}>
      <Animated.Text
        style={[
          styles.word,
          {
            color: colors.strong,
            opacity: progress,
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [WORD_HEIGHT, 0] }) },
            ],
          },
        ]}
      >
        {text}
      </Animated.Text>
    </View>
  );
}

function LoadingBar() {
  const { colors } = useTheme();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 1800,
      delay: 200,
      easing: Easing.bezier(0.65, 0, 0.35, 1),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  return (
    <View style={[styles.bar, { backgroundColor: colors.chipBorder }]}>
      <Animated.View
        style={[
          styles.barFill,
          {
            backgroundColor: colors.accent,
            width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          },
        ]}
      />
    </View>
  );
}

/**
 * Opening animation: the brand mark fills with amber, the name slides up, the tagline fades in and
 * a thin bar fills. It fades out after 2.5 seconds once the app is ready, and never plays when the
 * phone asks for reduced motion.
 */
export function Splash({ ready, onDone }: SplashProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<"checking" | "playing">("checking");
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [exit] = useState(() => new Animated.Value(0));
  const exitStarted = useRef(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!active) return;
      if (reduced) onDone();
      else setMode("playing");
    });
    return () => {
      active = false;
    };
  }, [onDone]);

  useEffect(() => {
    if (mode !== "playing") return undefined;
    const timer = setTimeout(() => setMinimumElapsed(true), SPLASH_MIN_MS);
    return () => clearTimeout(timer);
  }, [mode]);

  useEffect(() => {
    if (!minimumElapsed || !ready || exitStarted.current) return;
    exitStarted.current = true;
    Animated.timing(exit, {
      toValue: 1,
      duration: EXIT_MS,
      easing: Easing.bezier(0.7, 0, 0.3, 1),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onDone();
    });
  }, [minimumElapsed, ready, exit, onDone]);

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading Petrol Partner"
      accessibilityLiveRegion="polite"
      style={[
        styles.root,
        {
          backgroundColor: colors.bg,
          opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }],
        },
      ]}
    >
      {mode === "playing" ? (
        <>
          <View
            pointerEvents="none"
            style={[styles.orb, styles.orbPrimary, { backgroundColor: colors.orb1, filter: [{ blur: 80 }] }]}
          />
          <View
            pointerEvents="none"
            style={[styles.orb, styles.orbSecondary, { backgroundColor: colors.orb2, filter: [{ blur: 80 }] }]}
          />
          <View style={styles.center}>
            <SplashMark />
            <View style={styles.words}>
              <RisingWord text="Petrol" delay={350} />
              <RisingWord text="Partner" delay={480} />
            </View>
            <TaglineFade />
          </View>
          <LoadingBar />
        </>
      ) : null}
    </Animated.View>
  );
}

function TaglineFade() {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 800,
      delay: 750,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
      }}
    >
      <AppText variant="lead" style={styles.tagline}>
        {TAGLINE}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 70, alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", gap: 18 },
  words: { flexDirection: "row", gap: 8 },
  wordMask: { height: WORD_HEIGHT, overflow: "hidden", justifyContent: "flex-end" },
  word: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 31,
    letterSpacing: -0.6,
  },
  tagline: { fontSize: 13.5 },
  bar: { position: "absolute", bottom: 92, width: 120, height: 3, borderRadius: 3, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 3 },
  orb: { position: "absolute", borderRadius: 999 },
  orbPrimary: { width: 340, height: 340, opacity: 0.26 },
  orbSecondary: { width: 260, height: 260, opacity: 0.2, marginLeft: -40 },
});
