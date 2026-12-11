import React from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

export default function MediaPage({ articles = [] }) {
  const items = adminMockService.getMediaItems(articles);

  if (items.length === 0) {
    return (
      <div className="wg-surface p-10 text-center">
        <ImageIcon className="w-7 h-7 mx-auto mb-2 text-[var(--wg-muted)]" />
        <p className="text-sm font-semibold text-[var(--wg-text)]">No media images available</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((m) => (
        <div key={m.id} className="wg-surface overflow-hidden">
          <div className="aspect-video bg-[var(--wg-void)]">
            <img src={m.url} alt={m.alt || 'World Game media'} loading="lazy" className="w-full h-full object-cover" />
          </div>
        </div>
      ))}
    </div>
  );
}
