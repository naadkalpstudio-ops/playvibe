export type GuideLangCode =
  | 'English'
  | 'हिन्दी'
  | 'ଓଡ଼ିଆ'
  | 'ಕನ್ನಡ'
  | 'தமிழ்'
  | 'తెలుగు'
  | 'বাংলা'
  | 'मराठी';

export interface GuideSection {
  title: string;
  body: string;
}

export interface GuideTranslation {
  code: GuideLangCode;
  nativeLabel: string;
  heading: string;
  subheading: string;
  sections: GuideSection[];
}

export const APP_GUIDE_LANGUAGES: GuideLangCode[] = [
  'English',
  'हिन्दी',
  'ଓଡ଼ିଆ',
  'ಕನ್ನಡ',
  'தமிழ்',
  'తెలుగు',
  'বাংলা',
  'मराठी',
];

export const APP_GUIDE_TRANSLATIONS: Record<GuideLangCode, GuideTranslation> = {
  English: {
    code: 'English',
    nativeLabel: 'English',
    heading: 'How PlayVibe Works (Complete Guide)',
    subheading: 'Official guide by PlayVibe Media Technologies',
    sections: [
      {
        title: '1. Account & Gmail Privacy Setup',
        body: 'Sign in cleanly with Google Gmail. Each Gmail account maintains strictly isolated watch history, playlists, saved drafts, offline downloads, and Creator Studio revenue—never mixed with or visible to other users.',
      },
      {
        title: '2. High-Speed Large-File Turbo Upload',
        body: 'Upload full-length movies, HD songs, and vlogs up to multi-GB sizes using PlayVibeMediaVault direct binary storage with live MB/s speed tracking and automatic H:MM:SS duration detection.',
      },
      {
        title: '3. Video / Audio Mode & Smart Sound Booster',
        body: 'Switch seamlessly between [ Video | 🎧 Audio ] inside the player without pausing playback. Smart Sound Booster defaults to 1.4x (+35% Auto-Boost) with safe anti-clipping protection across 1x, 1.4x, and 2.0x.',
      },
      {
        title: '4. Monetization & Vibe Boost ⚡ Milestones',
        body: 'Tier 1 Vibe Boost ⚡ fan tips unlock automatically at 100 Vibers. Tier 2 Partner Ad Revenue unlocks at 500 Vibers + 1,000 valid public Watch Hours (12 months) or 50,000 Vibes Views (90 days).',
      },
    ],
  },
  'हिन्दी': {
    code: 'हिन्दी',
    nativeLabel: 'हिन्दी',
    heading: 'PlayVibe कैसे काम करता है (संपूर्ण गाइड)',
    subheading: 'PlayVibe Media Technologies की आधिकारिक गाइड',
    sections: [
      {
        title: '1. अकाउंट और Gmail गोपनीयता सुरक्षा',
        body: 'अपने Google Gmail से साइन इन करें। प्रत्येक Gmail अकाउंट का वॉच हिस्ट्री, प्लेलिस्ट, अपलोड, ड्राफ्ट और क्रिएटर कमाई पूरी तरह अलग और सुरक्षित रहती है।',
      },
      {
        title: '2. हाई-स्पीड बड़ी फ़ाइल टर्बो अपलोड',
        body: 'PlayVibeMediaVault बाइनरी इंजन से बिना क्रैश हुए बड़ी फिल्में, गाने और HD वीडियो तेज़ी से अपलोड करें, लाइव MB/s गति और अपने-आप समय (H:MM:SS) जांच के साथ।',
      },
      {
        title: '3. Video / Audio स्विच और स्मार्ट साउंड बूस्टर',
        body: 'प्लेयर में बिना रुके [ Video | 🎧 Audio ] मोड बदलें। स्मार्ट साउंड बूस्टर 1x, 1.4x (+35% ऑटो-बूस्ट) और 2.0x साफ़ आवाज़ देता है।',
      },
      {
        title: '4. मोनेटाइजेशन और Vibe Boost ⚡ नियम',
        body: '100 Vibers पर Vibe Boost ⚡ फैन सपोर्ट अनलॉक होता है। 500 Vibers + 1,000 वॉच आवर्स या 50,000 Vibes व्यूज़ पर पार्टनर कमाई शुरू होती है।',
      },
    ],
  },
  'ଓଡ଼ିଆ': {
    code: 'ଓଡ଼ିଆ',
    nativeLabel: 'ଓଡ଼ିଆ',
    heading: 'PlayVibe କିପରି କାମ କରେ (ସମ୍ପୂର୍ଣ୍ଣ ଗାଇଡ୍)',
    subheading: 'PlayVibe Media Technologies ର ଅଫିସିଆଲ୍ ଗାଇଡ୍',
    sections: [
      {
        title: '1. ଆକାଉଣ୍ଟ ଏବଂ Gmail ପ୍ରାଇଭେସି ସୁରକ୍ଷା',
        body: 'ନିଜ Google Gmail ରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ। ପ୍ରତ୍ୟେକ Gmail ଆକାଉଣ୍ଟର ୱାଚ୍ ହିଷ୍ଟ୍ରି, ପ୍ଲେଲିଷ୍ଟ, ଅପଲୋଡ୍ ଏବଂ ଆୟ ସମ୍ପୂର୍ଣ୍ଣ ଅଲଗା ଓ ସୁରକ୍ଷିତ ରହେ।',
      },
      {
        title: '2. ହାଇ-ସ୍ପିଡ୍ ବଡ଼ ଫାଇଲ୍ ଟର୍ବୋ ଅପଲୋଡ୍',
        body: 'PlayVibeMediaVault ମାଧ୍ୟମରେ ବଡ଼ ଫିଲ୍ମ, ଗୀତ ଓ HD ଭିଡିଓ ଅତି ଶୀଘ୍ର ଅପଲୋଡ୍ କରନ୍ତୁ, ଲାଇଭ୍ MB/s ସ୍ପିଡ୍ ଓ ସଠିକ୍ ସମୟ (H:MM:SS) ସହିତ।',
      },
      {
        title: '3. Video / Audio ମୋଡ୍ ଏବଂ ସ୍ମାର୍ଟ ସାଉଣ୍ଡ ବୁଷ୍ଟର୍',
        body: 'ପ୍ଲେୟାର ଭିତରେ ଗୀତ କିମ୍ବା ଭିଡିଓ ନ ଅଟକାଇ [ Video | 🎧 Audio ] କୁ ବଦଳାନ୍ତୁ। 1x, 1.4x (+35%) ଓ 2.0x ସ୍ମାର୍ଟ ସାଉଣ୍ଡ ବୁଷ୍ଟର୍ ବ୍ୟବହାର କରନ୍ତୁ।',
      },
      {
        title: '4. ମନିଟାଇଜେସନ୍ ଏବଂ Vibe Boost ⚡ ଲକ୍ଷ୍ୟ',
        body: '100 Vibers ରେ Vibe Boost ⚡ ଫ୍ୟାନ୍ ସପୋର୍ଟ ଖୋଲିଯାଏ। 500 Vibers + 1,000 ୱାଚ୍ ଘଣ୍ଟା କିମ୍ବା 50,000 Vibes ଭ୍ୟୁଜ୍ ରେ ପାର୍ଟନର୍ ଆୟ ମିଳେ।',
      },
    ],
  },
  'ಕನ್ನಡ': {
    code: 'ಕನ್ನಡ',
    nativeLabel: 'ಕನ್ನಡ',
    heading: 'PlayVibe ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ (ಸಂಪೂರ್ಣ ಮಾರ್ಗದರ್ಶಿ)',
    subheading: 'PlayVibe Media Technologies ಅಧಿಕೃತ ಮಾರ್ಗದರ್ಶಿ',
    sections: [
      {
        title: '1. ಖಾತೆ ಮತ್ತು Gmail ಗೌಪ್ಯತೆ ರಕ್ಷಣೆ',
        body: 'ನಿಮ್ಮ Google Gmail ನೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ. ಪ್ರತಿ Gmail ಖಾತೆಯ ವಾಚ್ ಹಿಸ್ಟರಿ, ಪ್ಲೇಲಿಸ್ಟ್, ಅಪ್‌ಲೋಡ್‌ಗಳು ಮತ್ತು ಆದಾಯ ಸಂಪೂರ್ಣವಾಗಿ ಪ್ರತ್ಯೇಕವಾಗಿರುತ್ತವೆ.',
      },
      {
        title: '2. ವೇಗದ ದೊಡ್ಡ ಫೈಲ್ ಟರ್ಬೊ ಅಪ್‌ಲೋಡ್',
        body: 'PlayVibeMediaVault ಮೂಲಕ ಪೂರ್ಣ ಚಲನಚಿತ್ರಗಳು, ಹಾಡುಗಳು ಮತ್ತು HD ವೀಡಿಯೊಗಳನ್ನು ಲೈವ್ MB/s ವೇಗ ಮತ್ತು ಸ್ವಯಂಚಾಲಿತ ಅವಧಿಯೊಂದಿಗೆ ವೇಗವಾಗಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
      },
      {
        title: '3. Video / Audio ಮೋಡ್ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ಸೌಂಡ್ ಬೂಸ್ಟರ್',
        body: 'ಪ್ಲೇಬ್ಯಾಕ್ ನಿಲ್ಲಿಸದೆ [ Video | 🎧 Audio ] ನಡುವೆ ಬದಲಿಸಿ. 1x, 1.4x (+35% ಆಟೋ-ಬೂಸ್ಟ್) ಮತ್ತು 2.0x ಸ್ಪಷ್ಟ ಧ್ವನಿಯನ್ನು ಪಡೆಯಿರಿ.',
      },
      {
        title: '4. ಮಾನಿಟೈಸೇಶನ್ ಮತ್ತು Vibe Boost ⚡ ನಿಯಮಗಳು',
        body: '100 Vibers ತಲುಪಿದಾಗ Vibe Boost ⚡ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತದೆ. 500 Vibers + 1,000 ವಾಚ್ ಗಂಟೆಗಳು ಅಥವಾ 50K Vibes ವೀಕ್ಷಣೆಗಳಿಂದ ಪಾಲುದಾರ ಆದಾಯ ಆರಂಭವಾಗುತ್ತದೆ.',
      },
    ],
  },
  'தமிழ்': {
    code: 'தமிழ்',
    nativeLabel: 'தமிழ்',
    heading: 'PlayVibe எவ்வாறு செயல்படுகிறது (முழு வழிகாட்டி)',
    subheading: 'PlayVibe Media Technologies அதிகாரப்பூர்வ வழிகாட்டி',
    sections: [
      {
        title: '1. கணக்கு மற்றும் Gmail தனியுரிமை பாதுகாப்பு',
        body: 'உங்கள் Google Gmail மூலம் உள்நுழையுங்கள். ஒவ்வொரு Gmail கணக்கின் பார்வை வரலாறு, பிளேலிஸ்ட்கள், பதிவேற்றங்கள் மற்றும் வருமானம் தனித்தனியாக பாதுகாக்கப்படும்.',
      },
      {
        title: '2. அதிவேக பெரிய கோப்பு டர்போ பதிவேற்றம்',
        body: 'PlayVibeMediaVault வழியாக முழு திரைப்படங்கள், பாடல்கள் மற்றும் HD வீடியோக்களை நேரடி MB/s வேகம் மற்றும் தானியங்கி நேரக் கணிப்புடன் (H:MM:SS) பதிவேற்றுங்கள்.',
      },
      {
        title: '3. Video / Audio நிலை & ஸ்மார்ட் சவுண்ட் பூஸ்டர்',
        body: 'இசையை நிறுத்தாமல் [ Video | 🎧 Audio ] நிலைக்கு மாறுங்கள். 1x, 1.4x (+35%) மற்றும் 2.0x தெளிவான ஒலியைப் பெறுங்கள்.',
      },
      {
        title: '4. வருமானம் மற்றும் Vibe Boost ⚡ விதிகள்',
        body: '100 Vibers-இல் Vibe Boost ⚡ திறக்கப்படும். 500 Vibers + 1,000 பார்வை மணிநேரம் அல்லது 50K Vibes பார்வைகளில் பார்ட்னர் வருமானம் தொடங்கும்.',
      },
    ],
  },
  'తెలుగు': {
    code: 'తెలుగు',
    nativeLabel: 'తెలుగు',
    heading: 'PlayVibe ఎలా పనిచేస్తుంది (పూర్తి గైడ్)',
    subheading: 'PlayVibe Media Technologies అధికారిక గైడ్',
    sections: [
      {
        title: '1. ఖాతా & Gmail గోప్యత సెటప్',
        body: 'మీ Google Gmail తో సైన్ ఇన్ చేయండి. ప్రతి Gmail ఖాతా వాచ్ హిస్టరీ, ప్లేలిస్ట్‌లు, అప్‌లోడ్‌లు మరియు ఆదాయం పూర్తిగా వేరుగా సురక్షితంగా ఉంటాయి.',
      },
      {
        title: '2. హై-స్పీడ్ లార్జ్-ఫైల్ టర్బో అప్‌లోడ్',
        body: 'PlayVibeMediaVault డైరెక్ట్ బైనరీ స్టోరేజ్‌తో పూర్తి సినిమాలు, పాటలు మరియు HD వీడియోలను లైవ్ MB/s వేగంతో త్వరగా అప్‌లోడ్ చేయండి.',
      },
      {
        title: '3. Video / Audio మోడ్ & స్మార్ట్ సౌండ్ బూస్టర్',
        body: 'ప్లేబ్యాక్ ఆపకుండా [ Video | 🎧 Audio ] మధ్య మారండి. 1x, 1.4x (+35% ఆటో-బూస్ట్), 2.0x క్లియర్ సౌండ్ పొందండి.',
      },
      {
        title: '4. మానిటైజేషన్ & Vibe Boost ⚡ మైలురాళ్ళు',
        body: '100 Vibers వద్ద Vibe Boost ⚡ ఫ్యాన్ సపోర్ట్ అన్‌లాక్ అవుతుంది. 500 Vibers + 1,000 వాచ్ గంటలు లేదా 50K Vibes వ్యూస్ వద్ద పార్ట్‌నర్ ఆదాయం మొదలవుతుంది.',
      },
    ],
  },
  'বাংলা': {
    code: 'বাংলা',
    nativeLabel: 'বাংলা',
    heading: 'PlayVibe কীভাবে কাজ করে (সম্পূর্ণ গাইড)',
    subheading: 'PlayVibe Media Technologies এর অফিসিয়াল গাইড',
    sections: [
      {
        title: '1. অ্যাকাউন্ট ও Gmail গোপনীয়তা সুরক্ষা',
        body: 'আপনার Google Gmail দিয়ে সাইন ইন করুন। প্রতিটি Gmail অ্যাকাউন্টের ওয়াচ হিস্ট্রি, প্লেলিস্ট, আপলোড এবং আয় সম্পূর্ণ আলাদা ও সুরক্ষিত থাকে।',
      },
      {
        title: '2. হাই-স্পিড বড় ফাইল টার্বো আপলোড',
        body: 'PlayVibeMediaVault বাইনারি স্টোরেজের মাধ্যমে পূর্ণ সিনেমা, গান ও HD ভিডিও লাইভ MB/s গতি এবং স্বয়ংক্রিয় সময় (H:MM:SS) সহ দ্রুত আপলোড করুন।',
      },
      {
        title: '3. Video / Audio মোড এবং স্মার্ট সাউন্ড বুস্টার',
        body: 'প্লেব্যাক না থামিয়ে [ Video | 🎧 Audio ] মোডে সুইচ করুন। 1x, 1.4x (+35%) এবং 2.0x পরিষ্কার অডিও উপভোগ করুন।',
      },
      {
        title: '4. মনিটাইজেশন এবং Vibe Boost ⚡ নিয়ম',
        body: '100 Vibers পূর্ণ হলে Vibe Boost ⚡ আনলক হয়। 500 Vibers + 1,000 ওয়াচ ঘণ্টা বা 50K Vibes ভিউতে পার্টনার আয় শুরু হয়।',
      },
    ],
  },
  'मराठी': {
    code: 'मराठी',
    nativeLabel: 'मराठी',
    heading: 'PlayVibe कसे कार्य करते (संपूर्ण मार्गदर्शक)',
    subheading: 'PlayVibe Media Technologies चे अधिकृत मार्गदर्शक',
    sections: [
      {
        title: '1. खाते आणि Gmail गोपनीयता सुरक्षा',
        body: 'तुमच्या Google Gmail ने साइन इन करा. प्रत्येक Gmail खात्याचा वॉच इतिहास, प्लेलिस्ट, अपलोड्स आणि उत्पन्न पूर्णपणे स्वतंत्र व सुरक्षित राहते.',
      },
      {
        title: '2. हाय-स्पीड मोठी फाईल टर्बो अपलोड',
        body: 'PlayVibeMediaVault बायनरी स्टोरेजद्वारे पूर्ण चित्रपट, गाणी आणि HD व्हिडिओ लाईव्ह MB/s वेगाने आणि अचूक वेळेसह (H:MM:SS) अपलोड करा.',
      },
      {
        title: '3. Video / Audio मोड आणि स्मार्ट साउंड बूस्टर',
        body: 'प्लेबॅक न थांबवता [ Video | 🎧 Audio ] मोड बदला. 1x, 1.4x (+35%) आणि 2.0x स्वच्छ आवाज मिळवा.',
      },
      {
        title: '4. कमाई आणि Vibe Boost ⚡ अटी',
        body: '100 Vibers वर Vibe Boost ⚡ अनलॉक होते. 500 Vibers + 1,000 वॉच तास किंवा 50K Vibes व्ह्यूजवर पार्टनर कमाई सुरू होते.',
      },
    ],
  },
};
