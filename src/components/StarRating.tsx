"use client";

import { Star } from "lucide-react";

interface StarRatingInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
}

const HALF_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export function StarRatingInput({ value, onChange }: StarRatingInputProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex items-center gap-1" role="group" aria-label="Note sur 5">
        {[1, 2, 3, 4, 5].map((star) => {
          const half = star - 0.5;
          const isFull = value !== null && value >= star;
          const isHalf = value !== null && value === half;

          return (
            <div key={star} className="relative h-7 w-7">
              <Star
                className={`h-7 w-7 transition-colors ${
                  isFull
                    ? "fill-[#00e054] text-[#00e054]"
                    : isHalf
                      ? "text-[#00e054]"
                      : "text-slate-600"
                }`}
              />
              {isHalf && (
                <div className="pointer-events-none absolute inset-0 w-1/2 overflow-hidden">
                  <Star className="h-7 w-7 fill-[#00e054] text-[#00e054]" />
                </div>
              )}
              <button
                type="button"
                aria-label={`Noter ${half} sur 5`}
                onClick={() => onChange(value === half ? null : half)}
                className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
              />
              <button
                type="button"
                aria-label={`Noter ${star} sur 5`}
                onClick={() => onChange(value === star ? null : star)}
                className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
              />
            </div>
          );
        })}
      </div>

      <select
        aria-label="Sélection rapide de la note"
        value={value ?? ""}
        onChange={(e) =>
          onChange(e.target.value ? Number(e.target.value) : null)
        }
        className="ml-2 min-h-11 sm:min-h-8 rounded-md border border-slate-700 bg-[#14181c] px-2.5 py-1.5 text-base sm:text-xs text-slate-300 focus:border-[#00e054] focus:outline-none"
      >
        <option value="">Sans note</option>
        {HALF_STEPS.map((step) => (
          <option key={step} value={step}>
            {step} / 5
          </option>
        ))}
      </select>
    </div>
  );
}

export function StarRatingDisplay({ value }: { value: number | null }) {
  if (value === null) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00e054]">
      <Star className="h-3.5 w-3.5 fill-[#00e054] text-[#00e054]" />
      {value.toFixed(value % 1 === 0 ? 0 : 1)}
    </span>
  );
}
