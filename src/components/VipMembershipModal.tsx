import React, { useState } from 'react';
import { BadgeCheck, CheckCircle2, Crown, ShieldCheck, Sparkles, X, Zap } from 'lucide-react';
import { SmartImage } from './SmartImage';

interface VipMembershipModalProps {
  open: boolean;
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelVerified?: boolean;
  isVipMember: boolean;
  onJoinOrLeaveVip: () => void;
  onClose: () => void;
}

const VIP_TIERS = [
  {
    id: 'silver',
    name: 'Silver VIP',
    price: '₹89/mo',
    perks: 'VIP Crown Badge 👑 + Ad-Free PlayVibe Feed',
  },
  {
    id: 'gold',
    name: 'Gold VIP',
    price: '₹199/mo',
    perks: 'All Silver Perks + Members-Only Vibe Circle & Priority Chat',
  },
];

export const VipMembershipModal: React.FC<VipMembershipModalProps> = ({
  open,
  channelName,
  channelHandle,
  channelAvatar,
  channelVerified = false,
  isVipMember,
  onJoinOrLeaveVip,
  onClose,
}) => {
  const [selectedTier, setSelectedTier] = useState<'silver' | 'gold'>('silver');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#151932] border border-amber-400/40 text-[#0F0F0F] dark:text-white p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] dark:border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow">
              <Crown className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold">Creator VIP Membership</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Includes Ad-Free PlayVibe experience
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Close VIP Membership"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10">
          <SmartImage
            src={channelAvatar}
            alt={channelName}
            className="w-11 h-11 rounded-full object-cover ring-2 ring-amber-400/70 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold flex items-center gap-1 truncate">
              <span className="truncate">{channelName}</span>
              {channelVerified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{channelHandle}</p>
          </div>
          {isVipMember && (
            <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-[10px] font-extrabold text-amber-600 dark:text-amber-300 shrink-0">
              VIP Active 👑
            </span>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            VIP Member Benefits
          </p>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Ad-Free Mode unlocked — hides Sponsored banners automatically</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Exclusive VIP Crown badge beside your name &amp; comments</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Sparkles className="w-4 h-4 text-[#00D2FF] shrink-0" />
              <span>Priority access to Vibe Circle posts &amp; Live Premieres</span>
            </div>
          </div>
        </div>

        {!isVipMember && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {VIP_TIERS.map((tier) => {
              const active = selectedTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTier(tier.id as 'silver' | 'gold')}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 shadow-sm'
                      : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">{tier.name}</span>
                    <span className="text-xs font-extrabold text-amber-600 dark:text-amber-300">
                      {tier.price}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {tier.perks}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onJoinOrLeaveVip();
            onClose();
          }}
          className={`w-full h-11 rounded-full font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition-all ${
            isVipMember
              ? 'bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-slate-200 hover:bg-rose-500/15 hover:text-rose-500'
              : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white'
          }`}
        >
          {isVipMember ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Cancel VIP Membership</span>
            </>
          ) : (
            <>
              <Zap className="w-4 h-4 fill-white" />
              <span>Join VIP ({selectedTier === 'gold' ? '₹199/mo' : '₹89/mo'}) 👑</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
