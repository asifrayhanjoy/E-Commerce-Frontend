"use client";

import { Search, Camera } from "lucide-react";
import { useMemo, useState } from "react";
import VisualSearchModal from "../copilot/VisualSearchModal";

export type CatalogSearchOption = {
  id: string;
  title: string;
  subtitle?: string;
  searchText?: string;
  imageUrl?: string;
  priceLabel?: string;
  onSelect: () => void;
};

type CatalogLiveSearchProps = {
  label: string;
  placeholder: string;
  value: string;
  options: CatalogSearchOption[];
  onChange: (value: string) => void;
};

const PRODUCT_IMAGE_FALLBACK = "/product-placeholder.svg";

const HighlightedText = ({ text, query }: { text: string; query: string }) => {
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (start < 0 || !query) return <>{text}</>;

  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded bg-amber-300/30 px-0.5 text-inherit">
        {text.slice(start, start + query.length)}
      </mark>
      {text.slice(start + query.length)}
    </>
  );
};

export default function CatalogLiveSearch({
  label,
  placeholder,
  value,
  options,
  onChange,
}: CatalogLiveSearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isVisualSearchOpen, setIsVisualSearchOpen] = useState(false);
  const query = value.trim();
  const inputId = `catalog-search-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const resultsId = `${inputId}-results`;
  const matches = useMemo(() => {
    if (query.length < 2) return [];
    const normalizedQuery = query.toLowerCase();

    return options
      .filter((option) =>
        `${option.searchText || ""} ${option.title} ${option.subtitle || ""}`
          .toLowerCase()
          .includes(normalizedQuery)
      )
      .slice(0, 6);
  }, [options, query]);

  return (
    <div className="relative z-30 mb-7 w-full max-w-2xl">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-[0_12px_30px_-24px_rgba(15,23,42,.55)] transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-400/10">
        <Search className="size-5 shrink-0 text-slate-400" aria-hidden="true" />
        <Camera
          className="size-5 shrink-0 text-amber-500 hover:text-amber-400 transition-colors"
          aria-label="Visual search"
        />
        <input
          id={inputId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen && query.length >= 2}
          aria-controls={resultsId}
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            onChange(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setIsOpen(false);
          }}
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange("");
              setIsOpen(false);
            }}
            className="rounded-full px-2 py-1 text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Clear
          </button>
        )}
      </div>

      {isOpen && query.length >= 2 && (
        <div
          id={resultsId}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+8px)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 text-slate-900 shadow-[0_24px_70px_rgba(15,23,42,.2)]"
        >
          {matches.length ? (
            matches.map((option) => (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => {
                  setIsOpen(false);
                  option.onSelect();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50"
              >
                <img
                  src={option.imageUrl?.trim() || PRODUCT_IMAGE_FALLBACK}
                  alt=""
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                  }}
                  className="size-12 shrink-0 rounded-lg bg-slate-100 object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">
                    <HighlightedText text={option.title} query={query} />
                  </span>
                  {option.subtitle && (
                    <span className="mt-0.5 block truncate text-xs font-medium text-slate-500">
                      <HighlightedText text={option.subtitle} query={query} />
                    </span>
                  )}
                </span>
                {option.priceLabel && (
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-slate-900">
                    {option.priceLabel}
                  </span>
                )}
              </button>
            ))
          ) : (
            <p className="px-3 py-4 text-sm font-semibold text-slate-500">
              No matches for “{query}”
            </p>
          )}
        </div>
      )}
      <VisualSearchModal
        isOpen={isVisualSearchOpen}
        onClose={() => setIsVisualSearchOpen(false)}
      />
    </div>
  );
}
