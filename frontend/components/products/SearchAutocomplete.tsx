"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Sparkles } from "lucide-react";
import { ProductImage } from "@/components/products/ProductImage";
import { Button } from "@/components/ui/Button";
import { productService } from "@/services/product.service";
import { ProductSuggestion } from "@/types";

interface SearchAutocompleteProps {
  initialQuery?: string;
  onSearch: (query: string) => void;
}

export function SearchAutocomplete({
  initialQuery = "",
  onSearch,
}: SearchAutocompleteProps) {
  const [value, setValue] = React.useState(initialQuery);
  const [suggestions, setSuggestions] = React.useState<ProductSuggestion[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      productService
        .suggestions(trimmed)
        .then((items) => {
          if (!cancelled) {
            setSuggestions(items);
            setIsOpen(items.length > 0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestions([]);
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsOpen(false);
    onSearch(value.trim());
  };

  return (
    <div className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={value}
            onChange={(e) => {
              const next = e.target.value;
              setValue(next);
              if (next.trim().length < 2) {
                setSuggestions([]);
                setIsOpen(false);
              }
            }}
            onFocus={() => {
              if (suggestions.length > 0) setIsOpen(true);
            }}
            placeholder="Search by product name, brand, or model number..."
            className="h-10 w-full rounded-xl bg-transparent pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
        </div>
        <Button type="submit" variant="secondary" size="md">
          Search
        </Button>
      </form>

      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 text-xs font-medium text-slate-500 dark:border-slate-800">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
              Matching Products
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Close
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {suggestions.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/products/${item.slug}`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="flex items-center gap-3">
                    <ProductImage
                      src={item.primaryImage}
                      alt={item.name}
                      brand={item.brand}
                      compact
                      className="h-10 w-10 shrink-0 p-1"
                    />
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{item.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.brand} • {item.category}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#2563EB]">Compare →</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
