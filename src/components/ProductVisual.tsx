import React, { useState } from 'react';
import { GarmentType } from '../types/store';

interface ProductVisualProps {
  image?: string;
  garmentType: GarmentType;
  colorHex?: string;
  alt: string;
  viewMode?: 'front' | 'detail' | 'silhouette';
  className?: string;
}

function darkenHex(hex: string, amount = 24): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#27272A';
  const num = parseInt(clean, 16);
  const r = Math.max(0, ((num >> 16) & 255) - amount);
  const g = Math.max(0, ((num >> 8) & 255) - amount);
  const b = Math.max(0, (num & 255) - amount);
  return `rgb(${r}, ${g}, ${b})`;
}

function lightenHex(hex: string, amount = 22): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#F4F4F5';
  const num = parseInt(clean, 16);
  const r = Math.min(255, ((num >> 16) & 255) + amount);
  const g = Math.min(255, ((num >> 8) & 255) + amount);
  const b = Math.min(255, (num & 255) + amount);
  return `rgb(${r}, ${g}, ${b})`;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  image,
  garmentType,
  colorHex = '#18181B',
  alt,
  viewMode = 'front',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (image && !imgError && viewMode === 'front') {
    return (
      <img
        src={image}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover object-top transition-transform duration-300 ${className}`}
      />
    );
  }

  const base = colorHex;
  const shade = darkenHex(base, 28);
  const highlight = lightenHex(base, 24);
  const stroke = darkenHex(base, 48);

  if (viewMode === 'detail') {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-zinc-100 ${className}`}
      >
        <svg viewBox="0 0 300 380" className="h-full w-full" aria-label={`${alt} — Detalle de textura`}>
          <defs>
            <pattern id={`weave-${base.replace('#', '')}`} width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill={base} />
              <path d="M 0 5 L 10 5 M 5 0 L 5 10" stroke={highlight} strokeWidth="0.6" opacity="0.28" />
            </pattern>
            <radialGradient id={`spot-${base.replace('#', '')}`} cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor={highlight} stopOpacity="0.35" />
              <stop offset="100%" stopColor={shade} stopOpacity="0.45" />
            </radialGradient>
          </defs>
          <rect width="300" height="380" fill="#F4F4F5" />
          <circle cx="150" cy="170" r="102" fill={`url(#weave-${base.replace('#', '')})`} stroke={stroke} strokeWidth="1.5" />
          <circle cx="150" cy="170" r="102" fill={`url(#spot-${base.replace('#', '')})`} />
          <path d="M 85 165 Q 150 135 215 165" fill="none" stroke={highlight} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.7" />
          <text x="150" y="315" textAnchor="middle" fill="#18181B" fontSize="12" fontWeight="700" letterSpacing="2">
            DETALLE DE TEJIDO
          </text>
          <text x="150" y="335" textAnchor="middle" fill="#71717A" fontSize="10">
            Acabado Studio · REYNA G
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[#F5F5F4] ${className}`}
    >
      <svg viewBox="0 0 300 380" className="h-full w-full" role="img" aria-label={alt}>
        <defs>
          <linearGradient id={`grad-${garmentType}-${base.replace('#', '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={highlight} />
            <stop offset="55%" stopColor={base} />
            <stop offset="100%" stopColor={shade} />
          </linearGradient>
          <filter id="studioShadow" x="-15%" y="-10%" width="130%" height="130%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#000000" floodOpacity="0.10" />
          </filter>
        </defs>

        <rect width="300" height="380" fill="#F5F5F4" />
        <ellipse cx="150" cy="342" rx="72" ry="10" fill="#000000" opacity="0.07" />

        {viewMode === 'silhouette' && (
          <g opacity="0.55" stroke="#A1A1AA" strokeDasharray="4 4" strokeWidth="1">
            <line x1="55" y1="60" x2="55" y2="325" />
            <line x1="48" y1="60" x2="62" y2="60" />
            <line x1="48" y1="325" x2="62" y2="325" />
            <line x1="75" y1="355" x2="225" y2="355" />
          </g>
        )}

        <g filter="url(#studioShadow)" fill={`url(#grad-${garmentType}-${base.replace('#', '')})`} stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {(garmentType === 'dress' || garmentType === 'wrap-dress') && (
            <>
              <path d="M112 62 L130 56 L150 94 L170 56 L188 62 L198 118 L182 146 L218 320 Q150 335 82 320 L118 146 L102 118 Z" />
              {garmentType === 'wrap-dress' && (
                <>
                  <path d="M130 56 L168 144 M170 56 L142 122" fill="none" stroke={highlight} strokeWidth="1.5" />
                  <path d="M116 144 Q150 152 184 144" fill="none" stroke={stroke} strokeWidth="3" />
                  <path d="M174 146 L186 198" fill="none" stroke={stroke} strokeWidth="2.5" />
                </>
              )}
              {garmentType === 'dress' && (
                <path d="M126 60 Q150 96 174 60" fill="none" stroke={highlight} strokeWidth="1.4" />
              )}
            </>
          )}

          {garmentType === 'blouse' && (
            <>
              <path d="M104 74 L128 62 Q150 84 172 62 L196 74 L236 146 L212 162 L190 116 L186 244 Q150 252 114 244 L110 116 L88 162 L64 146 Z" />
              <path d="M150 82 L150 242" fill="none" stroke={highlight} strokeWidth="1.2" opacity="0.7" />
              <circle cx="150" cy="112" r="2.3" fill={highlight} />
              <circle cx="150" cy="142" r="2.3" fill={highlight} />
              <circle cx="150" cy="172" r="2.3" fill={highlight} />
            </>
          )}

          {garmentType === 'shirt' && (
            <>
              <path d="M102 72 L132 58 L150 74 L168 58 L198 72 L238 158 L212 170 L192 124 L190 264 L110 264 L108 124 L88 170 L62 158 Z" />
              <path d="M132 58 L150 84 L168 58" fill="none" stroke={highlight} strokeWidth="1.5" />
              <line x1="150" y1="84" x2="150" y2="262" stroke={highlight} strokeWidth="1.1" opacity="0.6" />
              <rect x="162" y="120" width="20" height="24" rx="2" fill="none" stroke={highlight} strokeWidth="1" opacity="0.7" />
            </>
          )}

          {garmentType === 'pants' && (
            <>
              <path d="M104 64 L196 64 L212 326 L164 326 L150 162 L136 326 L88 326 Z" />
              <line x1="104" y1="82" x2="196" y2="82" stroke={highlight} strokeWidth="1.4" />
              <line x1="150" y1="64" x2="150" y2="145" stroke={stroke} strokeWidth="1.2" />
              <line x1="126" y1="88" x2="122" y2="140" stroke={highlight} strokeWidth="1.1" opacity="0.65" />
              <line x1="174" y1="88" x2="178" y2="140" stroke={highlight} strokeWidth="1.1" opacity="0.65" />
            </>
          )}

          {(garmentType === 'set' || garmentType === 'blazer-set' || garmentType === 'kids-set') && (
            <>
              <path d="M104 62 L132 52 L150 80 L168 52 L196 62 L226 146 L204 156 L186 112 L184 184 L116 184 L114 112 L96 156 L74 146 Z" />
              <path d="M114 196 L186 196 L202 328 L158 328 L150 236 L142 328 L98 328 Z" />
              <line x1="150" y1="80" x2="150" y2="184" stroke={highlight} strokeWidth="1.2" opacity="0.65" />
            </>
          )}

          {garmentType === 'heels' && (
            <>
              <path d="M68 232 Q128 236 164 176 L212 162 Q226 166 226 186 L220 264 L204 264 L202 206 Q162 254 74 262 Q58 258 68 232 Z" />
              <path d="M114 214 Q146 218 164 182" fill="none" stroke={highlight} strokeWidth="6" strokeLinecap="round" />
            </>
          )}

          {garmentType === 'sneakers' && (
            <>
              <path d="M62 232 Q84 184 128 178 L154 156 Q198 164 228 214 L236 244 L60 248 Z" />
              <rect x="58" y="242" width="180" height="22" rx="6" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.4" />
              <line x1="138" y1="184" x2="178" y2="208" stroke={highlight} strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}

          {garmentType === 'bag' && (
            <>
              <path d="M118 134 C118 82 182 82 182 134" fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
              <path d="M84 134 L216 134 L230 278 L70 278 Z" rx="6" />
              <path d="M78 176 Q150 198 222 176" fill="none" stroke={highlight} strokeWidth="1.5" opacity="0.8" />
              <rect x="142" y="176" width="16" height="12" rx="2" fill="#D4AF37" stroke="#927219" strokeWidth="1" />
            </>
          )}

          {garmentType === 'earrings' && (
            <>
              <circle cx="112" cy="186" r="44" fill="none" stroke={base} strokeWidth="10" />
              <circle cx="112" cy="186" r="44" fill="none" stroke={highlight} strokeWidth="2" opacity="0.6" />
              <circle cx="188" cy="186" r="44" fill="none" stroke={base} strokeWidth="10" />
              <circle cx="188" cy="186" r="44" fill="none" stroke={highlight} strokeWidth="2" opacity="0.6" />
              <circle cx="150" cy="118" r="22" fill="none" stroke={base} strokeWidth="6" />
            </>
          )}
        </g>

        <text x="150" y="366" textAnchor="middle" fill="#A1A1AA" fontSize="9.5" fontWeight="600" letterSpacing="2">
          REYNA G STUDIO
        </text>
      </svg>
    </div>
  );
};
