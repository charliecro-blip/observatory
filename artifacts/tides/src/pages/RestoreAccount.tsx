import { useEffect, useRef, useState } from "react";
import { Moon } from "@/components/DaySky";
import { forgetSavedAccount, recoverAccount, savedAccounts, switchToSavedAccount } from "@/lib/accountSync";
import { loadSessionToken } from "@/lib/session";
import { WAVES_KEY, readWaveSource } from "@/lib/dayWaves";
import { storedTesterId } from "@/lib/tester-profile";
import "./CompassHome.css";

function deviceSummary() {
  try {
    const id = storedTesterId();
    return {
      id, signedIn: !!loadSessionToken(), name: id && localStorage.getItem("obs_display_name"),
      waves: readWaveSource(localStorage.getItem(WAVES_KEY)).state === "ready",
    };
  } catch { return { id: null, name: null, signedIn: false, waves: false }; }
}

export default function RestoreAccount() {
  const [device] = useState(deviceSummary);
  const [key, setKey] = useState("");
  const [showWaves, setShowWaves] = useState(false);
  const [rememberCurrent, setRememberCurrent] = useState(false);
  const [accounts, setAccounts] = useState(savedAccounts);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    function cancel() {
      request.current?.abort();
      request.current = null;
      setPending(false);
      setKey("");
    }
    window.addEventListener("pagehide", cancel);
    return () => {
      window.removeEventListener("pagehide", cancel);
      request.current?.abort();
    };
  }, []);

  function forget(id: string) {
    if (!window.confirm("Forget this sign-in on this browser? You’ll need the account key to get back in.")) return;
    try {
      forgetSavedAccount(id);
      setAccounts(savedAccounts());
    } catch { setError("Compass couldn’t remove the saved sign-in from this browser."); }
  }

  async function submit(id?: string) {
    if (request.current || (!key.trim() && !id)) return;
    if (device.id !== storedTesterId()) {
      setError("Your account changed in another tab. Reload this page to see which account is open.");
      return;
    }
    setError("");
    setPending(true);
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    const options = { rememberCurrent, signal: controller.signal };
    const result = id ? await switchToSavedAccount(id, options) : await recoverAccount(key, { ...options, showWaves });
    window.clearTimeout(timeout);
    if (request.current !== controller) return;
    if (result.ok) {
      window.location.replace("/");
      return;
    }
    request.current = null;
    setPending(false);
    setError(result.message);
  }

  return (
    <main className="cd-first-run cd-restore">
      <section aria-labelledby="restore-heading">
        <header><Moon lit={null} waxing /><span>Compass</span></header>
        <div className="cd-restore-body">
          <h1 id="restore-heading">{accounts.length ? "Switch accounts" : "Restore your account"}</h1>
          {device.name && (
            <aside>
              {device.signedIn && (
                <label>
                  <input type="checkbox" checked={rememberCurrent} disabled={pending}
                    onChange={e => setRememberCurrent(e.target.checked)} />
                  <span>Keep <strong>{device.name}</strong> signed in on this browser</span>
                </label>
              )}
              {rememberCurrent ? "Anyone who uses this browser can switch back to that account."
                : <>To switch back later, save the <a href="/?settings">current account’s key</a> before you continue.</>}
            </aside>
          )}
          {accounts.map(account => (
            <div key={account.testerId} className="cd-saved-login">
              <button type="button" disabled={pending} onClick={() => submit(account.testerId)}>
                Switch back to {account.displayName}
              </button>
              <button type="button" disabled={pending} aria-label={"Forget sign-in for " + account.displayName}
                onClick={() => forget(account.testerId)}>Forget</button>
            </div>
          ))}
          <p id="restore-help">On a device where you can see your lists, open <strong>Settings → Account</strong> and copy your key.</p>
          <form onSubmit={e => { e.preventDefault(); void submit(); }} aria-busy={pending}>
            <label htmlFor="restore-key">Account key for your saved lists</label>
            <input id="restore-key" type="password" required autoComplete="current-password"
              spellCheck={false} autoCapitalize="characters" placeholder="TIDE-XXXX-XXXX"
              aria-describedby={error ? "restore-help restore-error" : "restore-help"} disabled={pending}
              value={key} onChange={e => { setKey(e.target.value); setError(""); }} />
            {error && <p id="restore-error" role="alert">{error}</p>}
            {device.waves && (
              <label className="cd-restore-waves">
                <input type="checkbox" checked={showWaves} disabled={pending}
                  onChange={e => setShowWaves(e.target.checked)} />
                <span>Show this browser’s Astrowaves activities on my day</span>
              </label>
            )}
            <button type="submit" className="cd-signup-submit" disabled={pending || !key.trim()}>
              {pending ? "Checking your key…" : "Restore and open Today"}
            </button>
          </form>
          <a className="cd-try-waves" href="/">{device.name ? "Back to my current account" : "Back to Compass"}</a>
        </div>
      </section>
    </main>
  );
}
