import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copyright,
  FileText,
  Flag,
  Lock,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';

export type PolicyType = 'privacy' | 'dmca' | 'safety' | 'terms';

interface PolicyModalProps {
  policy: PolicyType | null;
  onSelectTab?: (tab: PolicyType) => void;
  onSubmitCopyrightReport?: (report: {
    targetRef: string;
    claimType: string;
    claimantName: string;
    claimantEmail: string;
    details: string;
  }) => void;
  onClose: () => void;
}

const POLICY_TABS: { id: PolicyType; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'privacy', label: 'Privacy Policy 🔒', shortLabel: 'Privacy 🔒', icon: <Lock className="w-3.5 h-3.5" /> },
  { id: 'dmca', label: 'Copyright & Fair Use ©️', shortLabel: 'Copyright ©️', icon: <Copyright className="w-3.5 h-3.5" /> },
  { id: 'safety', label: 'Community Guidelines 🛡️', shortLabel: 'Guidelines 🛡️', icon: <Shield className="w-3.5 h-3.5" /> },
  { id: 'terms', label: 'Terms of Service 📄', shortLabel: 'Terms 📄', icon: <FileText className="w-3.5 h-3.5" /> },
];

const POLICY_CONTENT: Record<
  PolicyType,
  {
    title: string;
    badge: string;
    summary: string;
    sections: { heading: string; body: string }[];
  }
