import React from 'react';
import { ArrowLeft, FileText } from 'lucide-react';

const PAGES = {
  'editorial-policy': {
    title: 'Editorial Policy',
    sections: [
      {
        heading: 'Fact-First Gaming Journalism',
        body: 'World Game (worldgame.in) publishes game playbooks, release updates, esports coverage, and global gaming guides. Every article is written in original wording from verified public facts, official developer notes, and tournament records.',
      },
      {
        heading: 'Desk Bylines & Source Records',
        body: 'Articles are published under the World Game Desk byline. Underlying source records are stored internally for verification and can be requested by readers through our Request a Source page.',
      },
    ],
  },
  corrections: {
    title: 'Corrections Policy',
    sections: [
      {
        heading: 'How We Handle Updates & Corrections',
        body: 'Accuracy matters. When patch notes, tournament results, or release dates change, or if a factual error is reported, our editorial desk updates the article promptly and records the updated timestamp.',
      },
      {
        heading: 'Report an Issue',
        body: 'To request a factual correction on worldgame.in, email hello@worldgame.in with the article URL or code and the verified reference.',
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      {
        heading: 'Use of Content',
        body: 'All original articles, playbooks, and editorial guides on worldgame.in are provided for informational and personal reading use. Automated scraping or republishing without permission is prohibited.',
      },
      {
        heading: 'Third-Party Links',
        body: 'World Game links to official publishers, storefronts, and community channels. We are not responsible for the content or practices of external websites.',
      },
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    sections: [
      {
        heading: 'General Information',
        body: 'Guides, hardware recommendations, pricing notes, and esports coverage on worldgame.in are provided for general informational purposes only. Game mechanics, patches, and regional pricing may change without notice.',
      },
    ],
  },
  grievance: {
    title: 'Grievance Officer',
    sections: [
      {
        heading: 'Grievance Redressal (India IT Rules)',
        body: 'For content grievances, takedown requests, or compliance inquiries regarding worldgame.in, please write to grievance@kalpitevolution.com (or hello@worldgame.in). We acknowledge complaints within 24 hours and aim to resolve them within 15 days.',
      },
    ],
  },
  credits: {
    title: 'Image Credits',
    sections: [
      {
        heading: 'Licensed Photography & Media',
        body: 'Images from Pixabay and Pexels under their licences. All media assets are stored locally and served with proper attribution records.',
      },
    ],
  },
};

export default function TrustPage({ pageKey = 'editorial-policy', onBack }) {
  const page = PAGES[pageKey] || PAGES['editorial-policy'];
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

      <article className="wg-surface p-6 sm:p-10 space-y-6 shadow-xl">
        <header className="flex items-start gap-4 border-b border-[var(--wg-border)] pb-5">
          <span className="w-11 h-11 rounded-[12px] bg-[#7C3AED]/15 text-[#7C3AED] border border-[#7C3AED]/30 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7C3AED]">worldgame.in</p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--wg-text)] mt-1">{page.title}</h1>
          </div>
        </header>

        <div className="space-y-5 text-sm text-[var(--wg-muted)] leading-relaxed">
          {page.sections.map((sec) => (
            <section key={sec.heading} className="space-y-1.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--wg-text)]">{sec.heading}</h2>
              <p>{sec.body}</p>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
