import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  FileText, Upload, X, ShieldCheck, Languages, Download, PencilLine, ExternalLink, Sun, Moon,
  Copy, Send, CircleHelp, CalendarDays, CircleAlert, LoaderCircle, Bot, RotateCcw, Camera, MessageCircle, Volume2, VolumeX, ChevronDown,
} from 'lucide-react';
import './styles.css';
import { errorCopyKey } from './api-errors.js';
import { buildFamilyShareUrl } from './share.js';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const OUTPUT_LANGUAGES = [
  { value: 'Hindi', label: 'हिन्दी', locale: 'hi' },
  { value: 'English', label: 'English', locale: 'en' },
  { value: 'Bengali', label: 'বাংলা', locale: 'bn' },
  { value: 'Gujarati', label: 'ગુજરાતી', locale: 'gu' },
  { value: 'Kannada', label: 'ಕನ್ನಡ', locale: 'kn' },
  { value: 'Malayalam', label: 'മലയാളം', locale: 'ml' },
  { value: 'Marathi', label: 'मराठी', locale: 'mr' },
  { value: 'Odia', label: 'ଓଡ଼ିଆ', locale: 'or' },
  { value: 'Punjabi', label: 'ਪੰਜਾਬੀ', locale: 'pa' },
  { value: 'Tamil', label: 'தமிழ்', locale: 'ta' },
  { value: 'Telugu', label: 'తెలుగు', locale: 'te' },
  { value: 'Urdu', label: 'اردو', locale: 'ur' },
  { value: 'Hinglish', label: 'Hinglish', locale: 'hi-Latn' },
];

