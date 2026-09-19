import { useCallback, useEffect, useRef, useState } from "react";

const OTP_RESEND_SECONDS = 30;
const OTP_DEADLINE_KEY = "otpResendDeadline";

// The countdown is driven by an absolute deadline in sessionStorage rather than a decrementing
// counter, so it stays correct when the tab is backgrounded (browsers throttle timers to once a
// minute) and it can be resumed after a page reload from the persisted deadline.
export function useOtpResendTimer() {
  const [remaining, setRemaining] = useState(() => {
    const deadline = Number(sessionStorage.getItem(OTP_DEADLINE_KEY) || 0);
    return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  });
  const intervalRef = useRef(null);

  const tick = useCallback(() => {
    const deadline = Number(sessionStorage.getItem(OTP_DEADLINE_KEY) || 0);
    const rem = Math.ceil((deadline - Date.now()) / 1000);
    if (rem > 0) {
      setRemaining(rem);
    } else {
      setRemaining(0);
      sessionStorage.removeItem(OTP_DEADLINE_KEY);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, []);

  const start = useCallback(
    (seconds = OTP_RESEND_SECONDS) => {
      sessionStorage.setItem(OTP_DEADLINE_KEY, String(Date.now() + seconds * 1000));
      if (intervalRef.current) clearInterval(intervalRef.current);
      tick();
      intervalRef.current = setInterval(tick, 500);
    },
    [tick]
  );

  useEffect(() => {
    // Resume any countdown already in progress (e.g. after a reload).
    tick();
    const deadline = Number(sessionStorage.getItem(OTP_DEADLINE_KEY) || 0);
    if (deadline > Date.now()) {
      intervalRef.current = setInterval(tick, 500);
    }

    // A backgrounded tab may have skipped ticks; re-sync as soon as it becomes visible again.
    const onVisible = () => {
      if (!document.hidden && intervalRef.current) tick();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { remaining, isOnCooldown: remaining > 0, start };
}
