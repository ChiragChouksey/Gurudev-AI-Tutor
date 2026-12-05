import { LanguageCode } from './types';

export const LANGUAGES: { id: LanguageCode; label: string; speechLocale: string }[] = [
  { id: 'en', label: 'English', speechLocale: 'en-US' },
  { id: 'hinglish', label: 'Hinglish', speechLocale: 'en-IN' },
  { id: 'hi', label: 'हिन्दी (Hindi)', speechLocale: 'hi-IN' },
  { id: 'mr', label: 'मराठी (Marathi)', speechLocale: 'mr-IN' },
];

export function speechLocaleFor(lang: LanguageCode): string {
  return LANGUAGES.find((l) => l.id === lang)?.speechLocale ?? 'en-US';
}

interface Dict {
  taglineSub: string;
  chooseUniverse: string;
  textMode: string;
  voiceMode: string;
  continueLearning: string;
  newRun: string;
  practiceGames: string;
  switchUniverse: string;
  historyBtn: string;
  analyticsBtn: string;
  backToDashboard: string;
  send: string;
  typePlaceholder: string;
  runCompletePlaceholder: string;
  saveToHistory: string;
  searchBtn: string;
  searchGuide: string;
  searchAnswer: string;
  searchNewChat: string;
}

const STRINGS: Record<LanguageCode, Dict> = {
  en: {
    taglineSub: "An immersive AI learning universe. Your companion won't hand you answers — it'll ask the right questions until you discover them.",
    chooseUniverse: 'Choose a universe to begin',
    textMode: 'Text mode',
    voiceMode: 'Voice mode',
    continueLearning: 'Continue Learning',
    newRun: 'Start New Run',
    practiceGames: 'Practice Games',
    switchUniverse: 'Switch Universe',
    historyBtn: 'History',
    analyticsBtn: 'Analytics',
    backToDashboard: 'Back to Dashboard',
    send: 'Send',
    typePlaceholder: 'Type your attempt or question…',
    runCompletePlaceholder: 'Run complete — start a new run or try games',
    saveToHistory: 'Save Note to History',
    searchBtn: 'Ask AI',
    searchGuide: 'Guide me',
    searchAnswer: 'Answer directly',
    searchNewChat: 'New chat',
  },
  hinglish: {
    taglineSub: 'Ek immersive AI learning universe. Aapka companion seedha answer nahi dega — sahi sawaal pooch kar aapko khud samajhne mein madad karega.',
    chooseUniverse: 'Shuru karne ke liye universe chunein',
    textMode: 'Text mode',
    voiceMode: 'Voice mode',
    continueLearning: 'Seekhna Jaari Rakhein',
    newRun: 'Naya Run Shuru Karein',
    practiceGames: 'Practice Games',
    switchUniverse: 'Universe Badlein',
    historyBtn: 'History',
    analyticsBtn: 'Analytics',
    backToDashboard: 'Dashboard par Wapas',
    send: 'Bhejein',
    typePlaceholder: 'Apna jawab ya sawaal likhein…',
    runCompletePlaceholder: 'Run poora hua — naya run shuru karein ya games khelein',
    saveToHistory: 'History mein Save Karein',
    searchBtn: 'AI se Poochein',
    searchGuide: 'Guide karo',
    searchAnswer: 'Seedha jawab',
    searchNewChat: 'Naya chat',
  },
  hi: {
    taglineSub: 'एक रोचक AI लर्निंग यूनिवर्स। आपका साथी सीधे उत्तर नहीं देगा — सही प्रश्न पूछकर आपको स्वयं उत्तर खोजने में मदद करेगा।',
    chooseUniverse: 'शुरू करने के लिए एक यूनिवर्स चुनें',
    textMode: 'टेक्स्ट मोड',
    voiceMode: 'वॉइस मोड',
    continueLearning: 'सीखना जारी रखें',
    newRun: 'नया अभ्यास शुरू करें',
    practiceGames: 'अभ्यास गेम्स',
    switchUniverse: 'यूनिवर्स बदलें',
    historyBtn: 'इतिहास',
    analyticsBtn: 'एनालिटिक्स',
    backToDashboard: 'डैशबोर्ड पर वापस',
    send: 'भेजें',
    typePlaceholder: 'अपना प्रयास या प्रश्न लिखें…',
    runCompletePlaceholder: 'अभ्यास पूरा हुआ — नया शुरू करें या गेम्स खेलें',
    saveToHistory: 'इतिहास में सहेजें',
    searchBtn: 'AI से पूछें',
    searchGuide: 'मुझे गाइड करें',
    searchAnswer: 'सीधा उत्तर',
    searchNewChat: 'नई चैट',
  },
  mr: {
    taglineSub: 'एक प्रभावी AI लर्निंग युनिव्हर्स. तुमचा सोबती थेट उत्तर देणार नाही — योग्य प्रश्न विचारून तुम्हाला स्वतः उत्तर शोधायला मदत करेल.',
    chooseUniverse: 'सुरू करण्यासाठी युनिव्हर्स निवडा',
    textMode: 'टेक्स्ट मोड',
    voiceMode: 'व्हॉइस मोड',
    continueLearning: 'शिकणे सुरू ठेवा',
    newRun: 'नवीन सराव सुरू करा',
    practiceGames: 'सराव गेम्स',
    switchUniverse: 'युनिव्हर्स बदला',
    historyBtn: 'इतिहास',
    analyticsBtn: 'अ‍ॅनालिटिक्स',
    backToDashboard: 'डॅशबोर्डवर परत',
    send: 'पाठवा',
    typePlaceholder: 'तुमचा प्रयत्न किंवा प्रश्न टाइप करा…',
    runCompletePlaceholder: 'सराव पूर्ण झाला — नवीन सुरू करा किंवा गेम्स खेळा',
    saveToHistory: 'इतिहासात जतन करा',
    searchBtn: 'AI ला विचारा',
    searchGuide: 'मार्गदर्शन करा',
    searchAnswer: 'थेट उत्तर',
    searchNewChat: 'नवीन चॅट',
  },
};

export function t(lang: LanguageCode): Dict {
  return STRINGS[lang] ?? STRINGS.en;
}
