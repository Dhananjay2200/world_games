import React from 'react';

const referral = '?utm_source=worldgame&utm_medium=referral';

export default function ImageCredit({ article }) {
  const credit = article.image_attribution || '';
  const match = credit.match(/^Photo by (.+) \(@([\w-]+)\) on Unsplash$/);
  if (!match) return credit ? <span>{credit}</span> : null;
  return (
    <span>
      Photo by <a className="underline" target="_blank" rel="noopener noreferrer"
        href={'https://unsplash.com/@' + match[2] + referral}>{match[1]}</a>
      {' on '}<a className="underline" target="_blank" rel="noopener noreferrer"
        href={'https://unsplash.com/' + referral}>Unsplash</a>
    </span>
  );
}
