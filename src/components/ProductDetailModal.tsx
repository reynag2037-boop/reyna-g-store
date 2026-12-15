import React, { useState, useEffect } from 'react';
import { X, Star, Ruler, ShoppingBag, Check, Truck, ShieldCheck } from 'lucide-react';
import { Product, ProductColor } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, size: string, color: ProductColor, openCart?: boolean) => void;
}

const APPAREL_SIZE_CHART = [
  { size: 'XS', bust: '82-86 cm', waist: '62-66 cm', hip: '88-92 cm' },
  { size: 'S', bust: '86-90 cm', waist: '66-70 cm', hip: '92-96 cm' },
  { size: 'M', bust: '90-95 cm', waist: '70-75 cm', hip: '96-101 cm' },
  { size: 'L', bust: '95-101 cm', waist: '75-81 cm', hip: '101-107 cm' },
  { size: 'XL', bust: '101-108 cm', waist: '81-88 cm', hip: '107-114 cm' },
];

const SHOE_SIZE_CHART = [
  { size: 'XS', mx: '23 MX', us: '6 US', cm: '23.0 cm' },
  { size: 'S', mx: '24 MX', us: '7 US', cm: '24.0 cm' },
  { size: 'M', mx: '25 MX', us: '8 US', cm: '25.0 cm' },
  { size: 'L', mx: '26 MX', us: '9 US', cm: '26.0 cm' },
  { size: 'XL', mx: '27 MX', us: '10 US', cm: '27.0 cm' },
];

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [selectedColorIdx, setSelectedColorIdx] = useState<number>(0);
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [showSizeChart, setShowSizeChart] = useState<boolean>(false);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes[Math.min(2, product.sizes.length - 1)] || 'M');
      setSelectedColorIdx(0);
      setActiveSlide(0);
      setShowSizeChart(false);
      setAddedFeedback(false);
    }
  }, [product]);

  if (!product) return null;

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  // Build gallery slides: real product photos + detail view + silhouette view
  const gallerySlides: Array<{ type: 'photo' | 'studio' | 'detail' | 'silhouette'; src?: string; label: string }> = [];
  product.images.forEach((src, i) => {
    gallerySlides.push({ type: 'photo', src, label: `Foto ${i + 1}` });
  });
  if (gallerySlides.length === 0) {
    gallerySlides.push({ type: 'studio', label: 'Vista Frontal' });
  }
  gallerySlides.push({ type: 'detail', label: 'Detalle Tejido' });
  gallerySlides.push({ type: 'silhouette', label: 'Silueta Studio' });

  const currentSlide = gallerySlides[activeSlide] || gallerySlides[0];

  const handleAdd = (openCart = false) => {
    if (!product.inStock) return;
    onAddToCart(product, selectedSize, activeColor, openCart);
    if (!openCart) {
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="relative flex h-full w-full max-w-5xl flex-col overflow-y-auto bg-white sm:h-auto sm:max-h-[92vh] lg:flex-row lg:overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle de producto"
          className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center bg-white/90 text-zinc-900 shadow-sm hover:bg-black hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left Column: Multi-Image Gallery */}
        <div className="flex flex-col-reverse gap-3 bg-[#F8F8F7] p-4 sm:flex-row lg:w-[54%] lg:p-6">
          {/* Thumbnails */}
          <div className="flex gap-2 overflow-x-auto sm:w-20 sm:flex-col sm:overflow-y-auto">
            {gallerySlides.map((slide, idx) => (
              <button
                key={`${slide.label}-${idx}`}
                type="button"
                onClick={() => setActiveSlide(idx)}
                className={`relative aspect-[3/4] w-16 shrink-0 overflow-hidden border bg-white sm:w-full ${
                  activeSlide === idx ? 'border-2 border-black' : 'border-zinc-200 opacity-75 hover:opacity-100'
                }`}
              >
                <ProductVisual
                  image={slide.type === 'photo' && selectedColorIdx === 0 ? slide.src : undefined}
                  garmentType={product.garmentType}
                  colorHex={activeColor?.hex || '#18181B'}
                  alt={slide.label}
                  viewMode={slide.type === 'detail' ? 'detail' : slide.type === 'silhouette' ? 'silhouette' : 'front'}
                />
              </button>
            ))}
          </div>

          {/* Main Frame */}
          <div className="relative aspect-[3/4] flex-1 overflow-hidden bg-white">
            <ProductVisual
              image={currentSlide.type === 'photo' && selectedColorIdx === 0 ? currentSlide.src : undefined}
              garmentType={product.garmentType}
              colorHex={activeColor?.hex || '#18181B'}
              alt={product.name}
              viewMode={
                currentSlide.type === 'detail'
                  ? 'detail'
                  : currentSlide.type === 'silhouette'
                  ? 'silhouette'
                  : 'front'
              }
            />
            {product.discount > 0 && (
              <span className="absolute left-3 top-3 bg-[#E60023] px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                -{product.discount}% DTO
              </span>
            )}
          </div>
        </div>

        {/* Right Column: Purchase Module */}
        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-5 sm:p-7">
          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="font-bold tracking-widest text-zinc-900">{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{product.sku}</span>
            </div>

            <h2 className="mt-2 font-display text-xl font-bold leading-tight text-zinc-900 sm:text-2xl">
              {product.name}
            </h2>

            <div className="mt-2 flex items-center gap-2 text-xs text-zinc-600 tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-900">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)}
              </span>
              <span>({product.reviewsCount} reseñas)</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-zinc-800">{product.soldLabel}</span>
            </div>

            {/* Price */}
            <div className="mt-4 flex items-baseline gap-3 border-b border-zinc-100 pb-4 tabular-nums">
              <span className="font-display text-3xl font-extrabold text-[#E60023]">
                ${product.price.toLocaleString('es-MX')} MXN
              </span>
              {product.oldPrice > product.price && (
                <span className="text-base text-zinc-400 line-through">
                  ${product.oldPrice.toLocaleString('es-MX')}
                </span>
              )}
              {product.discount > 0 && (
                <span className="bg-red-50 px-2 py-0.5 text-xs font-bold text-[#E60023]">
                  Ahorra {product.discount}%
                </span>
              )}
            </div>

            {/* Color Selector */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-900">
                  Color: <span className="font-normal text-zinc-600">{activeColor?.name}</span>
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {product.colors.map((color, idx) => (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColorIdx(idx)}
                    className={`flex items-center gap-2 border px-2.5 py-1.5 text-xs transition-colors ${
                      selectedColorIdx === idx
                        ? 'border-black bg-zinc-50 font-semibold text-black'
                        : 'border-zinc-200 text-zinc-600 hover:border-zinc-400'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-zinc-300"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span>{color.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selector + Size Chart Toggle */}
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900">
                  Talla: <span className="font-normal text-zinc-600">{selectedSize}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowSizeChart((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 underline underline-offset-2 hover:text-black"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  {showSizeChart ? 'Ocultar tabla de tallas' : 'Tabla de tallas'}
                </button>
              </div>

              <div className="mt-2 grid grid-cols-5 gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`h-10 border text-xs font-semibold transition-colors ${
                      selectedSize === size
                        ? 'border-black bg-black text-white'
                        : 'border-zinc-300 bg-white text-zinc-800 hover:border-black'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>

              {/* Size Chart Table */}
              {showSizeChart && (
                <div className="mt-3 overflow-x-auto border border-zinc-200 bg-zinc-50 p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    {product.category === 'Zapatos'
                      ? 'Guía de Tallas Calzado (Equivalencia)'
                      : 'Guía de Medidas Corporales (cm)'}
                  </p>
                  {product.category === 'Zapatos' ? (
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-1 font-medium">Talla</th>
                          <th className="py-1 font-medium">México</th>
                          <th className="py-1 font-medium">US</th>
                          <th className="py-1 font-medium">Pie (cm)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SHOE_SIZE_CHART.map((row) => (
                          <tr key={row.size} className="border-b border-zinc-100 last:border-0">
                            <td className="py-1 font-semibold">{row.size}</td>
                            <td className="py-1">{row.mx}</td>
                            <td className="py-1">{row.us}</td>
                            <td className="py-1">{row.cm}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-1 font-medium">Talla</th>
                          <th className="py-1 font-medium">Busto</th>
                          <th className="py-1 font-medium">Cintura</th>
                          <th className="py-1 font-medium">Cadera</th>
                        </tr>
                      </thead>
                      <tbody>
                        {APPAREL_SIZE_CHART.map((row) => (
                          <tr key={row.size} className="border-b border-zinc-100 last:border-0">
                            <td className="py-1 font-semibold">{row.size}</td>
                            <td className="py-1">{row.bust}</td>
                            <td className="py-1">{row.waist}</td>
                            <td className="py-1">{row.hip}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="mt-5 border-t border-zinc-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-900">Descripción</p>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{product.description}</p>
            </div>
          </div>

          {/* Actions & Shipping Benefits */}
          <div className="mt-6 space-y-3 border-t border-zinc-200 pt-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => handleAdd(false)}
                className={`flex h-12 items-center justify-center gap-2 text-sm font-bold tracking-wide transition-colors ${
                  !product.inStock
                    ? 'cursor-not-allowed bg-zinc-200 text-zinc-500'
                    : addedFeedback
                    ? 'bg-emerald-700 text-white'
                    : 'bg-black text-white hover:bg-zinc-800'
                }`}
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    Agregado al carrito
                  </>
                ) : product.inStock ? (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Agregar al carrito
                  </>
                ) : (
                  'Agotado temporalmente'
                )}
              </button>

              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => handleAdd(true)}
                className="flex h-12 items-center justify-center border border-black bg-white text-sm font-bold tracking-wide text-black transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Comprar ahora
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-zinc-900" />
                Envío gratis desde $1,500 MXN
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-zinc-900" />
                Garantía de cambios REYNA G
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
