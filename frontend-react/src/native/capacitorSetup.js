import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";

// Only touches native chrome (status bar color, splash screen) when actually running inside the
// Capacitor Android/iOS shell - these plugins no-op safely on web, but skipping the calls there
// avoids importing behavior that has nothing to do with the browser tab.
export async function initNativeShell() {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#090d16" });
  } catch {
    // Some Android versions/edge-to-edge configs reject setBackgroundColor - status bar still
    // renders fine with just the style set, so this is safe to ignore.
  }

  // Give the first paint a beat to settle before dropping the native splash, so the handoff
  // from splash to the real UI doesn't show a blank frame.
  setTimeout(() => {
    SplashScreen.hide();
  }, 300);
}