> = {
  privacy: {
    title: 'Privacy Policy 🔒',
    badge: 'Your Data Stays Yours · Zero Third-Party Data Sales',
    summary:
      'PlayVibe is designed around strict per-account privacy and on-device data isolation so creators and viewers stay in full control.',
    sections: [
      {
        heading: '1. Strict Account & Device Isolation',
        body: 'All uploaded videos, 9:16 Vibes Shorts, watch history, search history, playlists, and offline downloads remain isolated to your own PlayVibe account and device storage (IndexedDB & LocalStorage). Other users never gain access to your private drafts or personal viewing logs.',
      },
      {
        heading: '2. Zero Personal Data Sold',
        body: 'PlayVibe sells zero personal data, viewing profiles, or email addresses to third-party data brokers or advertisers. Analytics inside PlayVibe Studio 📊 are computed privately for the channel owner only.',
      },
      {
        heading: '3. Full Control to Clear or Delete Anytime',
        body: 'You can delete individual watch history items, clear all search or watch history, remove offline downloads, switch into Incognito Mode 🕵️, or permanently delete your uploaded videos and Shorts at any time with 1 tap.',
      },
      {
        heading: '4. Microphone & Media Gallery Permissions',
        body: 'Microphone permission is requested only when you tap Voice Search 🎙️ or Voice Dictation in comments. Media file access only reads the exact video, audio, or thumbnail files you explicitly select to upload.',
      },
    ],
  },
  dmca: {
    title: 'Copyright & Fair Use Policy ©️',
    badge: 'Original Content Only · 3-Strike Policy',
    summary:
      'PlayVibe respects creators, musicians, filmmakers, and rights holders. Only upload original works or content you have explicit rights or fair-use permission to share.',
    sections: [
      {
        heading: '1. Original & Authorized Content Only',
        body: 'Creators must only upload videos, music tracks, movie clips, thumbnails, and 9:16 Shorts that they originally created or hold written license/permission to distribute. Unauthorized re-uploads of another creator’s work are strictly prohibited.',
      },
      {
        heading: '2. Copyright Notice & 3-Strike Enforcement',
        body: 'Verified unauthorized re-uploads are removed and receive an active Copyright Notice / Strike. Channels accumulating 3 unresolved copyright strikes will have monetization privileges and channel upload access suspended.',
      },
      {
        heading: '3. Fair Use & Creative Remixes',
        body: 'Genuine commentary, criticism, news reporting, education, and transformative remix/parody works may qualify under Fair Use when they add meaningful original context without substituting for the original work.',
      },
    ],
  },
  safety: {
    title: 'Community Guidelines 🛡️',
    badge: '0 Community Flags Required for Monetization Earn 💰',
    summary:
      'Every PlayVibe creator and viewer helps keep our community safe, constructive, and authentic. Clean standing is required to unlock Creator Monetization.',
    sections: [
      {
        heading: '1. Zero Tolerance for Spam, Scams & Misleading Metadata',
        body: 'PlayVibe enforces zero tolerance for automated spam, phishing links, fake giveaways, scam promotions, clickbait misleading thumbnails, or deceptive titles.',
      },
      {
        heading: '2. No Hate Speech, Harassment or Harmful Content',
        body: 'Hate speech, targeted harassment, bullying, explicit sexual content, graphic violence, self-harm encouragement, weapons/arson hazards, and illegal acts are strictly prohibited and removed immediately.',
      },
      {
        heading: '3. How Violations Impact Earn 💰 Monetization',
        body: 'To qualify for and keep PlayVibe Partner Monetization alongside 1,000 Vibers and 2,000 Watch Hours (or 30,000 Shorts Views), your channel must maintain 0 active Community Flags inside the Earn 💰 dashboard.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service 📄',
    badge: '100% Creator Ownership · Transparent Monetization',
    summary:
      'By using PlayVibe, uploading content, or joining the Creator Monetization program, you agree to these clear and fair platform terms.',
    sections: [
      {
        heading: '1. Creators Retain 100% Ownership',
        body: 'You retain 100% copyright and intellectual property ownership of your original uploaded videos, Shorts, thumbnails, and audio tracks. Uploading to PlayVibe grants PlayVibe only the limited license required to stream, cache offline when requested by viewers, and display your public content on the platform.',
      },
      {
        heading: '2. Creator Monetization Eligibility',
        body: 'Channels become eligible for PlayVibe Monetization Earn 💰 when they reach 1,000 Vibers (subscribers) AND either 2,000 Public Watch Hours OR 30,000 Shorts Views, while maintaining 0 Community Flags and compliance with Copyright & Community Guidelines.',
      },
      {
        heading: '3. Non-Intrusive Ad Revenue Sharing',
        body: 'Eligible creators can track transparent estimated shares from non-intrusive feed and watch banner ads directly inside PlayVibe Studio Earn 💰 once Partner milestones are met.',
      },
      {
        heading: '4. Account & Enforcement',
        body: 'You are responsible for activity under your signed-in account. PlayVibe may remove violating uploads or suspend accounts that breach Terms of Service, Copyright, or Community Guidelines.',
      },
    ],
  },
};

export const PolicyModal: React.FC<PolicyModalProps> = ({
  policy,
  onSelectTab,
  onSubmitCopyrightReport,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PolicyType>(policy || 'privacy');
  const [targetRef, setTargetRef] = useState('');
  const [claimType, setClaimType] = useState('Copyright Infringement ©️');
  const [claimantName, setClaimantName] = useState('');
  const [claimantEmail, setClaimantEmail] = useState('');
  const [details, setDetails] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [reportError, setReportError] = useState('');
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (policy) {
      setActiveTab(policy);
      setSubmittedTicketId(null);
      setReportError('');
    }
  }, [policy]);

  if (!policy) return null;

  const doc = POLICY_CONTENT[activeTab];

  const handleTabSwitch = (tab: PolicyType) => {
    setActiveTab(tab);
    onSelectTab?.(tab);
    setReportError('');
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReportError('');
    if (!targetRef.trim() || !claimantName.trim() || !details.trim()) {
      setReportError('Please enter the video link/title, your name, and report details.');
      return;
    }
    if (!confirmed) {
      setReportError('Please confirm your good-faith accuracy declaration before submitting.');
      return;
    }
    const ticketId = `PV-${Date.now().toString().slice(-6)}`;
    try {
      const existing = JSON.parse(localStorage.getItem('playvibe_policy_reports') || '[]') as unknown[];
      localStorage.setItem(
        'playvibe_policy_reports',
        JSON.stringify([
          {
            ticketId,
            targetRef: targetRef.trim(),
            claimType,
            claimantName: claimantName.trim(),
            claimantEmail: claimantEmail.trim(),
            details: details.trim(),
            submittedAt: new Date().toISOString(),
          },
          ...existing.slice(0, 24),
        ])
      );
    } catch {
      // ignore storage failure
    }
    onSubmitCopyrightReport?.({
      targetRef: targetRef.trim(),
      claimType,
      claimantName: claimantName.trim(),
      claimantEmail: claimantEmail.trim(),
      details: details.trim(),
    });
    setSubmittedTicketId(ticketId);
    setTargetRef('');
    setDetails('');
    setConfirmed(false);
  };

  return (
    <div
      className="fixed inset-0 z-[10050] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-[#0D1021] border border-[#00D2FF]/35 text-white flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-[#151932] gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-2.5 rounded-full bg-[#0D1021] border border-cyan-500/35 text-xs font-extrabold text-white flex items-center gap-1 hover:border-[#00D2FF] shrink-0"
              aria-label="Back from Policies"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span>Back</span>
            </button>
            <div className="w-8 h-8 rounded-xl pv-gradient-bg flex items-center justify-center shrink-0 shadow-md shadow-cyan-500/25">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">PlayVibe Legal &amp; Safety Center 📜</h2>
              <p className="text-[11px] text-[#00D2FF] truncate">
                Privacy · Copyright &amp; Fair Use · Guidelines · Terms
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 shrink-0"
            aria-label="Close Legal & Policy Center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Policy Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/10 bg-[#151932]/70 overflow-x-auto no-scrollbar shrink-0">
          {POLICY_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabSwitch(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 transition-all shrink-0 ${
                  active
                    ? 'bg-[#00D2FF] text-[#0D1021] shadow-md shadow-cyan-500/25'
                    : 'bg-[#0D1021] text-slate-300 border border-white/10 hover:border-[#00D2FF]/45'
                }`}
              >
                {t.icon}
                <span>{t.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">
          <div className="rounded-2xl bg-[#151932] border border-[#00D2FF]/30 p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-white">{doc.title}</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#00D2FF]/15 border border-[#00D2FF]/40 text-[10px] font-bold text-[#00D2FF]">
                {doc.badge}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{doc.summary}</p>
          </div>

          <div className="space-y-3">
            {doc.sections.map((sec) => (
              <div
                key={sec.heading}
                className="rounded-2xl bg-[#151932]/80 border border-white/10 p-3.5 space-y-1.5"
              >
                <h4 className="text-xs sm:text-sm font-extrabold text-[#00D2FF]">{sec.heading}</h4>
                <p className="text-xs leading-relaxed text-slate-200">{sec.body}</p>
              </div>
            ))}
          </div>

          {/* Interactive Copyright / Content Report 🚩 Form inside Copyright & Fair Use Tab */}
          {activeTab === 'dmca' && (
            <div className="rounded-2xl bg-[#151932] border border-pink-500/35 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-rose-400 shrink-0" />
                <h4 className="text-sm font-extrabold text-white">Submit Copyright / Content Report 🚩</h4>
              </div>

              {submittedTicketId ? (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/45 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Report Submitted · Ticket #{submittedTicketId}</span>
                  </div>
                  <p className="text-xs text-slate-200">
                    PlayVibe Trust &amp; Copyright Review has logged your report for swift inspection.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedTicketId(null)}
                    className="text-xs font-bold text-[#00D2FF] hover:underline pt-1"
                  >
                    Submit another report
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={targetRef}
                      onChange={(e) => setTargetRef(e.target.value)}
                      placeholder="Video / Short URL, ID, or exact title *"
                      className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
                    />
                    <select
                      value={claimType}
                      onChange={(e) => setClaimType(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/15 text-white focus:outline-none focus:border-[#00D2FF]"
                    >
                      <option value="Copyright Infringement ©️">Copyright Infringement ©️</option>
                      <option value="Unauthorized Re-upload">Unauthorized Re-upload</option>
                      <option value="Audio / Music Claim">Audio / Music Claim</option>
                      <option value="Community Guideline Violation 🚩">Community Guideline Violation 🚩</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={claimantName}
                      onChange={(e) => setClaimantName(e.target.value)}
                      placeholder="Your Name / Rights Holder *"
                      className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
                    />
                    <input
                      type="email"
                      value={claimantEmail}
                      onChange={(e) => setClaimantEmail(e.target.value)}
                      placeholder="Contact Email (optional)"
                      className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
                    />
                  </div>

                  <textarea
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Describe the original work or why this upload infringes copyright / policies *"
                    className="w-full p-3 rounded-xl bg-[#0D1021] border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
                  />

                  <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 accent-[#00D2FF]"
                    />
                    <span>
                      I confirm in good faith that the information in this Copyright / Content Report is accurate and I am authorized to submit it.
                    </span>
                  </label>

                  {reportError && (
                    <div className="flex items-center gap-1.5 text-rose-400 text-[11px] font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{reportError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl bg-gradient-to-r from-[#FF3D00] via-[#EC4899] to-[#8B5CF6] text-white font-extrabold flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Flag className="w-4 h-4" />
                    <span>Submit Copyright / Content Report 🚩</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