const copy = {
  en: {
    nav: 'Document help', lang: 'हिन्दी', explainIn: 'Explain in', languageUnsupported: 'This app supports Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu, and Hinglish. Reload the page and try again.', title: 'Understand your notice.',
    intro: 'Understand the notice in your language, check the evidence behind key dates, and prepare a reply you review yourself.',
    add: 'Add a notice or bill', fileHint: 'PDF or a clear phone photo, up to 10 MB',
    drop: 'Drop a document here', browse: 'Browse files', choose: 'Choose a PDF or photo',
    remove: 'Remove selected file', ready: 'Ready to review', explain: 'Read this document',
    reading: 'Reading your document', safe: 'Your file is processed for this request. The selected text and document are sent to the configured AI provider and may be handled under its terms. Avoid highly sensitive identity, bank, or payment records.',
    consent: 'Send this document to the AI provider for review.', clearSession: 'Clear temporary session data', sessionCleared: 'Temporary session data cleared.', sessionError: 'Could not start a secure session. Refresh the page and try again.',
    verify: 'Informational help only. Confirm important dates and decisions with the issuing office or a qualified professional.', changeDocument: 'Choose another document',
    emptyTitle: 'Your document details will appear here', emptyText: 'Add a document to see its plain-language explanation, key dates, and suggested next step.',
    resultTitle: 'Document review', prepared: 'Prepared for this session', from: 'Issued by', deadline: 'Reply date', amount: 'Amount', type: 'Document type',
    summary: 'In simple words', details: 'Key details', next: 'Next step', evidence: 'Based on these parts',
    draft: 'Prepare a reply draft', downloadSummary: 'Download summary', questions: 'Questions about this document',
    askHint: 'Ask about this document…', ask: 'Ask', askNext: 'What should I do next?', askDeadline: 'Is there a deadline?', askMeaning: 'What does this mean?',
    relatedOnly: 'Ask about the meaning, dates, amount, or next step. Other topics are not accepted.', chatWelcome: 'I can help explain this notice, its dates, amounts, and next steps.', caseExpired: 'This document session has expired. Run the review again to continue.', reviewAgain: 'Review this document again', reloadPage: 'Reload the page',
    limit: 'Keep each question related to this document.',
    draftTitle: 'Reply draft', draftHelp: 'Edit this draft before you use it. E-Kagaz does not send or submit it.',
    copy: 'Copy draft', download: 'Download draft', close: 'Close', copied: 'Draft copied.',
    noDetails: 'No clear details were found.', noEvidence: 'No specific source lines were identified.',
    errorTitle: 'We could not read that document', retry: 'Try again', explainFirst: 'Choose a document first.',
    expired: 'This temporary case has expired. Upload the document again to continue.',
    requestFail: 'The request could not be completed. Check your connection and try again.',
    analysisUnavailable: 'Document analysis is temporarily unavailable. Check your connection or try again.',
    unsupportedFile: 'Choose a PDF, JPG, PNG, or WEBP document.',
    oversizedFile: 'This file is larger than 10 MB. Choose a smaller file.',
    emptyFile: 'This file is empty. Choose another document.',
    rateLimited: 'There have been too many requests. Wait a moment, then try again.',
    budgetLimit: 'The AI monthly usage limit has been reached. Try again later, or review your notice directly with the issuing office.',
    chatLimit: 'You have reached the 12-question limit for this document. Prepare a reply draft below or upload the document again for a fresh session.',
    chatLimitNext: '12/12 questions used. Use Reply Draft or upload the document again to ask more.',
    trySampleBill: 'Try Sample Electricity Bill',
    trySampleLand: 'Try Sample Land Notice',
    sampleLabel: 'Or preview instantly with a sample document:',
    officialDocsNeeded: 'Keep ready',
    themeToDark: 'Dark mode',
    themeToLight: 'Light mode',
    dropHint: 'Or drag and drop a PDF / photo here',
    privacy: 'Temporary session. Files are not saved.', footer: 'Information only. Confirm with the office.',
    takePhoto: 'Take photo', choosePhone: 'Choose from phone', moreLanguages: 'More languages', whatIsThis: 'What is this?', amountCard: 'Amount', deadlineCard: 'Deadline', whatNext: 'What to do next', confirmOffice: 'Confirm with the office', oldNotice: 'This looks like an old notice.', ended: 'Session ended. Upload again to ask more questions.', askQuestion: 'Ask a question', listen: 'Listen', stop: 'Stop', sendFamily: 'Send to family', moreDetails: 'More details', officialRoute: 'Official route', lastChecked: 'Last checked', change: 'Change', unreadable: 'Photo is not clear. Please retake it.', offTopic: 'Please ask about this document.',
    urgent: 'URGENT', overdue: 'The date has passed', soon: 'ACT SOON', ignore: 'NO ACTION FLAGGED', unknown: 'DATE NOT VERIFIED',
    evidenceVerified: 'Source quote verified', evidenceUnverified: 'Please check this line against your original document or confirm it with the issuing office.', evidenceMismatch: 'We could not confirm this line in the extracted text. Check your original document or ask the issuing office.', planningWarning: 'Could not calculate a reliable deadline:',
  },
  hi: {
    nav: 'दस्तावेज़ सहायता', lang: 'English', explainIn: 'समझाने की भाषा', languageUnsupported: 'इस ऐप में हिन्दी, English, বাংলা, ગુજરાતી, ಕನ್ನಡ, മലയാളം, मराठी, ଓଡ଼ିଆ, ਪੰਜਾਬੀ, தமிழ், తెలుగు, اردو और Hinglish उपलब्ध हैं। पेज रीफ़्रेश करके फिर कोशिश करें।', title: 'अपने नोटिस को समझें।',
    intro: 'नोटिस अपनी भाषा में समझें, ज़रूरी तारीख़ों का दस्तावेज़ी आधार देखें और जवाब अपने नियंत्रण में तैयार करें।',
    add: 'नोटिस या बिल जोड़ें', fileHint: 'PDF या साफ़ फ़ोन फ़ोटो, अधिकतम 10 MB',
    drop: 'दस्तावेज़ यहाँ छोड़ें', browse: 'फ़ाइल चुनें', choose: 'PDF या फ़ोटो चुनें',
    remove: 'चुनी हुई फ़ाइल हटाएँ', ready: 'समझाने के लिए तैयार', explain: 'दस्तावेज़ समझाएँ',
    reading: 'दस्तावेज़ पढ़ा जा रहा है', safe: 'फ़ाइल इस अनुरोध के लिए प्रोसेस होती है। दस्तावेज़ चुनी गई AI सेवा को भेजा जाता है और उसकी शर्तों के अनुसार प्रोसेस हो सकता है। बहुत संवेदनशील पहचान, बैंक या भुगतान के रिकॉर्ड न जोड़ें।',
    consent: 'इस दस्तावेज़ को AI सेवा से जाँचने की सहमति है।', clearSession: 'अस्थायी सत्र का डेटा हटाएँ', sessionCleared: 'अस्थायी सत्र का डेटा हटा दिया गया।', sessionError: 'सुरक्षित सत्र शुरू नहीं हो सका। पेज रीफ़्रेश करके फिर कोशिश करें।',
    verify: 'यह सामान्य जानकारी है। ज़रूरी तारीख़ों और फ़ैसलों की पुष्टि जारी करने वाले कार्यालय या योग्य विशेषज्ञ से करें।', changeDocument: 'दूसरा दस्तावेज़ चुनें',
    emptyTitle: 'दस्तावेज़ की जानकारी यहाँ दिखेगी', emptyText: 'सरल भाषा में अर्थ, ज़रूरी तारीख़ें और अगला कदम देखने के लिए दस्तावेज़ जोड़ें।',
    resultTitle: 'दस्तावेज़ की जानकारी', prepared: 'इस सत्र के लिए तैयार', from: 'जारी करने वाला', deadline: 'जवाब की तारीख़', amount: 'रकम', type: 'दस्तावेज़ का प्रकार',
    summary: 'आसान भाषा में', details: 'ज़रूरी जानकारी', next: 'अगला कदम', evidence: 'दस्तावेज़ के इन हिस्सों पर आधारित',
    draft: 'जवाब का मसौदा बनाएँ', downloadSummary: 'सारांश डाउनलोड करें', questions: 'इस दस्तावेज़ के बारे में सवाल',
    askHint: 'इस दस्तावेज़ के बारे में पूछें…', ask: 'पूछें', askNext: 'अब मुझे क्या करना चाहिए?', askDeadline: 'क्या इसमें अंतिम तारीख़ है?', askMeaning: 'इसका क्या मतलब है?',
    relatedOnly: 'अर्थ, तारीख़, रकम या अगले कदम के बारे में पूछें। दूसरे विषयों के सवाल स्वीकार नहीं होंगे।', chatWelcome: 'मैं इस नोटिस, तारीख़ों, रकम और अगले कदम को समझने में मदद कर सकता हूँ।', caseExpired: 'इस दस्तावेज़ का सत्र समाप्त हो गया है। आगे बढ़ने के लिए फिर से विश्लेषण करें।', reviewAgain: 'दस्तावेज़ फिर से समझें', reloadPage: 'पेज फिर से खोलें',
    limit: 'सवाल इसी दस्तावेज़ से जुड़े रखें।',
    draftTitle: 'जवाब का मसौदा', draftHelp: 'इस्तेमाल करने से पहले मसौदे में बदलाव करें। E-Kagaz इसे भेजता या जमा नहीं करता।',
    copy: 'मसौदा कॉपी करें', download: 'मसौदा डाउनलोड करें', close: 'बंद करें', copied: 'मसौदा कॉपी हो गया।',
    noDetails: 'कोई स्पष्ट जानकारी नहीं मिली।', noEvidence: 'दस्तावेज़ के स्पष्ट हिस्से नहीं पहचाने गए।',
    errorTitle: 'दस्तावेज़ पढ़ा नहीं जा सका', retry: 'फिर कोशिश करें', explainFirst: 'पहले दस्तावेज़ चुनें।',
    expired: 'इस दस्तावेज़ का अस्थायी सत्र समाप्त हो गया है। जारी रखने के लिए फिर से अपलोड करें।',
    requestFail: 'अनुरोध पूरा नहीं हो सका। इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।',
    analysisUnavailable: 'अभी दस्तावेज़ का विश्लेषण उपलब्ध नहीं है। कनेक्शन जाँचें या फिर कोशिश करें।',
    unsupportedFile: 'PDF, JPG, PNG या WEBP दस्तावेज़ चुनें।',
    oversizedFile: 'यह फ़ाइल 10 MB से बड़ी है। छोटी फ़ाइल चुनें।',
    emptyFile: 'यह फ़ाइल खाली है। कोई दूसरा दस्तावेज़ चुनें।',
    rateLimited: 'बहुत सारी कोशिशें हुई हैं। थोड़ी देर रुककर फिर कोशिश करें।',
    budgetLimit: 'AI सेवा की मासिक सीमा पूरी हो गई है। कृपया बाद में कोशिश करें या सीधे कार्यालय से जानकारी पक्की करें।',
    chatLimit: 'इस दस्तावेज़ के लिए 12 सवालों की सीमा पूरी हो गई है। आगे के लिए जवाब का मसौदा बनाएँ या दस्तावेज़ फिर से अपलोड करें।',
    chatLimitNext: '12/12 सवाल पूरे हो गए। जवाब का मसौदा बनाएँ या नया सत्र शुरू करने के लिए दस्तावेज़ फिर अपलोड करें।',
    trySampleBill: 'नमूना बिजली बिल देखें',
    trySampleLand: 'नमूना ज़मीन नोटिस देखें',
    sampleLabel: 'या बिना फ़ाइल अपलोड किए तुरंत नमूना देखें:',
    officialDocsNeeded: 'साथ रखें',
    themeToDark: 'डार्क मोड',
    themeToLight: 'लाइट मोड',
    dropHint: 'या PDF / फ़ोटो यहाँ खींचकर छोड़ें',
    privacy: 'अस्थायी सत्र। फ़ाइल सेव नहीं होती।', footer: 'यह सामान्य जानकारी है। कार्यालय से पक्का करें।',
    takePhoto: 'फ़ोटो लें', choosePhone: 'फ़ोन से चुनें', moreLanguages: 'और भाषाएँ', whatIsThis: 'यह क्या है?', amountCard: 'रकम', deadlineCard: 'अंतिम तारीख़', whatNext: 'अब क्या करें', confirmOffice: 'कार्यालय से पक्का करें', oldNotice: 'यह पुराना नोटिस लगता है।', ended: 'सत्र समाप्त हो गया। सवाल जारी रखने के लिए फिर अपलोड करें।', askQuestion: 'सवाल पूछें', listen: 'सुनें', stop: 'रोकें', sendFamily: 'परिवार को भेजें', moreDetails: 'और जानकारी', officialRoute: 'आधिकारिक मदद', lastChecked: 'जाँच की तारीख़', change: 'बदलें', unreadable: 'फ़ोटो साफ़ नहीं है। कृपया फिर से लें।', offTopic: 'कृपया इसी दस्तावेज़ के बारे में पूछें।',
    urgent: 'तुरंत ध्यान दें', overdue: 'तारीख़ निकल चुकी है', soon: 'जल्द कदम उठाएँ', ignore: 'तुरंत कदम नहीं दिखा', unknown: 'तारीख़ की पुष्टि नहीं हुई',
    evidenceVerified: 'दस्तावेज़ में स्रोत वाक्य मिला', evidenceUnverified: 'इस पंक्ति को मूल दस्तावेज़ से मिलाएँ या जारी करने वाले कार्यालय से एक बार पक्का कर लें।', evidenceMismatch: 'निकाले गए पाठ में इस पंक्ति की पुष्टि नहीं हो सकी। मूल दस्तावेज़ या जारी करने वाले कार्यालय से पक्का कर लें।', planningWarning: 'विश्वसनीय अंतिम तारीख़ नहीं निकाली जा सकी:',
  },
};

