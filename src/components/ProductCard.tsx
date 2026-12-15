import React, { useState } from 'react';
import { Star, ShoppingBag } from 'lucide-react';
import { Product } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product, colorIndex: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect, onQuickAdd }) => {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  return (
    <article
      className="group flex flex-col bg-white transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div
        onClick={() => onSelect(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(product);
          }
        }}
        className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-[#F5F5F4]"
      >
        <ProductVisual
          image={selectedColorIdx === 0 ? product.images[0] : undefined}
          garmentType={product.garmentType}
          colorHex={activeColor?.hex || '#18181B'}
          alt={product.name}
          className="group-hover:scale-[1.03]"
        />

        {product.discount > 0 && (
          <span className="absolute left-0 top-2.5 bg-[#E60023] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white tabular-nums">
            -{product.discount}%
          </span>
        )}

        {!product.inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="bg-black px-3 py-1 text-xs font-bold tracking-wider text-white">
              AGOTADO
            </span>
          </div>
        )}

        {product.inStock && (
          <button
            type="button"
            aria-label={`Agregar ${product.name} al carrito`}
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd(product, selectedColorIdx);
            }}
            className="absolute bottom-2.5 right-2.5 flex h-9 w-9 items-center justify-center bg-white/95 text-zinc-900 shadow-sm transition-colors hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-black"
          >
            <ShoppingBag className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-2.5">
        {/* Color Swatches */}
        <div className="mb-1.5 flex items-center gap-1.5">
          {product.colors.slice(0, 4).map((color, idx) => (
            <button
              key={color.name}
              type="button"
              aria-label={`Color ${color.name}`}
              title={color.name}
              onClick={() => setSelectedColorIdx(idx)}
              className={`h-3.5 w-3.5 rounded-full border transition-transform ${
                selectedColorIdx === idx ? 'scale-110 border-black ring-1 ring-black ring-offset-1' : 'border-zinc-300'
              }`}
              style={{ backgroundColor: color.hex }}
            />
          ))}
          {product.supplierMeta && (
            <span className="ml-auto text-[10px] font-medium text-zinc-400">
              {product.supplierMeta.platform}
            </span>
          )}
        </div>

        {/* Title */}
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="line-clamp-2 text-left text-[13px] font-medium leading-snug text-zinc-800 hover:text-black hover:underline"
        >
          {product.name}
        </button>

        {/* Price Row (Red price + Strikethrough old price) */}
        <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
          <span className="font-display text-base font-bold text-[#E60023]">
            ${product.price.toLocaleString('es-MX')}
          </span>
          {product.oldPrice > product.price && (
            <span className="text-xs text-zinc-400 line-through">
              ${product.oldPrice.toLocaleString('es-MX')}
            </span>
          )}
        </div>

        {/* Rating & Sold Count (Clean unboxed metadata) */}
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500 tabular-nums">
          <span className="inline-flex items-center gap-0.5 font-semibold text-zinc-800">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{product.soldLabel}</span>
        </div>
      </div>
    </article>
  );
};
