import React, { useMemo, useState } from 'react';
import {
  Search,
  Send,
  ArrowLeft,
  Phone,
  Mail,
  UserCheck,
} from 'lucide-react';
import { ConversationRecord } from '../../types/admin';
import { AdminViewMode, CurrencyCode } from '../../types/store';
import {
  formatCurrency,
  formatMexicoDate,
  formatMexicoTime,
  getInitials,
} from '../../utils/adminFormat';
import { StatusBadge } from './AdminUI';

interface AdminMessagesViewProps {
  conversations: ConversationRecord[];
  currency: CurrencyCode;
  viewMode: AdminViewMode;
  onSendMessage: (conversationId: string, text: string) => Promise<void>;
  onMarkRead: (conversationId: string) => Promise<void>;
  onGoToCustomer: () => void;
}

export const AdminMessagesView: React.FC<AdminMessagesViewProps> = ({
  conversations,
  currency,
  viewMode,
  onSendMessage,
  onMarkRead,
  onGoToCustomer,
}) => {
  const [filter, setFilter] = useState<'Todos' | 'No leídos' | 'Soporte'>('Todos');
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(conversations[0]?.id || null);
  const [mobileOpenChat, setMobileOpenChat] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === 'No leídos' && c.unreadCount <= 0) return false;
      if (filter === 'Soporte' && c.channel !== 'soporte') return false;
      if (q) {
        return `${c.customerName} ${c.lastMessage} ${c.linkedOrderNumber || ''}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [conversations, filter, search]);

  const activeConv =
    conversations.find((c) => c.id === activeId) || filtered[0] || conversations[0] || null;

  const totalUnread = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

  const selectConversation = async (c: ConversationRecord) => {
    setActiveId(c.id);
    setMobileOpenChat(true);
    if (c.unreadCount > 0) {
      await onMarkRead(c.id);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim() || sending) return;
    setSending(true);
    try {
      await onSendMessage(activeConv.id, draft.trim());
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const forceMobileFlow = viewMode === 'mobile';

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
      <div
        className={`grid min-h-[600px] ${
          forceMobileFlow ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
        }`}
      >
        {/* Column 1: Inbox list */}
        <div
          className={`flex flex-col border-b border-[#E5E7EB] lg:col-span-4 lg:border-b-0 lg:border-r xl:col-span-3 ${
            mobileOpenChat ? (forceMobileFlow ? 'hidden' : 'hidden lg:flex') : 'flex'
          }`}
        >
          <div className="border-b border-[#F3F4F6] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#111318]">
                  Bandeja de entrada
                </h2>
                {totalUnread > 0 && (
                  <span className="rounded-md bg-[#111318] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                    {totalUnread}
                  </span>
                )}
              </div>
            </div>

            <div className="relative mt-3">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#9CA3AF]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar conversación..."
                className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] pl-9 pr-3 text-xs focus:border-[#111318] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-3 flex gap-1.5">
              {(['Todos', 'No leídos', 'Soporte'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilter(t)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    filter === t
                      ? 'bg-[#111318] text-white'
                      : 'border border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111318]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 divide-y divide-[#F3F4F6] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#6B7280]">
                Sin conversaciones que coincidan.
              </p>
            ) : (
              filtered.map((c) => {
                const isSelected = activeConv?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectConversation(c)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-[#F4F5F7]' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111318] text-xs font-bold text-white">
                      {getInitials(c.customerName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-[#111318]">
                          {c.customerName}
                        </p>
                        <span className="shrink-0 text-[10px] text-[#9CA3AF]">
                          {formatMexicoTime(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-[11px] text-[#6B7280]">{c.lastMessage}</p>
                        {c.unreadCount > 0 && (
                          <span className="flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#4F46E5] px-1 text-[10px] font-bold text-white tabular-nums">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Column 2: Active Chat */}
        <div
          className={`flex flex-col lg:col-span-8 xl:col-span-6 ${
            !mobileOpenChat && (forceMobileFlow ? true : false)
              ? 'hidden'
              : !mobileOpenChat
              ? 'hidden lg:flex'
              : 'flex'
          }`}
        >
          {activeConv ? (
            <>
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileOpenChat(false)}
                    aria-label="Volver a conversaciones"
                    className={`rounded-lg p-1.5 text-[#374151] hover:bg-[#F4F5F7] ${
                      forceMobileFlow ? 'inline-flex' : 'inline-flex lg:hidden'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#22242A] text-xs font-bold text-white">
                    {getInitials(activeConv.customerName)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#111318]">{activeConv.customerName}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {activeConv.customerSegment} · {activeConv.channel === 'soporte' ? 'Soporte' : 'Consulta'}
                    </p>
                  </div>
                </div>
                <a
                  href={`https://wa.me/${activeConv.customerPhone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Llamar o WhatsApp"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                >
                  <Phone className="h-4 w-4" />
                </a>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto bg-[#FCFCFD] p-5">
                {activeConv.messages.map((msg) => {
                  const isAgent = msg.sender === 'agent';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAgent ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                          isAgent
                            ? 'rounded-br-sm bg-[#111318] text-white'
                            : 'rounded-bl-sm bg-[#F3F4F6] text-[#111318]'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-[#9CA3AF]">
                        {formatMexicoTime(msg.timestamp)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-[#E5E7EB] bg-white px-4 py-3"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  className="h-10 flex-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 text-xs focus:border-[#111318] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Enviar mensaje"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111318] text-white hover:bg-[#22242A] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-10 text-xs text-[#6B7280]">
              Selecciona una conversación para responder.
            </div>
          )}
        </div>

        {/* Column 3: Customer details (Desktop mode only) */}
        {!forceMobileFlow && activeConv && (
          <div className="hidden flex-col border-l border-[#E5E7EB] p-5 xl:col-span-3 xl:flex">
            <h3 className="font-display text-sm font-bold text-[#111318]">
              Detalles del cliente
            </h3>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#111318] text-sm font-bold text-white">
                {getInitials(activeConv.customerName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#111318]">
                  {activeConv.customerName}
                </p>
                <p className="text-[11px] font-medium text-[#6B7280]">
                  {activeConv.customerSegment}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs text-[#4B5563]">
              <p className="flex items-center gap-2 truncate">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                <span className="truncate">{activeConv.customerEmail}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                <span>{activeConv.customerPhone}</span>
              </p>
            </div>

            {activeConv.linkedOrderNumber && (
              <div className="mt-6 border-t border-[#F3F4F6] pt-4">
                <p className="text-xs font-bold text-[#111318]">Pedido vinculado</p>
                <div className="mt-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-nums font-bold text-[#111318]">
                      #{activeConv.linkedOrderNumber}
                    </span>
                    <StatusBadge status={activeConv.linkedOrderStatus || 'Pendiente'} />
                  </div>
                  <p className="mt-2 font-medium text-[#374151]">
                    {activeConv.linkedOrderItem || 'Producto Reyna G'}
                  </p>
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    Fecha: {formatMexicoDate(activeConv.linkedOrderDate)}
                  </p>
                  <p className="mt-1 font-bold text-[#111318] tabular-nums">
                    Total: {formatCurrency(activeConv.linkedOrderTotal || 0, currency)}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 border-t border-[#F3F4F6] pt-4 text-xs">
              <p className="font-bold text-[#111318]">Historial</p>
              <div className="mt-2.5 space-y-2">
                <div className="flex justify-between text-[#6B7280]">
                  <span>Total de pedidos:</span>
                  <span className="font-bold text-[#111318] tabular-nums">
                    {activeConv.customerOrdersCount}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B7280]">
                  <span>Gasto total:</span>
                  <span className="font-bold text-[#111318] tabular-nums">
                    {formatCurrency(activeConv.customerTotalSpent, currency)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToCustomer}
                className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#111318] hover:bg-[#F4F5F7]"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Ver perfil completo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