function detailText(value) {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map(detailText).filter(Boolean).join(' ');
  if (value && typeof value === 'object') {
    for (const key of ['msg', 'message', 'detail', 'error', 'reason']) {
      const message = detailText(value[key]);
      if (message) return message;
    }
  }
  return '';
}

function apiErrorMessage(payload, t, fallback) {
  const code = payload?.error?.code;
  const copyKey = errorCopyKey(code);
  if (copyKey && t[copyKey]) return t[copyKey];
  if (code) return fallback;
  return fallback;
}

async function readApiResponse(response, t, fallback) {
  let payload = null;
  try { payload = await response.json(); } catch { /* Use the local fallback for non-JSON errors. */ }
  if (!response.ok) {
    const error = new Error(apiErrorMessage(payload, t, fallback));
    error.code = payload?.error?.code;
    throw error;
  }
  if (!payload || typeof payload !== 'object') throw new Error(fallback);
  return payload;
}

function safeErrorMessage(error, fallback) {
  if (error instanceof TypeError || !error?.message || error.message === '[object Object]') return fallback;
  return typeof error.message === 'string' ? error.message : fallback;
}

function IconButton({ icon: Icon, children, onClick, className = '', disabled = false, ...props }) {
  return <button className={`button ${className}`} onClick={onClick} disabled={disabled} {...props}>{Icon && <Icon size={16} strokeWidth={1.8} aria-hidden="true" />}<span>{children}</span></button>;
}

