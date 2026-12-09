import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BookOpen,
  CheckCircle2,
  Coins,
  Copyright,
  FileText,
  Flag,
  Lock,
  Scale,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  APP_GUIDE_LANGUAGES,
  APP_GUIDE_TRANSLATIONS,
  GuideLangCode,
} from '../data/appGuide';

export type PolicyType =
  | 'guide'
  | 'monetization'
  | 'dmca'
  | 'prohibited'
  | 'disclaimer'
  | 'privacy'
  | 'safety'
  | 'terms';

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
  { id: 'guide', label: 'How PlayVibe Works', shortLabel: 'App Guide', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'monetization', label: 'Monetization Criteria', shortLabel: 'Monetization', icon: <Coins className="w-3.5 h-3.5" /> },
  { id: 'dmca', label: 'Copyright & Fair Use', shortLabel: 'Copyright', icon: <Copyright className="w-3.5 h-3.5" /> },
  { id: 'prohibited', label: 'Prohibited Content', shortLabel: 'Banned Rules', icon: <Ban className="w-3.5 h-3.5" /> },
  { id: 'disclaimer', label: 'Legal Disclaimer', shortLabel: 'Disclaimer', icon: <Scale className="w-3.5 h-3.5" /> },
  { id: 'privacy', label: 'Privacy Policy', shortLabel: 'Privacy', icon: <Lock className="w-3.5 h-3.5" /> },
  { id: 'safety', label: 'Community Guidelines', shortLabel: 'Guidelines', icon: <Shield className="w-3.5 h-3.5" /> },
  { id: 'terms', label: 'Terms of Service', shortLabel: 'Terms', icon: <FileText className="w-3.5 h-3.5" /> },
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
  guide: {
    title: 'How PlayVibe Works (Complete Guide)',
    badge: '8 Languages · PlayVibe Media Technologies',
    summary:
      'Complete multi-language handbook covering account privacy isolation, PlayVibeMediaVault Turbo Upload, [ Video | Audio ] mode, Smart Sound Booster, and Partner milestones.',
    sections: [],
  },
  monetization: {
    title: 'Monetization Eligibility Criteria (PlayVibe Partner Program)',
    badge: 'Tier 1: 100 Vibers (Vibe Boost ⚡) · Tier 2: 500 Vibers + 1,000 Watch Hours or 50K Vibes Views',
    summary:
      'PlayVibe creators unlock monetization in two creator-friendly milestone tiers—starting with Vibe Boost ⚡ fan support at 100 Vibers, followed by full Partner Ad Revenue sharing at 500 Vibers.',
    sections: [
      {
        heading: 'Tier 1: Vibe Boost ⚡ — 100 Vibers',
        body: 'Unlock Vibe Boost ⚡ fan support (Mini Spark ₹19, Super Vibe ₹49, Mega Boost ₹99, Royal Legend ₹199) automatically as soon as your channel reaches 100 Vibers (Subscribers) with 0 active strikes.',
      },
      {
        heading: 'Tier 2: Partner Monetization — 500 Vibers + 1,000 Watch Hours or 50K Vibes Views',
        body: 'Reach at least 500 Vibers (Subscribers) AND meet either 1,000 valid public watch hours in the last 12 months OR 50,000 (50K) valid public Vibes (Shorts) views in the last 90 days to unlock full Partner Ad Revenue sharing.',
      },
      {
        heading: '3. Zero Active Community or Copyright Strikes',
        body: 'Your channel must maintain 0 active Community Guidelines strikes and 0 unresolved Copyright strikes across both Tier 1 and Tier 2 Partner status.',
      },
      {
        heading: '4. 2-Step Verification & Original Creator Compliance',
        body: '2-Step Account Verification must be enabled on your Google account. Only authentic, original creator content qualifies—reused, scraped, or unoriginal spam uploads are ineligible.',
      },
    ],
  },
  dmca: {
    title: 'Copyright & Fair Use Policy',
    badge: 'Original & Licensed Works Only · 3-Strike Policy',
    summary:
      'PlayVibe respects creators, musicians, filmmakers, and rights holders. Upload only content you created yourself or hold legal rights or written permission to distribute.',
    sections: [
      {
        heading: '1. Upload Only Original or Licensed Content',
        body: 'Creators must only upload videos, music tracks, movie clips, thumbnails, and 9:16 Vibes Shorts that they originally created or hold a valid commercial license or written permission to use.',
      },
      {
        heading: '2. Zero Unauthorized Re-Uploads',
        body: 'Unauthorized re-uploads of movies, TV shows, full copyrighted songs, sports broadcasts, or other creators’ videos are strictly prohibited and subject to immediate removal.',
      },
      {
        heading: '3. 3-Strike Copyright Enforcement & Content ID Claims',
        body: 'Automated Content ID matching and verified takedown notices may mute, block, or remove infringing content. Channels receiving 3 active copyright strikes will have monetization suspended and uploads disabled.',
      },
      {
        heading: '4. Fair Use & Transformative Works',
        body: 'Genuine commentary, criticism, news reporting, education, and transformative remix/parody works may qualify under Fair Use when adding significant original context without substituting for the original work.',
      },
    ],
  },
  prohibited: {
    title: 'Prohibited & Illegal Content Rules',
    badge: 'Strictly Banned Uploads · Zero Tolerance',
    summary:
      'To protect viewers, creators, and minors, the following categories are strictly banned from being uploaded, streamed, or shared anywhere on PlayVibe.',
    sections: [
      {
        heading: '1. Pirated Movies, Songs & Unlicensed Videos',
        body: 'Uploading pirated full movies, web series, copyrighted music tracks, paid streams, or other creators’ videos without explicit rights or license is strictly prohibited.',
      },
      {
        heading: '2. Hate Speech, Harassment, Bullying & Threats',
        body: 'Content promoting hatred, discrimination, violence, targeted harassment, doxxing, cyberbullying, or threats against individuals or protected groups is banned.',
      },
      {
        heading: '3. Nudity, Sexually Explicit Content & Child Exploitation',
        body: 'Pornography, sexually explicit footage, non-consensual intimate imagery, and any form of child sexual abuse or exploitation result in immediate permanent termination and reporting to authorities.',
      },
      {
        heading: '4. Extreme Violence, Gore, Self-Harm & Dangerous Acts',
        body: 'Graphic violence, gore, animal cruelty, suicide or self-harm encouragement, weapons manufacturing, and dangerous/illegal challenges are strictly forbidden.',
      },
      {
        heading: '5. Scams, Phishing, Malware, Spam & Impersonation',
        body: 'Deceptive financial scams, phishing URLs, malware downloads, misleading engagement spam, and impersonating another person, creator, or brand are banned.',
      },
    ],
  },
  disclaimer: {
    title: 'Platform Legal Disclaimer',
    badge: 'User-Generated Content Intermediary · IT Rules Compliance',
    summary:
      'Important legal notice governing user-uploaded Videos, Vibes Shorts, comments, and community activity hosted on PlayVibe.',
    sections: [
      {
        heading: '1. User-Generated Content Views',
        body: 'Videos, 9:16 Vibes Shorts, Vibe Circle posts, audio tracks, and comments reflect solely the views and opinions of their respective creators and uploaders, not those of PlayVibe.',
      },
      {
        heading: '2. Intermediary Platform Status',
        body: 'PlayVibe operates strictly as a user-generated video sharing intermediary platform and does not endorse, verify, or assume liability for third-party creator uploads.',
      },
      {
        heading: '3. Copyright Takedown & Safety Compliance',
        body: 'PlayVibe respects intellectual property rights, honors verified copyright takedown requests promptly, and enforces strict community safety and Indian IT compliance guidelines (Information Technology Intermediary Guidelines).',
      },
      {
        heading: '4. Reporting Violations',
        body: 'Rightsholders and viewers can report copyright infringement, illegal uploads, or safety violations anytime through our Legal & Copyright Report form or in-player Report button.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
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
        body: 'PlayVibe sells zero personal data, viewing profiles, or email addresses to third-party data brokers or advertisers. Analytics inside Creator Studio are computed privately for the channel owner only.',
      },
      {
        heading: '3. Full Control to Clear or Delete Anytime',
        body: 'You can delete individual watch history items, clear all search or watch history, remove offline downloads, switch into Incognito Mode, or permanently delete your uploaded videos and Shorts at any time with 1 tap.',
      },
      {
        heading: '4. Microphone & Media Gallery Permissions',
        body: 'Microphone permission is requested only when you tap Voice Search or Voice Dictation in comments. Media file access only reads the exact video, audio, or thumbnail files you explicitly select to upload.',
      },
    ],
  },
  safety: {
    title: 'Community Guidelines',
    badge: '0 Active Strikes Required for Monetization',
    summary:
      'Every PlayVibe creator and viewer helps keep our community safe, constructive, and authentic. Clean standing is required to unlock Creator Monetization.',
    sections: [
      {
        heading: '1. Zero Tolerance for Spam, Scams & Misleading Metadata',
        body: 'PlayVibe enforces zero tolerance for automated spam, phishing links, fake giveaways, scam promotions, clickbait misleading thumbnails, or deceptive titles.',
      },
      {
        heading: '2. No Hate Speech, Harassment or Harmful Content',
        body: 'Hate speech, targeted harassment, bullying, explicit sexual content, graphic violence, self-harm encouragement, weapons hazards, and illegal acts are strictly prohibited and removed immediately.',
      },
      {
        heading: '3. How Violations Impact Partner Monetization',
        body: 'To qualify for Tier 1 Vibe Boost ⚡ (100 Vibers) and Tier 2 Partner Monetization (500 Vibers + 1,000 valid public watch hours or 50K valid public Vibes views), your channel must maintain 0 active Community Guidelines or Copyright strikes.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    badge: '100% Creator Ownership · Transparent Partner Terms',
    summary:
      'By using PlayVibe, uploading content, or joining the PlayVibe Partner Program, you agree to these clear and fair platform terms.',
    sections: [
      {
        heading: '1. Creators Retain 100% Ownership',
        body: 'You retain 100% copyright and intellectual property ownership of your original uploaded videos, Shorts, thumbnails, and audio tracks. Uploading to PlayVibe grants PlayVibe only the limited license required to stream, cache offline when requested by viewers, and display your public content on the platform.',
      },
      {
        heading: '2. Creator Monetization Eligibility (PlayVibe Partner Program)',
        body: 'Tier 1 Vibe Boost ⚡ unlocks at 100 Vibers. Tier 2 Partner Ad Revenue unlocks at 500 Vibers (subscribers) AND either 1,000 valid public watch hours in the last 12 months OR 50,000 (50K) valid public Vibes views in the last 90 days, with 0 active strikes and 2-Step Verification enabled.',
      },
      {
        heading: '3. Non-Intrusive Ad Revenue Sharing',
        body: 'Eligible creators can track transparent estimated shares from non-intrusive feed and watch banner ads directly inside Creator Studio once Partner milestones are met.',
      },
      {
        heading: '4. Account & Enforcement',
        body: 'You are responsible for activity under your signed-in account. PlayVibe may remove violating uploads or suspend accounts that breach Terms of Service, Copyright, Prohibited Content Rules, or Community Guidelines.',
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
  const [activeTab, setActiveTab] = useState<PolicyType>(policy || 'monetization');
  const [guideLang, setGuideLang] = useState<GuideLangCode>('English');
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

  const doc = POLICY_CONTENT[activeTab] || POLICY_CONTENT.monetization;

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
      const parsed: unknown = JSON.parse(localStorage.getItem('playvibe_policy_reports') || '[]');
      const existing = Array.isArray(parsed) ? parsed : [];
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
              <h2 className="text-sm sm:text-base font-extrabold truncate">PlayVibe Media Technologies · Legal &amp; Guide 📜</h2>
              <p className="text-[11px] text-[#00D2FF] truncate">
                App Guide · Monetization · Copyright · Privacy · Terms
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

          {activeTab === 'guide' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {APP_GUIDE_LANGUAGES.map((lang) => {
                  const isSel = guideLang === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setGuideLang(lang)}
                      className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                        isSel
                          ? 'bg-[#00D2FF] border-[#00D2FF] text-[#0D1021]'
                          : 'bg-[#151932] border-white/15 text-slate-200 hover:border-[#00D2FF]'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {APP_GUIDE_TRANSLATIONS[guideLang].sections.map((sec) => (
                  <div
                    key={sec.title}
                    className="rounded-2xl bg-[#151932]/85 border border-white/10 p-3.5 space-y-1.5"
                  >
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#00D2FF]">{sec.title}</h4>
                    <p className="text-xs leading-relaxed text-slate-200">{sec.body}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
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
          )}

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

          <p className="text-[11px] text-slate-400 text-center pt-2">
            © 2026–2027 PlayVibe Media Technologies. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};
