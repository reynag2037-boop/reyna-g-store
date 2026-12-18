import React, { useMemo, useState } from 'react';
import {
  Search,
  Rocket,
  ShoppingBag,
  BarChart3,
  CreditCard,
  ChevronDown,
  MessageCircle,
  Mail,
} from 'lucide-react';
import { HELP_CATEGORIES, HELP_FAQS } from '../../data/adminSeed';

interface AdminHelpViewProps {
  whatsappNumber: string;
  adminEmail: string;
}

const CAT_ICONS = [Rocket, ShoppingBag, BarChart3, CreditCard];

export const AdminHelpView: React.FC<AdminHelpViewProps> = ({
  whatsappNumber,
  adminEmail,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(HELP_FAQS[0]?.id || null);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HELP_FAQS.filter((f) => {
      if (activeCategory && f.category !== activeCategory) return false;
      if (q) {
        return `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [query, activeCategory]);

  const cleanWa = (whatsappNumber || '').replace(/\D/g, '');

  return (
    <div className="space-y-6">
      {/* Hero Search Card */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white px-6 py-10 text-center shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <h2 className="font-display text-2xl font-bold text-[#111318]">
          ¿Cómo podemos ayudarte hoy?
        </h2>
        <p className="mt-1.5 text-xs text-[#6B7280]">
          Busca guías, tutoriales o resuelve dudas sobre el uso de Reyna G Admin
        </p>

        <div className="mx-auto mt-5 flex max-w-xl items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar artículos, temas o preguntas frecuentes..."
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] pl-10 pr-4 text-xs focus:border-[#111318] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className="h-10 rounded-xl bg-[#111318] px-5 text-xs font-semibold text-white hover:bg-[#22242A]"
          >
            Buscar
          </button>
        </div>
      </div>

      {/* 4 Category Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {HELP_CATEGORIES.map((cat, idx) => {
          const Icon = CAT_ICONS[idx % CAT_ICONS.length];
          const isActive = activeCategory === cat.title;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory((curr) => (curr === cat.title ? null : cat.title))}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 text-left transition-colors ${
                isActive ? 'border-[#111318] ring-1 ring-[#111318]' : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
              }`}
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111318]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-4 font-display text-sm font-bold text-[#111318]">{cat.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">{cat.description}</p>
              </div>
              <p className="mt-4 text-xs font-semibold text-[#111318]">
                {cat.articlesCount} artículos →
              </p>
            </button>
          );
        })}
      </div>

      {/* FAQ Accordion + Support Block */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-8">
          <div className="flex items-center justify-between pb-3">
            <h3 className="font-display text-base font-bold text-[#111318]">
              Preguntas frecuentes
            </h3>
            {activeCategory && (
              <button
                type="button"
                onClick={() => setActiveCategory(null)}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                Ver todas
              </button>
            )}
          </div>
          <div className="divide-y divide-[#F3F4F6]">
            {filteredFaqs.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6B7280]">
                No encontramos preguntas con ese término.
              </p>
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="flex w-full items-center justify-between gap-3 text-left text-xs font-bold text-[#111318]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 pr-6 text-xs leading-relaxed text-[#6B7280]">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-4">
          <h3 className="font-display text-base font-bold text-[#111318]">
            ¿Necesitas más ayuda?
          </h3>
          <p className="mt-1 text-xs text-[#6B7280]">
            Nuestro canal de soporte está disponible para asistirte.
          </p>

          <div className="mt-4 space-y-3">
            <a
              href={cleanWa ? `https://wa.me/${cleanWa}` : '#'}
              target={cleanWa ? '_blank' : undefined}
              rel="noreferrer"
              className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] p-3.5 hover:bg-[#F9FAFB]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111318]">
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#111318]">WhatsApp directo</p>
                <p className="text-[11px] text-[#6B7280]">Tiempo de respuesta: ~5 min</p>
              </div>
            </a>
            <a
              href={`mailto:${adminEmail}`}
              className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] p-3.5 hover:bg-[#F9FAFB]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111318]">
                <Mail className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111318]">Correo electrónico</p>
                <p className="truncate text-[11px] text-[#6B7280]">{adminEmail}</p>
              </div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
