"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export function ProductGallery({ photos, alt }: { photos: { url: string }[]; alt: string }) {
  const [active, setActive] = useState(0);

  if (photos.length === 0) {
    return <div className="aspect-square w-full bg-surface-soft" />;
  }

  return (
    <div className="relative">
      <div className="aspect-square w-full overflow-hidden bg-surface-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[active].url} alt={alt} className="h-full w-full object-cover" />
      </div>
      {photos.length > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
          {photos.map((photo, index) => (
            <button
              key={photo.url}
              onClick={() => setActive(index)}
              aria-label={`Photo ${index + 1}`}
              className={cn(
                "h-2 rounded-full transition-all",
                index === active ? "w-6 bg-surface" : "w-2 bg-surface/60",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