function SkeletonResult({ text }) {
  return <section className="record loading-record" aria-busy="true" aria-live="polite">
    <div className="record-heading"><div><div className="skeleton skeleton-title" /><p className="loading-label"><LoaderCircle size={15} className="spin" />{text}</p></div><div className="skeleton skeleton-badge" /></div>
    <div className="skeleton-block"><div className="skeleton skeleton-label" /><div className="skeleton skeleton-line wide" /><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line short" /></div>
    <div className="skeleton-fields"><div><div className="skeleton skeleton-label" /><div className="skeleton skeleton-line" /></div><div><div className="skeleton skeleton-label" /><div className="skeleton skeleton-line" /></div></div>
    <div className="skeleton-block"><div className="skeleton skeleton-label" /><div className="skeleton skeleton-line wide" /><div className="skeleton skeleton-line short" /></div>
    <div className="skeleton-block"><div className="skeleton skeleton-label" /><div className="skeleton skeleton-line wide" /><div className="skeleton skeleton-line" /></div>
  </section>;
}

function EmptyResult({ t }) {
  return <section className="empty-result" aria-live="polite"><FileText size={24} strokeWidth={1.5} aria-hidden="true" /><div><h2>{t.emptyTitle}</h2><p>{t.emptyText}</p></div></section>;
}

