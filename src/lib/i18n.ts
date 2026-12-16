export type Locale = 'en' | 'si' | 'ta';

export interface VerificationLabels {
  localeName: string;
  verifiedTitle: string;
  verifiedSubtitle: string;
  revokedTitle: string;
  revokedSubtitle: string;
  invalidTitle: string;
  invalidSubtitle: string;
  notFoundTitle: string;
  notFoundSubtitle: string;
  expiredTitle: string;
  expiredSubtitle: string;
  issuedBy: string;
  recipient: string;
  issuedOn: string;
  certificateCode: string;
  disclosedAttributes: string;
  hiddenNotice: string;
  cryptoProof: string;
  categories: Record<'course_completion' | 'results' | 'club_role', string>;
}

export const LABELS: Record<Locale, VerificationLabels> = {
  en: {
    localeName: 'English',
    verifiedTitle: 'Verified & Authentic Certificate',
    verifiedSubtitle: 'Cryptographic signature and institute issuance status confirmed.',
    revokedTitle: 'Certificate Revoked',
    revokedSubtitle: 'This credential was valid when issued, but has been revoked by the issuing institute.',
    invalidTitle: 'Tampered or Invalid Signature',
    invalidSubtitle: 'The Ed25519 signature or field commitments did not verify against the institute public key.',
    notFoundTitle: 'Verification Link Not Found',
    notFoundSubtitle: 'This share link does not exist or was disabled by the certificate holder.',
    expiredTitle: 'Share Link or Certificate Expired',
    expiredSubtitle: 'This verification link or credential is past its expiration date.',
    issuedBy: 'Issued By',
    recipient: 'Awarded To',
    issuedOn: 'Issued Date',
    certificateCode: 'Certificate ID',
    disclosedAttributes: 'Verified Credentials & Attributes',
    hiddenNotice: 'Additional fields were withheld by the student via selective disclosure.',
    cryptoProof: 'Cryptographic Verification Proof',
    categories: {
      course_completion: 'Course Completion',
      results: 'Academic Results',
      club_role: 'Club & Society Role',
    },
  },
  si: {
    localeName: 'සිංහල',
    verifiedTitle: 'තහවුරු කළ සහතිකයකි',
    verifiedSubtitle: 'ගුප්තලේඛන අත්සන සහ ආයතනික නිකුත් කිරීමේ තත්ත්වය තහවුරු කරන ලදී.',
    revokedTitle: 'සහතිකය අවලංගු කර ඇත',
    revokedSubtitle: 'මෙම සහතිකය නිකුත් කළ ආයතනය විසින් අවලංගු කර ඇත.',
    invalidTitle: 'අවලංගු හෝ වෙනස් කළ අත්සනකි',
    invalidSubtitle: 'ආයතනයේ පොදු යතුර සමඟ Ed25519 අත්සන නොගැලපේ.',
    notFoundTitle: 'සබැඳිය හමු නොවීය',
    notFoundSubtitle: 'මෙම සබැඳිය නොපවතී හෝ සහතික හිමිකරු විසින් අක්‍රිය කර ඇත.',
    expiredTitle: 'කල් ඉකුත් වී ඇත',
    expiredSubtitle: 'මෙම සබැඳියේ හෝ සහතිකයේ වලංගු කාලය අවසන් වී ඇත.',
    issuedBy: 'නිකුත් කළ ආයතනය',
    recipient: 'හිමිකරු',
    issuedOn: 'නිකුත් කළ දිනය',
    certificateCode: 'සහතික අංකය',
    disclosedAttributes: 'තහවුරු කළ විස්තර',
    hiddenNotice: 'ශිෂ්‍යයාගේ කැමැත්ත පරිදි අනෙකුත් ක්ෂේත්‍ර සඟවා ඇත.',
    cryptoProof: 'ගුප්තලේඛන සාක්ෂිය',
    categories: {
      course_completion: 'පාඨමාලා සම්පූර්ණ කිරීම',
      results: 'විභාග ප්‍රතිඵල',
      club_role: 'සංගම් තනතුර',
    },
  },
  ta: {
    localeName: 'தமிழ்',
    verifiedTitle: 'சரிபார்க்கப்பட்ட சான்றிதழ்',
    verifiedSubtitle: 'மறையீட்டு கையொப்பம் மற்றும் நிறுவனத்தின் வழங்கல் நிலை உறுதி செய்யப்பட்டது.',
    revokedTitle: 'சான்றிதழ் ரத்து செய்யப்பட்டது',
    revokedSubtitle: 'இந்த சான்றிதழ் வழங்கிய நிறுவனத்தால் ரத்து செய்யப்பட்டுள்ளது.',
    invalidTitle: 'செல்லாத அல்லது மாற்றப்பட்ட கையொப்பம்',
    invalidSubtitle: 'நிறுவனத்தின் பொது விசையுடன் Ed25519 கையொப்பம் பொருந்தவில்லை.',
    notFoundTitle: 'இணைப்பு கிடைக்கவில்லை',
    notFoundSubtitle: 'இந்த பகிர்வு இணைப்பு இல்லை அல்லது வைத்திருப்பவரால் முடக்கப்பட்டுள்ளது.',
    expiredTitle: 'காலாவதியானது',
    expiredSubtitle: 'இந்த இணைப்பு அல்லது சான்றிதழின் செல்லுபடியாகும் காலம் முடிந்துவிட்டது.',
    issuedBy: 'வழங்கிய நிறுவனம்',
    recipient: 'பெற்றவர்',
    issuedOn: 'வழங்கப்பட்ட தேதி',
    certificateCode: 'சான்றிதழ் எண்',
    disclosedAttributes: 'சரிபார்க்கப்பட்ட விவரங்கள்',
    hiddenNotice: 'மாணவரின் விருப்பப்படி கூடுதல் தகவல்கள் மறைக்கப்பட்டுள்ளன.',
    cryptoProof: 'மறையீட்டு சரிபார்ப்பு சான்று',
    categories: {
      course_completion: 'பாடநெறி நிறைவு',
      results: 'தேர்வு முடிவுகள்',
      club_role: 'மன்றப் பொறுப்பு',
    },
  },
};
