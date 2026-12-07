import React from 'react';

export default function ChalkLines({ sport = 'Football', className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 1200 420"
        fill="none"
        className="w-full h-full opacity-90"
        style={{ transform: 'perspective(900px) rotateX(48deg) scale(1.12)', transformOrigin: 'center 65%' }}
      >
        <g stroke="var(--chalk-stroke)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer touchline / court boundary */}
          <rect x="60" y="30" width="1080" height="360" rx="4" />

          {sport === 'Football' && (
            <>
              <line x1="600" y1="30" x2="600" y2="390" />
              <circle cx="600" cy="210" r="68" />
              <circle cx="600" cy="210" r="3" fill="var(--chalk-stroke)" />
              <rect x="60" y="105" width="150" height="210" />
              <rect x="60" y="155" width="54" height="110" />
              <rect x="990" y="105" width="150" height="210" />
              <rect x="1086" y="155" width="54" height="110" />
            </>
          )}

          {sport === 'Cricket' && (
            <>
              <ellipse cx="600" cy="210" rx="470" ry="170" />
              <ellipse cx="600" cy="210" rx="260" ry="108" strokeDasharray="8 8" />
              <rect x="520" y="168" width="160" height="84" />
              <line x1="542" y1="168" x2="542" y2="252" />
              <line x1="658" y1="168" x2="658" y2="252" />
            </>
          )}

          {sport === 'Basketball' && (
            <>
              <line x1="600" y1="30" x2="600" y2="390" />
              <circle cx="600" cy="210" r="56" />
              <rect x="60" y="135" width="175" height="150" />
              <path d="M 60 66 H 190 A 150 150 0 0 1 190 354 H 60" />
              <rect x="965" y="135" width="175" height="150" />
              <path d="M 1140 66 H 1010 A 150 150 0 0 0 1010 354 H 1140" />
            </>
          )}

          {sport === 'Tennis' && (
            <>
              <line x1="600" y1="30" x2="600" y2="390" strokeDasharray="6 4" />
              <line x1="60" y1="78" x2="1140" y2="78" />
              <line x1="60" y1="342" x2="1140" y2="342" />
              <line x1="300" y1="78" x2="300" y2="342" />
              <line x1="900" y1="78" x2="900" y2="342" />
              <line x1="300" y1="210" x2="900" y2="210" />
            </>
          )}

          {sport === 'Athletics' && (
            <>
              <rect x="110" y="65" width="980" height="290" rx="145" />
              <rect x="150" y="95" width="900" height="230" rx="115" />
              <rect x="190" y="125" width="820" height="170" rx="85" />
              <line x1="420" y1="30" x2="420" y2="125" strokeDasharray="5 5" />
              <line x1="780" y1="295" x2="780" y2="390" strokeDasharray="5 5" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}
