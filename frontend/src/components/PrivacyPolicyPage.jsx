import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyPage({ onBack }) {
  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[12px] wg-surface text-sm font-semibold hover:border-[#7C3AED] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#7C3AED]" />
          <span>Back to Home</span>
        </button>
      </div>

      <article className="wg-surface p-6 sm:p-10 space-y-8 shadow-xl">
        <header className="flex items-start gap-4 border-b border-[var(--wg-border)] pb-6">
          <span className="w-11 h-11 rounded-[12px] bg-[#7C3AED]/15 text-[#7C3AED] border border-[#7C3AED]/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
              worldgame.in
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--wg-text)] mt-1">
              Privacy Policy
            </h1>
            <p className="text-xs text-[var(--wg-muted)] mt-1">
              Effective Date: December 1, 2026 · World Game
            </p>
          </div>
        </header>

        <div className="space-y-6 text-sm text-[var(--wg-muted)] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">
              1. Public Gaming Coverage &amp; No Tracking Profiles
            </h2>
            <p>
              World Game (<strong className="text-[var(--wg-text)]">worldgame.in</strong>) provides open public access to game playbooks, release coverage, esports dispatches, and global gaming guides. Visitors can browse, filter, and read all published articles without creating an account or submitting personal profiles.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">
              2. Reader Engagement &amp; Newsletter Subscriptions
            </h2>
            <p>
              When you like, share, or comment on articles, or voluntarily subscribe to our newsletter or send a message via the footer contact form, we store only the information you submit so we can display community reactions, deliver editorial updates, or reply to your inquiry. We do not sell reader data or run third-party ad-tracking pixels.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">
              3. Aggregate Visit Telemetry &amp; Infrastructure Security
            </h2>
            <p>
              World Game collects aggregate visit telemetry (page path, device family, approximate country/state, session duration, and automated crawler identification) solely to improve editorial coverage, edge caching performance, and site reliability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">
              4. Local Preferences &amp; Administrative Sessions
            </h2>
            <p>
              Display preferences such as light/dark theme and reading state are saved locally in your browser. Administrative routes (<code className="px-1.5 py-0.5 rounded bg-[var(--wg-input-bg)] text-[var(--wg-text)]">admin.worldgame.in</code>) require credential authentication and use short-lived JWT tokens restricted strictly to authorized World Game administrators.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">
              5. External Links, Media &amp; Official Channels
            </h2>
            <p>
              Articles may link to official game publishers, tournament organizers, licensed media sources, and our official social channels (YouTube, Instagram, Facebook, and X). External websites operate under their own privacy policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">
              6. Contact &amp; Policy Updates
            </h2>
            <p>
              For privacy questions or content inquiries concerning <strong className="text-[var(--wg-text)]">worldgame.in</strong>, contact us at{' '}
              <a href="mailto:hello@worldgame.in" className="text-[#7C3AED] font-semibold hover:underline">
                hello@worldgame.in
              </a>{' '}
              or via{' '}
              <a href="https://kalpitevolution.com/" target="_blank" rel="noopener noreferrer" className="text-[#7C3AED] font-semibold hover:underline">
                kalpitevolution.com
              </a>.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
