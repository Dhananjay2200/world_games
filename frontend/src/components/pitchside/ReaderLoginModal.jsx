import React, { useEffect, useRef, useState } from 'react';
import { X, LoaderCircle } from 'lucide-react';
import { getGoogleAuthConfig, loginReaderWithGoogle } from '../../services/api';

const ENV_GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function ReaderLoginModal({ open, onClose, onSuccess }) {
  const [googleClientId, setGoogleClientId] = useState(ENV_GOOGLE_CLIENT_ID);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const googleButton = useRef(null);

  useEffect(() => {
    if (!open || googleClientId) return undefined;
    let active = true;
    getGoogleAuthConfig()
      .then((cfg) => {
        if (active && cfg?.client_id) setGoogleClientId(cfg.client_id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, googleClientId]);

  useEffect(() => {
    if (!open || !googleClientId || !googleButton.current) return undefined;
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButton.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setBusy(true);
          setError('');
          try {
            const result = await loginReaderWithGoogle(credential);
            onSuccess?.(result.user);
          } catch (err) {
            setError(err.message || 'Google sign-in failed.');
          } finally {
            setBusy(false);
          }
        },
      });
      googleButton.current.replaceChildren();
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 320,
      });
    };

    if (window.google?.accounts?.id) {
      render();
    } else {
      let script = document.querySelector('script[data-google-identity]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.dataset.googleIdentity = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', render);
    }
    return () => {
      cancelled = true;
    };
  }, [open, googleClientId, onSuccess]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="wg-reader-login-title"
        className="w-full max-w-md pitch-glass rounded-3xl border border-[var(--glass-border)] bg-[#090d1f]/95 p-6 sm:p-8 shadow-2xl"
      >
        <div className="flex justify-between items-start mb-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6A2B]">
              World Games
            </span>
            <h2 id="wg-reader-login-title" className="font-display text-3xl font-bold uppercase mt-1 text-white">
              Sign in with Google
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Use your Google Mail ID to sign in to World Games.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="w-9 h-9 rounded-full border border-[var(--glass-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={googleButton} className="flex justify-center min-h-11" />

        {!googleClientId && (
          <div className="space-y-2 text-center">
            <button
              type="button"
              disabled
              className="w-full h-11 rounded-full border border-[var(--glass-border)] flex items-center justify-center gap-2 text-sm text-white opacity-60 cursor-not-allowed"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>
            <p className="text-[11px] text-[var(--text-muted)]">
              Set <code>GOOGLE_CLIENT_ID</code> in <code>.env</code> to enable Google sign-in.
            </p>
          </div>
        )}

        {busy && (
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
            <LoaderCircle className="w-4 h-4 animate-spin text-[#FF6A2B]" />
            <span>Signing you in...</span>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-center text-sm text-red-400">
            {error}
          </p>
        )}

        <p className="mt-6 text-center text-[11px] text-[var(--text-muted)]">
          Verified via Google Identity Services. Your email is used only for your reader session.
        </p>
      </section>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="w-4 h-4">
      <path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#4CAF50" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18l6.8-5.3Z" />
      <path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
    </svg>
  );
}
