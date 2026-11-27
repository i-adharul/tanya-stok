"use client";

import { useState } from "react";

export type Product = { id: number; name: string; unit: string; stock: number; minStock: number; isLow: boolean };

type Props = { products: Product[] | null; failed: boolean; onRetry: () => void };

// Beside the chat on desktop; under the chat and collapsible on phones (same component)
export default function StockPanel({ products, failed, onRetry }: Props) {
  const [open, setOpen] = useState(false);
  const lowCount = products?.filter((p) => p.isLow).length ?? 0;

  return (
    <aside className="bg-white rounded-xl border border-gray-200 flex flex-col lg:h-full lg:min-h-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="p-4 flex items-center gap-2 text-left lg:cursor-default"
        aria-expanded={open}
      >
        <span className="material-symbols-outlined">inventory_2</span>
        <span className="text-lg font-semibold">Data stok</span>
        {lowCount > 0 && <span className="badge badge-sm bg-amber-100 text-warning border-0">{lowCount} menipis</span>}
        <span className="ml-auto lg:hidden">
          <span className="material-symbols-outlined">{open ? "expand_less" : "expand_more"}</span>
        </span>
      </button>

      <div className={`${open ? "flex" : "hidden"} lg:flex flex-col min-h-0 flex-1 border-t border-gray-200`}>
        <p className="px-4 pt-3 text-sm text-gray-600">Ini data yang dibaca asisten.</p>
        {failed ? (
          <p className="p-4 text-sm text-gray-600">
            Data stok belum bisa dimuat.{" "}
            <button type="button" onClick={onRetry} className="text-teal font-semibold">
              Coba lagi
            </button>
          </p>
        ) : !products ? (
          <div className="p-4 flex flex-col gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-12 w-full" />
            ))}
          </div>
        ) : (
          <ul className="p-3 flex flex-col gap-2 overflow-y-auto">
            {products.map((p) => (
              <li
                key={p.id}
                className={`rounded-lg px-3 py-2 flex items-center gap-2 ${p.isLow ? "bg-amber-50 border border-amber-200" : ""}`}
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{p.name}</p>
                  <p className="text-xs text-gray-600">
                    Min {p.minStock} {p.unit}
                  </p>
                </div>
                <span className="font-mono font-semibold">
                  {p.stock} {p.unit}
                </span>
                {p.isLow && <span className="badge badge-sm bg-amber-100 text-warning border-0">Menipis</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
