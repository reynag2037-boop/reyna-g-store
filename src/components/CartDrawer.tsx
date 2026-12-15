import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, Tag, Truck, CheckCircle2, ShoppingBag } from 'lucide-react';
import { CartItem } from '../types/store';
import { COUPONS, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../data/products';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [orderId, setOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerZip, setCustomerZip] = useState('');

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const couponData = appliedCoupon ? COUPONS[appliedCoupon] : null;
  const discountAmount =
    couponData && couponData.type === 'percent' ? Math.round((subtotal * couponData.value) / 100) : 0;
  const afterDiscount = Math.max(0, subtotal - discountAmount);

  const qualifiesFreeShipping =
    subtotal >= FREE_SHIPPING_THRESHOLD || (couponData?.type === 'shipping' && subtotal > 0);
  const shippingCost = items.length === 0 ? 0 : qualifiesFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const total = afterDiscount + shippingCost;
  const missingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleApplyCoupon = (codeRaw?: string) => {
    const code = (codeRaw ?? couponInput).trim().toUpperCase();
    if (!code) return;
    if (COUPONS[code]) {
      setAppliedCoupon(code);
      setCouponInput(code);
      setCouponMessage({ type: 'ok', text: `Cupón ${code} aplicado: ${COUPONS[code].label}` });
    } else {
      setCouponMessage({
        type: 'err',
        text: 'Cupón no válido. Prueba REYNA20, FLASH10 o ENVIOGRATIS.',
      });
    }
  };

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.floor(10000 + Math.random() * 89999);
    setOrderId(`RG-${num}`);
    setCheckoutStep('done');
    onClearCart();
  };

  const resetAndClose = () => {
    setCheckoutStep('cart');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      onClick={resetAndClose}
      role="dialog"
      aria-modal="true"
      aria-label="Carrito de compras REYNA G"
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold tracking-tight">
              Tu Bolsa ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Cerrar bolsa"
            className="flex h-9 w-9 items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Shipping Progress Banner */}
        {checkoutStep === 'cart' && (
          <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-800">
              <Truck className="h-4 w-4 shrink-0 text-black" />
              {qualifiesFreeShipping ? (
                <span className="font-semibold text-emerald-700">
                  ¡Felicidades! Tienes ENVÍO GRATIS desbloqueado.
                </span>
              ) : (
                <span>
                  Te faltan{' '}
                  <strong className="text-[#E60023] tabular-nums">
                    ${missingForFreeShipping.toLocaleString('es-MX')}
                  </strong>{' '}
                  para <strong>ENVÍO GRATIS</strong> (desde $1,500).
                </span>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden bg-zinc-200">
              <div
                className={`h-full transition-all duration-300 ${
                  qualifiesFreeShipping ? 'bg-emerald-600' : 'bg-black'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {checkoutStep === 'done' ? (
            <div className="flex flex-col items-center py-10 text-center">
              <CheckCircle2 className="h-14 w-14 text-emerald-600" />
              <h3 className="mt-4 font-display text-2xl font-bold text-zinc-900">
                ¡Pedido Confirmado!
              </h3>
              <p className="mt-1 font-mono-nums text-sm font-semibold text-zinc-700">
                Orden #{orderId} — Preparando envío
              </p>
              <p className="mt-3 max-w-xs text-sm text-zinc-600">
                Gracias {customerName || 'por tu compra'} en REYNA G. Enviaremos tu guía de rastreo al teléfono {customerPhone}.
              </p>
              <button
                type="button"
                onClick={resetAndClose}
                className="mt-6 bg-black px-6 py-3 text-sm font-bold text-white hover:bg-zinc-800"
              >
                Seguir comprando
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-12 w-12 text-zinc-300" />
              <p className="mt-3 font-display text-base font-semibold text-zinc-900">
                Tu bolsa está vacía
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Explora nuestras ofertas flash y prendas REYNA G.
              </p>
              <button
                type="button"
                onClick={resetAndClose}
                className="mt-5 bg-black px-5 py-2.5 text-xs font-bold text-white hover:bg-zinc-800"
              >
                Ver catálogo
              </button>
            </div>
          ) : checkoutStep === 'checkout' ? (
            <form id="rg-checkout-form" onSubmit={handleConfirmOrder} className="space-y-4">
              <button
                type="button"
                onClick={() => setCheckoutStep('cart')}
                className="text-xs font-semibold text-zinc-600 underline"
              >
                ← Volver a la bolsa
              </button>
              <h3 className="font-display text-lg font-bold">Datos de Envío y Confirmación</h3>
              <div>
                <label className="block text-xs font-semibold text-zinc-700">Nombre completo</label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ej. María Fernanda López"
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Teléfono / WhatsApp</label>
                  <input
                    required
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="55 1234 5678"
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Código Postal</label>
                  <input
                    required
                    type="text"
                    value={customerZip}
                    onChange={(e) => setCustomerZip(e.target.value)}
                    placeholder="06600"
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700">Dirección completa</label>
                <input
                  required
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Calle, número, colonia y ciudad"
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>
              <div className="border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
                <p className="font-bold text-zinc-900">Resumen del pedido</p>
                <p className="mt-1">
                  {items.reduce((s, i) => s + i.quantity, 0)} artículos · Envío:{' '}
                  {shippingCost === 0 ? 'GRATIS' : `$${shippingCost} MXN`}
                </p>
                <p className="mt-1 font-display text-base font-bold text-[#E60023] tabular-nums">
                  Total a pagar: ${total.toLocaleString('es-MX')} MXN
                </p>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div key={item.key} className="flex gap-3 border-b border-zinc-100 pb-4">
                  <div className="h-24 w-20 shrink-0 overflow-hidden bg-zinc-100">
                    <ProductVisual
                      image={item.image}
                      garmentType={item.garmentType}
                      colorHex={item.color.hex}
                      alt={item.name}
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-xs font-semibold text-zinc-900">{item.name}</p>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`Eliminar ${item.name}`}
                          className="text-zinc-400 hover:text-[#E60023]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {item.color.name} · Talla {item.size}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-[#E60023] tabular-nums">
                        ${(item.price * item.quantity).toLocaleString('es-MX')}
                      </span>

                      <div className="flex items-center border border-zinc-300">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label="Disminuir cantidad"
                          className="flex h-7 w-7 items-center justify-center text-zinc-700 hover:bg-zinc-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label="Aumentar cantidad"
                          className="flex h-7 w-7 items-center justify-center text-zinc-700 hover:bg-zinc-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Coupon Input */}
              <div className="pt-1">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                  <Tag className="h-3.5 w-3.5" />
                  Cupón de descuento
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Ej. REYNA20 o FLASH10"
                    className="h-10 flex-1 border border-zinc-300 px-3 text-xs uppercase focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCoupon()}
                    className="bg-black px-4 text-xs font-bold text-white hover:bg-zinc-800"
                  >
                    Aplicar
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                  {(['REYNA20', 'FLASH10', 'ENVIOGRATIS'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleApplyCoupon(code)}
                      className="border border-dashed border-zinc-300 px-2 py-0.5 font-mono-nums font-medium text-zinc-700 hover:border-black hover:text-black"
                    >
                      Usar {code}
                    </button>
                  ))}
                </div>
                {couponMessage && (
                  <p
                    className={`mt-1.5 text-xs font-medium ${
                      couponMessage.type === 'ok' ? 'text-emerald-700' : 'text-[#E60023]'
                    }`}
                  >
                    {couponMessage.text}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Summary */}
        {items.length > 0 && checkoutStep !== 'done' && (
          <div className="border-t border-zinc-200 bg-white px-5 py-4">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>${subtotal.toLocaleString('es-MX')} MXN</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between font-medium text-emerald-700">
                  <span>Cupón ({appliedCoupon})</span>
                  <span>-${discountAmount.toLocaleString('es-MX')} MXN</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Envío</span>
                <span className={shippingCost === 0 ? 'font-bold text-emerald-700' : ''}>
                  {shippingCost === 0 ? 'GRATIS' : `$${shippingCost} MXN`}
                </span>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-2 font-display text-base font-bold text-zinc-900">
                <span>Total</span>
                <span className="text-[#E60023]">${total.toLocaleString('es-MX')} MXN</span>
              </div>
            </div>

            {checkoutStep === 'cart' ? (
              <button
                type="button"
                onClick={() => setCheckoutStep('checkout')}
                className="mt-4 h-12 w-full bg-black text-sm font-bold tracking-wide text-white transition-colors hover:bg-zinc-800"
              >
                Finalizar Compra
              </button>
            ) : (
              <button
                type="submit"
                form="rg-checkout-form"
                className="mt-4 h-12 w-full bg-[#E60023] text-sm font-bold tracking-wide text-white transition-colors hover:bg-red-700"
              >
                Confirmar Pedido (${total.toLocaleString('es-MX')})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
