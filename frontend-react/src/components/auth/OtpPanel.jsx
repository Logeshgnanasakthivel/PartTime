import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useOtpResendTimer } from "../../hooks/useOtpResendTimer";

export default function OtpPanel() {
  const { apiFetch, updateCurrentUser } = useAuth();
  const showToast = useToast();
  const { remaining, isOnCooldown, start } = useOtpResendTimer();

  const [phone, setPhone] = useState(() => sessionStorage.getItem("otpPendingPhone") || "");
  const [step, setStep] = useState(() => (sessionStorage.getItem("otpPendingPhone") ? "verify" : "send"));
  const [code, setCode] = useState("");
  const [sendLoading, setSendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  const requestOtp = async () => {
    const p = phone.trim();
    if (!/^\d{10}$/.test(p)) {
      showToast("Invalid Input", "Please enter a valid 10-digit mobile number.");
      return;
    }
    try {
      await apiFetch("/api/auth/otp/send", { method: "POST", body: JSON.stringify({ phone: p }) });
      showToast("OTP Sent", "A 6-digit verification code has been sent to your phone.");
      // Remember the pending phone so a reload can restore this step.
      sessionStorage.setItem("otpPendingPhone", p);
      setStep("verify");
      start();
    } catch (err) {
      showToast("OTP Send Failed", err.message);
    }
  };

  const handleSend = async () => {
    setSendLoading(true);
    try {
      await requestOtp();
    } finally {
      setSendLoading(false);
    }
  };

  const handleResend = async () => {
    if (isOnCooldown) return;
    setResendLoading(true);
    try {
      await requestOtp();
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerify = async () => {
    const c = code.trim();
    if (!c) {
      showToast("Verification Failed", "Please enter the OTP sent to your phone.");
      return;
    }
    setVerifyLoading(true);
    try {
      const response = await apiFetch("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone, code: c }),
      });
      updateCurrentUser(response.user);
      sessionStorage.removeItem("otpPendingPhone");
      sessionStorage.removeItem("otpResendDeadline");
      showToast("Phone Verified", "Mobile number verified successfully!");
    } catch (err) {
      showToast("Verification Error", err.message);
    } finally {
      setVerifyLoading(false);
    }
  };

  const changePhone = () => {
    sessionStorage.removeItem("otpPendingPhone");
    sessionStorage.removeItem("otpResendDeadline");
    setStep("send");
    setCode("");
  };

  return (
    <div id="otp-panel" className="auth-panel active">
      <h2>Verify Mobile Number</h2>
      <p className="auth-subtitle">We need to verify your number before you can view or post jobs.</p>

      {step === "send" ? (
        <div className="form-group input-with-action" id="phone-input-group">
          <label htmlFor="phone-number">Mobile Number</label>
          <div className="input-wrapper">
            <span className="country-code">+91</span>
            <input
              type="tel"
              id="phone-number"
              placeholder="Enter 10-digit number"
              maxLength={10}
              inputMode="numeric"
              autoComplete="tel-national"
              pattern="[0-9]*"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSend();
              }}
            />
          </div>
          <button
            id="send-otp-btn"
            className={`btn btn-secondary mt-10${sendLoading ? " is-loading" : ""}`}
            disabled={sendLoading}
            onClick={handleSend}
          >
            {sendLoading ? (
              <>
                <span className="btn-spinner" aria-hidden="true"></span>Sending OTP…
              </>
            ) : (
              "Send OTP"
            )}
          </button>
        </div>
      ) : (
        <div className="form-group" id="otp-verify-group">
          <label htmlFor="otp-code">Enter 6-Digit OTP</label>
          <input
            type="text"
            id="otp-code"
            placeholder="------"
            maxLength={6}
            className="otp-input-field"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleVerify();
            }}
          />
          <p className="resend-text">
            Didn't receive?{" "}
            <span
              id="resend-link"
              role="button"
              tabIndex={0}
              className={isOnCooldown ? "is-waiting" : ""}
              aria-disabled={isOnCooldown || undefined}
              onClick={handleResend}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleResend();
                }
              }}
            >
              {resendLoading ? "Sending…" : isOnCooldown ? `Resend in ${remaining}s` : "Resend OTP"}
            </span>
          </p>
          <button
            id="verify-otp-btn"
            className={`btn btn-primary${verifyLoading ? " is-loading" : ""}`}
            disabled={verifyLoading}
            onClick={handleVerify}
          >
            {verifyLoading ? (
              <>
                <span className="btn-spinner" aria-hidden="true"></span>Verifying…
              </>
            ) : (
              "Verify & Proceed"
            )}
          </button>
          <button id="change-phone-btn" className="btn btn-text" onClick={changePhone}>
            Change mobile number
          </button>
        </div>
      )}
    </div>
  );
}
