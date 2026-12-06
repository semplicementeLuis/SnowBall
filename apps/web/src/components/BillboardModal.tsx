import { isSafeHttpsUrl, type BillboardSlot } from '@snowglobe/shared';
import { useEffect, useState } from 'react';
import { CloseIcon } from './FestiveOrnaments';
import { FestiveCard } from './FestiveUI';

export function BillboardModal({
  open,
  onClose,
  initialSlots,
}: {
  open: boolean;
  onClose: () => void;
  initialSlots?: BillboardSlot[];
}) {
  const [slots, setSlots] = useState<BillboardSlot[]>(initialSlots ?? []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialSlots && initialSlots.length > 0) {
      setSlots(initialSlots);
    }
  }, [initialSlots]);

  const stripeLink = (import.meta.env.VITE_STRIPE_BILLBOARD_LINK ?? '').trim();
  const hasValidStripeLink = stripeLink.length > 0 && isSafeHttpsUrl(stripeLink);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const controller = new AbortController();

    fetch('/api/billboards', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { slots?: BillboardSlot[] } | null) => {
        if (data?.slots) {
          setSlots(data.slots);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      controller.abort();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#091329]/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
        <FestiveCard hollyPosition="left">
          <div className="px-6 pb-6 pt-2">
            {/* Header */}
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#381E11]">
                  Village Billboards
                </h2>
                <p className="mt-0.5 text-xs font-bold text-[#7C4E32]">
                  6 festive sponsor spots visible live across every snowglobe.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close billboard modal"
                className="toy-gloss flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#5C331C] bg-[#F5E6CF] text-[#4A2511] shadow-[0_3px_0_#5C331C] transition hover:bg-[#FFE6A3] active:translate-y-[2px] active:shadow-[0_1px_0_#5C331C]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            {/* Ticket Pricing */}
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border-2 border-dashed border-[#8C5A3C] bg-[#F5E6CF] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                  24h Spotlight
                </div>
                <div className="font-display mt-0.5 text-xl font-bold text-[#B45309]">$19</div>
              </div>
              <div className="relative rounded-2xl border-2 border-dashed border-[#B45309] bg-[#FFE6A3] p-3">
                <span className="absolute -top-2.5 right-3 rounded-full border border-[#8A1616] bg-[#D62828] px-2 py-0.5 text-[10px] font-extrabold text-[#FFF9F0] shadow-[0_2px_0_#7A1414]">
                  Best Value
                </span>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                  72h Takeover
                </div>
                <div className="font-display mt-0.5 text-xl font-bold text-[#8C5308]">$45</div>
              </div>
            </div>

            {/* 6 Billboard Slots */}
            {loading ? (
              <div className="py-8 text-center text-xs font-bold text-[#7C4E32]">
                Loading slots...
              </div>
            ) : (
              <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {slots.map((slot) => {
                  const isActive = slot.status === 'active';
                  const safeUrl =
                    slot.targetUrl && isSafeHttpsUrl(slot.targetUrl) ? slot.targetUrl : null;
                  return (
                    <div
                      key={slot.slotId}
                      className={`flex items-center justify-between rounded-2xl border-2 p-3 shadow-[0_3px_0_rgba(92,51,28,0.16)] ${
                        isActive
                          ? 'border-[#B45309] bg-[#FFF2D1]'
                          : 'border-[#1F7A4C]/70 bg-[#F4FBF6]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-xs font-bold text-[#381E11]">
                            Slot #{slot.slotId}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              isActive
                                ? 'bg-[#F5B82E] text-[#381E11]'
                                : 'bg-[#1F7A4C] text-[#FFF9F0]'
                            }`}
                          >
                            {isActive ? 'Sponsor' : 'Available'}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-xs font-bold text-[#6E4226]">
                          {isActive ? slot.title || 'Sponsored Spot' : 'Open festive spot'}
                        </div>
                        {isActive && slot.tagline && (
                          <div className="mt-0.5 truncate text-[11px] font-semibold text-[#8C5A3C]">
                            {slot.tagline}
                          </div>
                        )}
                      </div>
                      {isActive && safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="toy-gloss shrink-0 rounded-xl border-2 border-[#5C331C] bg-[#F5E6CF] px-2.5 py-1 text-[11px] font-extrabold text-[#381E11] shadow-[0_2px_0_#5C331C] transition hover:bg-[#FFE6A3]"
                        >
                          Visit
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Booking CTA */}
            {hasValidStripeLink ? (
              <a
                href={stripeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-display toy-gloss block w-full rounded-2xl border-2 border-[#8C5308] bg-[#F5B82E] py-3 text-center text-base font-bold tracking-wide text-[#381E11] shadow-[0_4px_0_#7A4605] transition hover:bg-[#FFC745] active:translate-y-[2px] active:shadow-[0_2px_0_#7A4605]"
              >
                Book a Slot →
              </a>
            ) : (
              <div className="rounded-2xl border-2 border-[#D9BC96] bg-[#F5E6CF] p-3 text-center text-xs font-bold text-[#7C4E32]">
                Sponsor bookings are opening soon.
              </div>
            )}
          </div>
        </FestiveCard>
      </div>
    </div>
  );
}
