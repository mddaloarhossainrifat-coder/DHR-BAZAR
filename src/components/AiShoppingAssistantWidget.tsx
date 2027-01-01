import React, { useMemo, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_AI_SHOPPING_ASSISTANT } from '../pages/admin/AdminAiAssistantPanel';
import { PipRobotCompanion } from './PipRobotCompanion';

interface SuggestedProduct {
  id: string;
  slug?: string;
  nameEn: string;
  nameBn: string;
  price: number;
  discountPrice?: number;
  image?: string;
  totalStock: number;
}

interface ChatItem {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  mode?: string;
  products?: SuggestedProduct[];
}

export const AiShoppingAssistantWidget: React.FC = () => {
  const { lang, settings, products, navigate } = useStore();
  const cfg = settings.aiShoppingAssistant || DEFAULT_AI_SHOPPING_ASSISTANT;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: lang === 'bn' ? cfg.welcomeBn : cfg.welcomeEn,
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  const catalogSnapshot = useMemo(
    () =>
      products
        .filter((p) => p.isPublished)
        .slice(0, 35)
        .map((p) => ({
          id: p.id,
          slug: p.slug,
          nameEn: p.nameEn,
          nameBn: p.nameBn,
          categoryEn: p.categoryEn,
          categoryBn: p.categoryBn,
          price: p.price,
          discountPrice: p.discountPrice,
          totalStock: p.totalStock,
          rating: p.rating,
          image: p.images[0],
          sku: p.sku,
        })),
    [products]
  );

  if (!cfg.enabled) return null;

  const sendMessage = async (textRaw: string) => {
    const clean = textRaw.trim();
    if (!clean || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: clean }]);
    setSending(true);
    try {
      const res = await fetch('/api/ai/shop-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          lang,
          assistantName: lang === 'bn' ? cfg.assistantNameBn : cfg.assistantNameEn,
          tone: cfg.tone,
          customInstructions: cfg.customInstructions,
          allowProductSearch: cfg.allowProductSearch,
          allowOrderHelp: cfg.allowOrderHelp,
          deliverySummary: `Inside Dhaka ৳${settings.delivery.insideDhakaCharge}, Outside Dhaka ৳${settings.delivery.outsideDhakaCharge}`,
          products: catalogSnapshot,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply || (lang === 'bn' ? 'আবার চেষ্টা করুন।' : 'Please try again.'),
          mode: data.mode,
          products: Array.isArray(data.products) ? data.products : [],
        },
      ]);
      window.setTimeout(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      }, 40);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'bn'
              ? 'সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।'
              : 'Connection issue. Please try again in a moment.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const quickPrompts = lang === 'bn' ? cfg.quickPromptsBn : cfg.quickPromptsEn;
  const title = lang === 'bn' ? cfg.assistantNameBn : cfg.assistantNameEn;

  return (
    <>
      {!open && (
        <div className="fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] md:bottom-4 right-2.5 md:right-20 z-30 flex items-center justify-center">
          <div className="animate-pip-float-bob">
            <div className="relative drop-shadow-[0_12px_20px_rgba(14,165,233,0.18)]">
              <div className="md:hidden">
                <PipRobotCompanion
                  expression="idle"
                  size="xs"
                  autoCycle
                  trackCursor={false}
                  onClick={() => setOpen(true)}
                  ariaLabel={title}
                />
              </div>
              <div className="hidden md:block">
                <PipRobotCompanion
                  expression="idle"
                  size="sm"
                  autoCycle
                  trackCursor
                  onClick={() => setOpen(true)}
                  ariaLabel={title}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-3 sm:right-5 z-50 w-[calc(100vw-24px)] max-w-[360px] h-[470px] max-h-[min(470px,calc(100dvh-10.25rem-env(safe-area-inset-bottom)))] md:max-h-[75vh] rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-7 shrink-0 flex items-center justify-center overflow-visible pointer-events-none">
                <PipRobotCompanion
                  expression="happy"
                  size="xs"
                  autoCycle
                  trackCursor={false}
                  className="scale-[0.58] origin-center"
                  ariaLabel={title}
                />
              </div>
              <span className="text-sm font-bold truncate">{title}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="p-1 opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[var(--dhr-canvas)]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-[var(--dhr-ink)]'
                  }`}
                >
                  {m.text}
                </div>
                {m.products && m.products.length > 0 && (
                  <div className="w-full space-y-1.5">
                    {m.products.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(`/product/${p.slug || p.id}`);
                        }}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] text-left cursor-pointer"
                      >
                        {p.image && (
                          <img
                            src={p.image}
                            alt={p.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">
                            {lang === 'bn' ? p.nameBn : p.nameEn}
                          </div>
                          <div className="text-[11px] font-bold text-[var(--dhr-accent)] tabular-nums">
                            ৳{(p.discountPrice ?? p.price).toLocaleString()}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-xs text-[var(--dhr-muted)] italic">
                {lang === 'bn' ? 'উত্তর তৈরি হচ্ছে...' : 'Finding answers...'}
              </div>
            )}
          </div>

          {quickPrompts.length > 0 && (
            <div className="px-3 py-2 border-t border-[var(--dhr-border)] bg-[var(--dhr-card)] flex gap-1.5 overflow-x-auto">
              {quickPrompts.slice(0, 3).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-[10px] font-semibold hover:border-[var(--dhr-accent)] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-2.5 border-t border-[var(--dhr-border)] bg-[var(--dhr-card)] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={lang === 'bn' ? 'প্রশ্ন লিখুন...' : 'Ask about products or orders...'}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