function App() {
  const [language, setLanguage] = useState(() => localStorage.getItem('ekagaz-ui-language') || 'Hindi');
  const [outputLanguage, setOutputLanguage] = useState(() => localStorage.getItem('ekagaz-output-language') || 'Hindi');
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('ekagaz-theme');
    return saved === 'dark' || saved === 'light' ? saved : 'light';
  });
  const [isDragging, setIsDragging] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [file, setFile] = useState(null); const [preview, setPreview] = useState(''); const [analysis, setAnalysis] = useState(null); const [caseId, setCaseId] = useState('');
  const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [toast, setToast] = useState('');
  const [question, setQuestion] = useState(''); const [asking, setAsking] = useState(false); const [questionCount, setQuestionCount] = useState(0); const [caseExpired, setCaseExpired] = useState(false); const [chatMessages, setChatMessages] = useState([]);
  const [draft, setDraft] = useState(''); const [draftLoading, setDraftLoading] = useState(false); const [busy, setBusy] = useState(false); const [csrfToken, setCsrfToken] = useState(''); const [sessionReady, setSessionReady] = useState(false); const [sessionError, setSessionError] = useState(''); const [consent, setConsent] = useState(false); const [chatOpen, setChatOpen] = useState(false); const [moreOpen, setMoreOpen] = useState(false); const [speaking, setSpeaking] = useState(false); const [voices, setVoices] = useState([]);
  const inputRef = useRef(null); const cameraRef = useRef(null); const resultHeadingRef = useRef(null); const toastTimer = useRef(null); const t = copy[language === 'Hindi' ? 'hi' : 'en']; const isHindi = language === 'Hindi';
  useEffect(() => { localStorage.setItem('ekagaz-ui-language', language); document.documentElement.lang = isHindi ? 'hi' : 'en'; }, [language, isHindi]);
  useEffect(() => {
    localStorage.setItem('ekagaz-theme', theme);
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E1714' : '#F0F0E2');
  }, [theme]);
  useEffect(() => { localStorage.setItem('ekagaz-output-language', outputLanguage); }, [outputLanguage]);
  useEffect(() => { let active = true; fetch('/api/session', {method:'POST'}).then(r=>readApiResponse(r,t,t.sessionError)).then(d=>{if(active){setCsrfToken(d.csrf_token);setSessionReady(true);}}).catch(()=>{if(active)setSessionError(t.sessionError);}); return()=>{active=false;}; }, []);
  useEffect(() => { if (!('speechSynthesis' in window)) return; const refresh=()=>setVoices(window.speechSynthesis.getVoices()); refresh(); window.speechSynthesis.addEventListener('voiceschanged',refresh); return()=>window.speechSynthesis.removeEventListener('voiceschanged',refresh); }, []);
  useEffect(() => { if (analysis && resultHeadingRef.current) { resultHeadingRef.current.focus({preventScroll:true}); resultHeadingRef.current.scrollIntoView({behavior:'smooth',block:'start'}); } }, [Boolean(analysis)]);
  useEffect(() => () => { if(preview)URL.revokeObjectURL(preview); clearTimeout(toastTimer.current); if('speechSynthesis'in window)window.speechSynthesis.cancel(); }, [preview]);
  function announce(message){setToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),2800);}
  function clearChat(){setQuestion('');setQuestionCount(0);setCaseExpired(false);setChatMessages([]);setDraft('');}
  function setDocument(next){if(!next)return;if(!ACCEPTED.has(next.type)){announce(t.unsupportedFile);return;}if(next.size>MAX_BYTES){announce(t.oversizedFile);return;}if(preview)URL.revokeObjectURL(preview);setFile(next);setPreview(next.type.startsWith('image/')?URL.createObjectURL(next):'');setAnalysis(null);setCaseId('');setError('');clearChat();setMoreOpen(false);}
  function clearDocument(){if(preview)URL.revokeObjectURL(preview);setPreview('');setFile(null);setAnalysis(null);setCaseId('');setError('');clearChat();if(inputRef.current)inputRef.current.value='';if(cameraRef.current)cameraRef.current.value='';}
  async function compressedUpload(source){if(!source.type.startsWith('image/'))return source;try{const bitmap=await createImageBitmap(source);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));return blob?new File([blob],source.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:Date.now()}):source;}catch{return source;}}
  async function analyze(target=outputLanguage){if(!file){announce(t.explainFirst);return;}if(!sessionReady||!csrfToken){setError(sessionError||t.sessionError);return;}if(!consent){announce(t.consent);return;}setLoading(true);setError('');setAnalysis(null);setCaseId('');clearChat();const form=new FormData();try{const upload=await compressedUpload(file);form.append('file',upload);form.append('language',target);form.append('consent','true');const response=await fetch('/api/analyze',{method:'POST',headers:{'X-CSRF-Token':csrfToken},body:form});const data=await readApiResponse(response,t,t.requestFail);if(data.analysis?.readable===false){setError(t.unreadable);return;}setAnalysis(data.analysis);setCaseId(data.case_id);announce(isHindi?'दस्तावेज़ की जानकारी तैयार है।':'Document review is ready.');}catch(e){setError(safeErrorMessage(e,t.requestFail));}finally{setLoading(false);}}
  async function loadSample(sampleId){if(!sessionReady||!csrfToken){setError(sessionError||t.sessionError);return;}setLoading(true);setError('');setAnalysis(null);setCaseId('');setFile(null);setPreview('');clearChat();setMoreOpen(false);try{const response=await fetch('/api/sample',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify({sample_id:sampleId,language:outputLanguage})});const data=await readApiResponse(response,t,t.requestFail);setAnalysis(data.analysis);setCaseId(data.case_id);announce(isHindi?'नमूना दस्तावेज़ तैयार है।':'Sample document review is ready.');}catch(e){setError(safeErrorMessage(e,t.requestFail));}finally{setLoading(false);}}
  async function makeDraft(){if(!caseId||busy||caseExpired)return;setDraftLoading(true);setBusy(true);try{const r=await fetch('/api/draft',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify({case_id:caseId,language:outputLanguage})});const d=await readApiResponse(r,t,t.requestFail);setDraft(d.draft||'');setMoreOpen(true);}catch(e){handleCaseError(e);announce(safeErrorMessage(e,t.requestFail));}finally{setDraftLoading(false);setBusy(false);}}
  function handleCaseError(e){if(e?.code==='case_expired'||e?.code==='session_required'||e?.code==='not_found'){setCaseExpired(true);setChatOpen(false);}if(e?.code==='chat_limit_reached'){setQuestionCount(12);}}
  async function askQuestion(value=question){const text=value.trim();if(!text||!caseId||asking||caseExpired||questionCount>=12)return;setAsking(true);setChatMessages(m=>[...m,{role:'user',text}]);try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify({case_id:caseId,language:outputLanguage,question:text})});const d=await readApiResponse(r,t,t.requestFail);setQuestionCount(n=>n+1);setQuestion('');setChatMessages(m=>[...m,{role:'assistant',text:d.answer}]);}catch(e){handleCaseError(e);setChatMessages(m=>[...m,{role:'assistant',text:safeErrorMessage(e,t.requestFail)}]);}finally{setAsking(false);}}
  async function translate(value){setOutputLanguage(value);if(!analysis||!caseId||value===outputLanguage)return;setBusy(true);try{const r=await fetch('/api/translate',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify({case_id:caseId,language:value})});const d=await readApiResponse(r,t,t.requestFail);setAnalysis(d.analysis);}catch(e){handleCaseError(e);announce(safeErrorMessage(e,t.requestFail));}finally{setBusy(false);}}
  function download(name,text){const u=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  async function copyDraft(){try{await navigator.clipboard.writeText(draft);announce(t.copied);}catch{announce(draft);}}
  function summaryText(){return [analysis?.document_type,analysis?.amount&&`${t.amount}: ${analysis.amount}`,analysis?.deadline&&`${t.deadline}: ${analysis.deadline}`,...(analysis?.next_steps||analysis?.checklist||[])].filter(Boolean).join('\n');}
  function shareFamily(){const url=buildFamilyShareUrl(summaryText());window.open(url,'_blank','noopener,noreferrer');}
  function listen(){if(!('speechSynthesis'in window))return;const lang=OUTPUT_LANGUAGES.find(x=>x.value===outputLanguage);const locale=({Hindi:'hi-IN',English:'en-IN',Bengali:'bn-IN',Gujarati:'gu-IN',Kannada:'kn-IN',Malayalam:'ml-IN',Marathi:'mr-IN',Odia:'or-IN',Punjabi:'pa-IN',Tamil:'ta-IN',Telugu:'te-IN',Urdu:'ur-IN',Hinglish:'hi-IN'})[outputLanguage]||'en-IN';const voice=voices.find(v=>v.lang.toLowerCase()===locale.toLowerCase())||voices.find(v=>v.lang.toLowerCase().startsWith(locale.split('-')[0]));if(!voice){announce(isHindi?'इस भाषा की आवाज़ इस फ़ोन पर उपलब्ध नहीं है।':'Voice is not available for this language on this phone.');return;}const text=[analysis.document_type,analysis.amount,analysis.deadline,...(analysis.next_steps||analysis.checklist||[])].filter(Boolean).join('. ');const utterance=new SpeechSynthesisUtterance(text);utterance.voice=voice;utterance.lang=locale;utterance.rate=.9;utterance.onend=()=>setSpeaking(false);utterance.onerror=()=>setSpeaking(false);window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);setSpeaking(true);}
  async function clearSession(){if(!csrfToken)return;try{const r=await fetch('/api/session',{method:'DELETE',headers:{'X-CSRF-Token':csrfToken}});await readApiResponse(r,t,t.requestFail);clearDocument();setConsent(false);setCsrfToken('');setSessionReady(false);const next=await fetch('/api/session',{method:'POST'});const d=await readApiResponse(next,t,t.sessionError);setCsrfToken(d.csrf_token);setSessionReady(true);}catch{announce(t.requestFail);}}
  function changeUiLanguage(){setLanguage(isHindi?'English':'Hindi');}
  function toggleTheme(){setTheme(cur=>cur==='dark'?'light':'dark');}
  const urgency=(analysis?.urgency||'UNKNOWN').toUpperCase();const daysLabel=analysis?.days_left===null||analysis?.days_left===undefined?'':analysis.days_left<0?(isHindi?`${Math.abs(analysis.days_left)} दिन बीत गए · तारीख़ निकल चुकी है`:`${Math.abs(analysis.days_left)} days overdue · The date has passed`):(isHindi?`${analysis.days_left} दिन बाकी`:`${analysis.days_left} days left`);const urgencyText=urgency==='OVERDUE'?t.overdue:urgency==='URGENT'?t.urgent:urgency==='IGNORE'?t.ignore:urgency==='UNKNOWN'?t.unknown:t.soon;const steps=(analysis?.next_steps?.length?analysis.next_steps:analysis?.checklist||[]).slice(0,3);const voicePrefix=({Hindi:'hi',English:'en',Bengali:'bn',Gujarati:'gu',Kannada:'kn',Malayalam:'ml',Marathi:'mr',Odia:'or',Punjabi:'pa',Tamil:'ta',Telugu:'te',Urdu:'ur',Hinglish:'hi'})[outputLanguage]||'en';const hasVoice=voices.some(v=>v.lang.toLowerCase().startsWith(voicePrefix));
  return <div className="app-shell"><header className="topbar"><a className="brand" href="#top" aria-label="E-Kagaz"><span className="brand-mark"><FileText size={19}/></span><span>E-Kagaz</span></a><div className="top-actions"><span className="nav-label">{t.nav}</span><button type="button" className="theme-button" onClick={toggleTheme} aria-label={theme==='dark'?t.themeToLight:t.themeToDark} title={theme==='dark'?t.themeToLight:t.themeToDark}>{theme==='dark'?<Sun size={16} aria-hidden="true"/>:<Moon size={16} aria-hidden="true"/>}<span className="theme-label">{theme==='dark'?t.themeToLight:t.themeToDark}</span></button><button type="button" className="language-button" onClick={changeUiLanguage}><Languages size={16}/>{t.lang}</button></div></header>
    <main id="top" className="main-content"><section className="hero-banner" aria-labelledby="hero-title"><div className="hero-visual"><img loading="lazy" src="/static/rural-family.webp" alt=""/></div><div className="hero-copy"><h1 id="hero-title">{t.title}</h1><p>{t.intro}</p></div></section>
      {!analysis&&<section className="start-intro"><h2>{t.add}</h2><p>{t.fileHint}</p></section>}
      <div className={`workspace ${analysis?'has-analysis':''} ${file?'has-file':''} ${loading?'is-loading':''}`}>
        <aside className={`upload-panel ${analysis?'is-collapsed':''} ${isDragging?'is-dragging':''}`} aria-label={t.add} onDragOver={e=>{if(analysis||loading)return;e.preventDefault();setIsDragging(true);}} onDragLeave={()=>setIsDragging(false)} onDrop={e=>{if(analysis||loading)return;e.preventDefault();setIsDragging(false);setDocument(e.dataTransfer?.files?.[0]);}}>
          {loading?<div className="collapsed-file"><span><FileText size={18}/>{file?.name||t.reading}</span><span className="reading-status">{t.reading}</span></div>:analysis?<div className="collapsed-file"><span><FileText size={18}/>{file?.name||analysis.document_type||'Sample'}</span><button type="button" className="button" onClick={clearDocument}>{t.change}</button></div>:<>
            <div className="output-language"><span>{t.explainIn}</span><div className="language-chips">{OUTPUT_LANGUAGES.slice(0,2).map(o=><button key={o.value} type="button" className={outputLanguage===o.value?'selected':''} onClick={()=>translate(o.value)}>{o.label}</button>)}<button type="button" onClick={()=>setShowLanguages(v=>!v)} aria-expanded={showLanguages}>{t.moreLanguages}<ChevronDown size={15}/></button></div>{showLanguages&&<div className="language-chips extra-languages">{OUTPUT_LANGUAGES.slice(2).map(o=><button key={o.value} type="button" className={outputLanguage===o.value?'selected':''} onClick={()=>translate(o.value)}>{o.label}</button>)}</div>}</div>
            <input ref={cameraRef} className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={e=>setDocument(e.target.files?.[0])}/><input ref={inputRef} className="visually-hidden" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e=>setDocument(e.target.files?.[0])}/>
            {!file?<><div className="start-actions"><button type="button" className="button primary-button" onClick={()=>cameraRef.current?.click()}><Camera size={19}/>{t.takePhoto}</button><button type="button" className="button secondary-button" onClick={()=>inputRef.current?.click()}><Upload size={19}/>{t.choosePhone}</button></div><p className="drop-hint">{t.dropHint}</p></>:<div className="selected-file"><span>{preview?<img src={preview} alt=""/>:<FileText size={22}/>}</span><div><strong>{file.name}</strong><small>{(file.size/1048576).toFixed(2)} MB</small></div><button type="button" className="icon-only" onClick={clearDocument} aria-label={t.remove}><X size={18}/></button></div>}
            <label className="consent-row"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{t.consent}</span></label>
            <button className="button primary-button analyze-button" type="button" onClick={()=>analyze()} disabled={!file||loading||!consent||!sessionReady}>{loading?<LoaderCircle size={18} className="spin"/>:null}{loading?t.reading:t.explain}</button>{sessionError&&<p role="alert">{sessionError}</p>}
            {!file&&<div className="sample-actions"><p>{t.sampleLabel}</p><div className="sample-buttons"><button type="button" className="button secondary-button" onClick={()=>loadSample('electricity_bill')} disabled={!sessionReady||loading}>{t.trySampleBill}</button><button type="button" className="button secondary-button" onClick={()=>loadSample('land_record')} disabled={!sessionReady||loading}>{t.trySampleLand}</button></div></div>}
            {!file&&<p className="privacy-once">{t.privacy}</p>}
          </>}
        </aside>
        <section className="results-panel" aria-label={t.resultTitle}>
          {loading?<SkeletonResult text={t.reading}/>:error?<div className="error-state" role="alert"><CircleAlert size={24}/><h2>{t.errorTitle}</h2><p>{error}</p><button type="button" className="button secondary-button" onClick={()=>error===t.unreadable?cameraRef.current?.click():analyze()}>{error===t.unreadable?t.takePhoto:t.retry}</button></div>:analysis?<article className="record compact-record" aria-live="polite" lang={OUTPUT_LANGUAGES.find(o=>o.value===outputLanguage)?.locale||'hi'}>
            {caseExpired&&<div className="session-ended" role="status"><span>{t.ended}</span><button className="button" onClick={clearDocument}>{t.reviewAgain}</button></div>}
            <div className={`urgency-banner urgency-${urgency.toLowerCase()}`}>{urgencyText}</div>
            <header className="compact-heading"><h2 ref={resultHeadingRef} tabIndex="-1">{t.resultTitle}</h2></header>
            <section className="result-card"><h3>{t.whatIsThis}</h3><p><strong>{analysis.document_type||t.noDetails}</strong>{analysis.sender&&analysis.sender!=='Not clear from this document'?` · ${analysis.sender}`:''}</p><p>{analysis.simple_summary||analysis.explanation||t.noDetails}</p></section>
            {analysis.amount&&<section className="result-card"><h3>{t.amountCard}</h3><p className="amount-value">{analysis.amount}</p></section>}
            {analysis.deadline&&<section className="result-card deadline-card"><h3>{t.deadlineCard}</h3><p className="deadline-value">{analysis.deadline}</p>{daysLabel&&<p>{daysLabel}</p>}{analysis.deadline_evidence&&<blockquote><span>{isHindi?'दस्तावेज़ में लिखा है':'The document says'}: “{analysis.deadline_evidence}”</span><small>{analysis.deadline_evidence_verified===true?t.evidenceVerified:t.evidenceUnverified}</small></blockquote>}<p className="confirm-office">{t.confirmOffice}</p></section>}
            {analysis.planning_warning?.includes('old notice')&&<p className="old-notice">{t.oldNotice}</p>}
            <section className="result-card"><h3>{t.whatNext}</h3><ol className="next-steps">{steps.map((step,i)=><li key={i}>{step}</li>)}</ol></section>
            {analysis.official_route&&<section className="result-card official-route-card"><h3><ShieldCheck size={17} aria-hidden="true"/> {t.officialRoute}</h3><p><strong>{analysis.official_route.title}</strong></p>{analysis.official_route.steps?.length>0&&<ul className="detail-list official-steps">{analysis.official_route.steps.map((s,i)=><li key={i}>{s}</li>)}</ul>}{analysis.official_route.documents_needed?.length>0&&<p className="official-docs"><strong>{t.officialDocsNeeded}:</strong> {analysis.official_route.documents_needed.join(', ')}</p>}{analysis.official_route.helpline?.source_url&&<div className="official-route-footer"><a className="official-route-link" href={analysis.official_route.helpline.source_url} target="_blank" rel="noopener noreferrer"><span>{analysis.official_route.helpline.name||analysis.official_route.helpline.source_url}</span><ExternalLink size={14} aria-hidden="true"/></a><small>{t.lastChecked}: {analysis.official_route.last_verified}</small></div>}</section>}

            <details className="more-details" open={moreOpen} onToggle={e=>setMoreOpen(e.currentTarget.open)}><summary>{t.moreDetails}</summary><ul className="detail-list">{analysis.key_details?.map((d,i)=><li key={i}>{d}</li>)}</ul>{analysis.evidence?.length>0&&<section><h3>{t.evidence}</h3><ul className="detail-list">{analysis.evidence.map((line,i)=><li key={i}>{line}<small className="evidence-mark">{analysis.evidence_verified?.[i]===true?t.evidenceVerified:t.evidenceUnverified}</small></li>)}</ul></section>}{analysis.checklist_evidence?.length>0&&<section><ul className="detail-list">{analysis.checklist_evidence.map((line,i)=><li key={i}>{line}<small className="evidence-mark">{analysis.checklist_evidence_verified?.[i]===true?t.evidenceVerified:t.evidenceUnverified}</small></li>)}</ul></section>}{analysis.deadline_evidence&&<small className="evidence-mark">{analysis.deadline_evidence_verified===true?t.evidenceVerified:t.evidenceUnverified}</small>}<button type="button" className="button secondary-button" onClick={makeDraft} disabled={draftLoading||busy}>{draftLoading?<LoaderCircle size={17} className="spin"/>:null}{draftLoading?(isHindi?'मसौदा बन रहा है':'Preparing draft'):t.draft}</button>{draft&&<section className="draft-editor"><h3>{t.draftTitle}</h3><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={7}/><div className="draft-actions"><button type="button" className="button" onClick={copyDraft}>{t.copy}</button><button type="button" className="button" onClick={()=>download('e-kagaz-reply.txt',draft)}>{t.download}</button></div></section>}</details>
            <button type="button" className="chat-trigger" onClick={()=>setChatOpen(true)}><MessageCircle size={18}/>{t.askQuestion}</button><p className="footer-note">{t.verify}</p>
          </article>:<EmptyResult t={t}/>}
          {analysis&&<section className={`questions-sidebar ${chatOpen?'open':''}`} aria-label={t.questions}><header><Bot size={20}/><h3>{t.questions}</h3><button type="button" className="icon-only close-chat" onClick={()=>setChatOpen(false)} aria-label={t.close}><X/></button></header>{caseExpired?<div className="chat-expired"><p>{t.ended}</p><button className="button" onClick={clearDocument}>{t.reviewAgain}</button></div>:<><div className="chat-thread" aria-live="polite">{chatMessages.map((m,i)=><p className={`chat-message ${m.role}`} key={i}>{m.text}</p>)}{asking&&<p className="chat-message assistant">{t.reading}</p>}</div>{questionCount>=12&&<div className="chat-limit-banner" role="status"><p>{t.chatLimitNext}</p><button type="button" className="button secondary-button" onClick={clearDocument}>{t.reviewAgain}</button></div>}<div className="suggested-questions">{[t.askNext,t.askDeadline,t.askMeaning].map((q,i)=><button key={i} type="button" disabled={asking||questionCount>=12} onClick={()=>askQuestion([isHindi?'इस दस्तावेज़ के लिए मुझे अब क्या करना चाहिए?':'What should I do next with this document?',isHindi?'क्या इसमें अंतिम तारीख़ है?':'Is there a deadline?',isHindi?'इस दस्तावेज़ का क्या मतलब है?':'What does this document mean?'][i])}>{q}</button>)}</div><form className="question-form" onSubmit={e=>{e.preventDefault();askQuestion();}}><textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder={t.askHint} maxLength={500} rows={2} disabled={asking||questionCount>=12}/><button className="button" disabled={!question.trim()||asking||questionCount>=12}><Send size={17}/>{t.ask}</button></form><small>{questionCount}/12</small></>}</section>}
        </section>
      </div>
    </main>
    {analysis&&<nav className="mobile-actions" aria-label="Document actions">{speaking?<button onClick={()=>{window.speechSynthesis.cancel();setSpeaking(false);}}><VolumeX/>{t.stop}</button>:hasVoice&&(import.meta.env.VITE_TTS_PROVIDER||'browser')==='browser'?<button onClick={listen}><Volume2/>{t.listen}</button>:<button onClick={()=>announce(isHindi?'इस भाषा की आवाज़ इस फ़ोन पर उपलब्ध नहीं है।':'Voice is not available for this language on this phone.')}><Volume2/>{t.listen}</button>}<button onClick={()=>{setMoreOpen(true);document.querySelector('.more-details')?.scrollIntoView({behavior:'smooth'});makeDraft();}}><PencilLine/>{t.draftTitle}</button><button onClick={shareFamily}><Send/>{t.sendFamily}</button></nav>}
    <footer className="footer"><span>E-Kagaz</span><button type="button" className="clear-session" onClick={clearSession} disabled={!sessionReady}>{t.clearSession}</button><p>{t.footer}</p></footer><div className="toast" role="status" aria-live="polite" data-visible={Boolean(toast)}>{toast}</div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
