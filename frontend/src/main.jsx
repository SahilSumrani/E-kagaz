import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  FileText, Upload, X, ShieldCheck, Languages, Download, PencilLine, ExternalLink, Sun, Moon, Mic, MicOff, AudioLines,
  Copy, Send, CircleHelp, CalendarDays, CircleAlert, LoaderCircle, Bot, RotateCcw, Camera, MessageCircle, Volume2, VolumeX, ChevronDown, Check, Printer,
} from 'lucide-react';
import './styles.css';
import heroBannerImg from './assets/rural-family.webp';
import { errorCopyKey } from './api-errors.js';
import { buildFamilyShareUrl } from './share.js';
import { createLiveVoiceClient } from './live-voice.js';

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
    copy: 'Copy draft', download: 'Download draft', printPdf: 'Save as A4 PDF / Print', close: 'Close', copied: 'Draft copied.',
    draftFormatFormal: 'Standard Official', draftFormatGovt: 'Indian Govt. Format', voiceDraftReady: 'Reply draft prepared from voice.',
    draftBuilding: 'Building formal A4 letter…', draftPreviewTab: 'A4 Preview', draftEditTab: 'Edit Text',
    fieldName: 'Your Name', fieldAddress: 'Your Address', fieldPhone: 'Phone / Account No.', fieldDate: 'Date',
    openA4Preview: 'Open A4 Letter Canvas',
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
    readAloud: 'Read Aloud',
    shareSummary: 'Share Summary',
    sampleDocTag: 'Sample document',
    stages: ['Understand', 'Verify', 'Plan', 'Prepare', 'Act', 'Track'],
    autoVoiceLabel: 'Auto-brief in voice after analysis (Gemini Live)',
    liveVoiceTitle: 'Gemini Live Voice Assistant',
    liveStart: 'Start Live Voice Brief',
    liveStop: 'Stop Voice',
    liveRebrief: 'Re-brief',
    liveMicOn: 'Speak (Mic On)',
    liveMicOff: 'Mute Mic',
    liveConnecting: 'Connecting live voice…',
    liveBriefing: 'Preparing spoken brief…',
    liveSpeaking: 'Speaking brief…',
    liveListening: 'Listening — ask any question about this document',
    liveReady: 'Voice ready — tap Speak or Re-brief',
    liveIdle: 'Tap Start Live Voice Brief to hear a summary and ask questions aloud.',
    liveMicError: 'Microphone access was denied. Check browser permissions and try again.',
    heroSteps: ['1. Direct Camera Scan', '2. Saved Locally', '3. Instant AI & Voice Brief'],
    liveCamOpen: 'Open Camera Scanner',
    liveCamCapture: 'Capture & Analyze Now',
    liveCamClose: 'Close Camera',
    liveCamAuto: 'Auto-open camera on startup',
    liveCamStarting: 'Starting camera…',
    liveCamUnavailable: 'Camera access unavailable — use Take photo or Choose file below.',
    recentTitle: 'Recent Scans (Saved Locally)',
    recentClear: 'Clear history',
    recentSavedTag: 'Saved in browser',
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
    copy: 'मसौदा कॉपी करें', download: 'मसौदा डाउनलोड करें', printPdf: 'A4 PDF सेव / प्रिंट करें', close: 'बंद करें', copied: 'मसौदा कॉपी हो गया।',
    draftFormatFormal: 'सामान्य औपचारिक', draftFormatGovt: 'भारतीय सरकारी प्रारूप', voiceDraftReady: 'आवाज़ से जवाब का पत्र तैयार हो गया है।',
    draftBuilding: 'A4 औपचारिक पत्र तैयार हो रहा है…', draftPreviewTab: 'A4 प्रीव्यू', draftEditTab: 'टेक्स्ट बदलें',
    fieldName: 'आपका नाम', fieldAddress: 'आपका पता', fieldPhone: 'फ़ोन / खाता संख्या', fieldDate: 'तारीख़',
    openA4Preview: 'A4 पत्र कैनवास खोलें',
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
    readAloud: 'सुनकर समझें',
    shareSummary: 'सारांश भेजें',
    sampleDocTag: 'नमूना दस्तावेज़',
    stages: ['समझें', 'जाँचें', 'योजना', 'तैयारी', 'कदम', 'ट्रैक'],
    autoVoiceLabel: 'दस्तावेज़ जाँच के बाद अपने-आप बोलकर समझाएँ (Gemini Live)',
    liveVoiceTitle: 'Gemini लाइव आवाज़ सहायक',
    liveStart: 'लाइव आवाज़ में सुनें',
    liveStop: 'आवाज़ रोकें',
    liveRebrief: 'फिर से सुनाएँ',
    liveMicOn: 'माइक चालू करें (बोलें)',
    liveMicOff: 'माइक बंद करें',
    liveConnecting: 'लाइव आवाज़ जुड़ रही है…',
    liveBriefing: 'सारांश बोलने की तैयारी…',
    liveSpeaking: 'दस्तावेज़ समझाया जा रहा है…',
    liveListening: 'सुन रहा हूँ — इस दस्तावेज़ के बारे में बोलकर पूछें',
    liveReady: 'तैयार — माइक चालू करें या फिर से सुनें',
    liveIdle: 'सारांश सुनने और बोलकर सवाल पूछने के लिए लाइव आवाज़ शुरू करें।',
    liveMicError: 'माइक की अनुमति नहीं मिली। ब्राउज़र सेटिंग जाँचकर फिर कोशिश करें।',
    heroSteps: ['1. सीधा कैमरा स्कैन', '2. ब्राउज़र में सुरक्षित', '3. तुरंत AI और आवाज़ में सारांश'],
    liveCamOpen: 'कैमरा स्कैनर खोलें',
    liveCamCapture: 'फ़ोटो खींचें और तुरंत जाँचें',
    liveCamClose: 'कैमरा बंद करें',
    liveCamAuto: 'वेबसाइट खुलते ही कैमरा चालू करें',
    liveCamStarting: 'कैमरा शुरू हो रहा है…',
    liveCamUnavailable: 'कैमरा उपलब्ध नहीं है — नीचे फ़ोटो लें या फ़ाइल चुनें।',
    recentTitle: 'हाल के स्कैन (ब्राउज़र में सुरक्षित)',
    recentClear: 'इतिहास हटाएँ',
    recentSavedTag: 'लोकल स्टोरेज में सुरक्षित',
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

function renderInlineText(line) {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part.replace(/\*/g, '');
  });
}

function FormattedChatMessage({ text }) {
  const lines = String(text || '').split(/\r?\n/);
  const blocks = [];
  let bullets = [];
  const flushBullets = (keyPrefix) => {
    if (bullets.length > 0) {
      blocks.push(
        <ul className="chat-bullets" key={`ul-${keyPrefix}`}>
          {bullets.map((item, idx) => <li key={idx}>{renderInlineText(item)}</li>)}
        </ul>
      );
      bullets = [];
    }
  };
  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(idx);
      return;
    }
    const bulletMatch = trimmed.match(/^(?:[*\-•])\s+(.*)$/);
    if (bulletMatch) {
      bullets.push(bulletMatch[1]);
      return;
    }
    flushBullets(idx);
    blocks.push(<p key={`p-${idx}`}>{renderInlineText(trimmed)}</p>);
  });
  flushBullets('end');
  return <div className="chat-message-body">{blocks}</div>;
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

const RECENT_SCANS_KEY = 'ekagaz-recent-scans';
const ACTIVE_SCAN_KEY = 'ekagaz-active-scan';

function loadSavedScans() {
  try {
    const raw = localStorage.getItem(RECENT_SCANS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function loadActiveScan() {
  try {
    const raw = localStorage.getItem(ACTIVE_SCAN_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.analysis && typeof parsed.analysis === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function EmptyResult({ t, savedScans, onOpenSaved, onClearSaved }) {
  return <section className="empty-result-wrap" aria-live="polite">
    <div className="empty-result">
      <FileText size={26} strokeWidth={1.6} aria-hidden="true" />
      <div>
        <h2>{t.emptyTitle}</h2>
        <p>{t.emptyText}</p>
      </div>
    </div>
    {savedScans.length > 0 && <section className="recent-scans" aria-label={t.recentTitle}>
      <header className="recent-head">
        <h3>{t.recentTitle}</h3>
        <button type="button" className="button secondary-button recent-clear-btn" onClick={onClearSaved}>{t.recentClear}</button>
      </header>
      <div className="recent-grid">
        {savedScans.map((item) => <button key={item.id} type="button" className="recent-card" onClick={() => onOpenSaved(item)}>
          <div className="recent-card-top">
            <strong>{item.document_type || 'Document'}</strong>
            <span className={`recent-badge urgency-${(item.urgency || 'unknown').toLowerCase()}`}>{item.urgency || 'REVIEW'}</span>
          </div>
          <p>{[item.amount, item.deadline].filter(Boolean).join(' · ') || item.sender || t.recentSavedTag}</p>
          <small>{new Date(item.savedAt).toLocaleString()}</small>
        </button>)}
      </div>
    </section>}
  </section>;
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
  const [draft, setDraft] = useState(''); const [draftLetter, setDraftLetter] = useState(null); const [draftFormat, setDraftFormat] = useState('govt_indian'); const [draftLoading, setDraftLoading] = useState(false); const [draftModalOpen, setDraftModalOpen] = useState(false); const [draftEditMode, setDraftEditMode] = useState(false); const [draftEditedManually, setDraftEditedManually] = useState(false); const [draftFields, setDraftFields] = useState({ name: '', address: '', phone: '', date: '' }); const [busy, setBusy] = useState(false);
  const [csrfToken, setCsrfToken] = useState(''); const [sessionReady, setSessionReady] = useState(false); const [sessionError, setSessionError] = useState('');
  const [consent, setConsent] = useState(() => localStorage.getItem('ekagaz-consent') === 'true');
  const [autoOpenCamera, setAutoOpenCamera] = useState(() => localStorage.getItem('ekagaz-auto-camera') === 'true');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [savedScans, setSavedScans] = useState(() => loadSavedScans());
  const [showReviewLangs, setShowReviewLangs] = useState(false);
  const [chatOpen, setChatOpen] = useState(false); const [moreOpen, setMoreOpen] = useState(false); const [speaking, setSpeaking] = useState(false); const [voices, setVoices] = useState([]);
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [autoVoiceBrief, setAutoVoiceBrief] = useState(() => localStorage.getItem('ekagaz-auto-voice') !== 'false');
  const [liveState, setLiveState] = useState('idle');
  const [liveMicOn, setLiveMicOn] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState([]);
  const inputRef = useRef(null); const cameraRef = useRef(null); const videoRef = useRef(null); const camStreamRef = useRef(null); const resultHeadingRef = useRef(null); const toastTimer = useRef(null); const liveRef = useRef(null); const csrfRef = useRef(''); const langPickerRef = useRef(null);
  const t = copy[language === 'Hindi' ? 'hi' : 'en']; const isHindi = language === 'Hindi';

  function persistScan(nextAnalysis, lang = outputLanguage) {
    if (!nextAnalysis || typeof nextAnalysis !== 'object') return;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedAt: Date.now(),
      language: lang,
      document_type: nextAnalysis.document_type,
      sender: nextAnalysis.sender,
      amount: nextAnalysis.amount,
      deadline: nextAnalysis.deadline,
      urgency: nextAnalysis.urgency,
      analysis: nextAnalysis,
    };
    try { localStorage.setItem(ACTIVE_SCAN_KEY, JSON.stringify({ analysis: nextAnalysis, language: lang, savedAt: entry.savedAt })); } catch {}
    setSavedScans(prev => {
      const next = [entry, ...prev.filter(x => x.document_type !== entry.document_type || x.amount !== entry.amount)].slice(0, 5);
      try { localStorage.setItem(RECENT_SCANS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  function clearSavedScans() {
    setSavedScans([]);
    try {
      localStorage.removeItem(RECENT_SCANS_KEY);
      localStorage.removeItem(ACTIVE_SCAN_KEY);
    } catch {}
  }

  async function openSavedScan(item) {
    if (!item?.analysis) return;
    stopCamera();
    clearChat();
    setError('');
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview('');
    const targetLang = item.language || outputLanguage;
    setOutputLanguage(targetLang);
    setAnalysis(item.analysis);
    setCaseId('');
    try { localStorage.setItem(ACTIVE_SCAN_KEY, JSON.stringify({ analysis: item.analysis, language: targetLang, savedAt: item.savedAt || Date.now() })); } catch {}
    try {
      const { response } = await fetchWithSession('/api/restore', (tok) => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': tok },
        body: JSON.stringify({ analysis: item.analysis }),
      }));
      if (response.ok) {
        const d = await response.json();
        setAnalysis(d.analysis);
        setCaseId(d.case_id);
      }
    } catch {
      // Offline / localStorage-only review still remains viewable.
    }
  }

  async function ensureSession(force = false) {
    if (!force && csrfRef.current) return csrfRef.current;
    const r = await fetch('/api/session', { method: 'POST' });
    const d = await readApiResponse(r, t, t.sessionError);
    csrfRef.current = d.csrf_token;
    setCsrfToken(d.csrf_token);
    setSessionReady(true);
    setSessionError('');
    return d.csrf_token;
  }

  function stopCamera() {
    if (camStreamRef.current) {
      for (const track of camStreamRef.current.getTracks()) track.stop();
      camStreamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
    setCameraReady(false);
  }

  async function startCamera(silent = false) {
    if (!navigator.mediaDevices?.getUserMedia) {
      if (!silent) setCameraError(t.liveCamUnavailable);
      return;
    }
    stopCamera();
    setCameraError('');
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 }, height: { ideal: 1200 } },
        audio: false,
      });
      camStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraReady(true);
    } catch {
      stopCamera();
      if (!silent) setCameraError(t.liveCamUnavailable);
    }
  }

  async function captureFromCamera() {
    const video = videoRef.current;
    if (!cameraOpen || !cameraReady || !video || !video.videoWidth || !video.videoHeight) return;
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d', { alpha: false }).drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) return;
    const scannedFile = new File([blob], `scan-${Date.now()}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
    stopCamera();
    setConsent(true);
    try { localStorage.setItem('ekagaz-consent', 'true'); } catch {}
    setDocument(scannedFile, true);
  }

  useEffect(() => { localStorage.setItem('ekagaz-ui-language', language); document.documentElement.lang = isHindi ? 'hi' : 'en'; }, [language, isHindi]);
  useEffect(() => {
    localStorage.setItem('ekagaz-theme', theme);
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E1714' : '#F0F0E2');
  }, [theme]);
  useEffect(() => { localStorage.setItem('ekagaz-output-language', outputLanguage); }, [outputLanguage]);
  useEffect(() => { localStorage.setItem('ekagaz-auto-voice', String(autoVoiceBrief)); }, [autoVoiceBrief]);
  useEffect(() => { localStorage.setItem('ekagaz-consent', String(consent)); }, [consent]);
  useEffect(() => { localStorage.setItem('ekagaz-auto-camera', String(autoOpenCamera)); }, [autoOpenCamera]);
  useEffect(() => {
    let active = true;
    ensureSession(true).catch(() => { if (active) setSessionError(t.sessionError); });
    fetch('/api/live/status').then(r => r.ok ? r.json() : null).then(d => { if (active && d) setLiveAvailable(Boolean(d.available)); }).catch(() => {});
    const savedActive = loadActiveScan();
    if (savedActive) {
      openSavedScan(savedActive);
    } else if (autoOpenCamera && !file) {
      startCamera(true);
    }
    return () => { active = false; stopCamera(); };
  }, []);
  useEffect(() => { if (cameraOpen && camStreamRef.current && videoRef.current && !videoRef.current.srcObject) { videoRef.current.srcObject = camStreamRef.current; videoRef.current.play().catch(() => {}); } }, [cameraOpen]);
  useEffect(() => { if (!('speechSynthesis' in window)) return; const refresh=()=>setVoices(window.speechSynthesis.getVoices()); refresh(); window.speechSynthesis.addEventListener('voiceschanged',refresh); return()=>window.speechSynthesis.removeEventListener('voiceschanged',refresh); }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (draftModalOpen) setDraftModalOpen(false);
        if (chatOpen) setChatOpen(false);
        if (showReviewLangs) setShowReviewLangs(false);
      }
    };
    const onPointerDown = (e) => {
      if (showReviewLangs && langPickerRef.current && !langPickerRef.current.contains(e.target)) {
        setShowReviewLangs(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [chatOpen, showReviewLangs, draftModalOpen]);
  useEffect(() => { if (analysis && resultHeadingRef.current) { resultHeadingRef.current.focus({preventScroll:true}); resultHeadingRef.current.scrollIntoView({behavior:'smooth',block:'start'}); } }, [Boolean(analysis)]);
  useEffect(() => () => { if(preview)URL.revokeObjectURL(preview); clearTimeout(toastTimer.current); if('speechSynthesis'in window)window.speechSynthesis.cancel(); liveRef.current?.stop(); liveRef.current=null; stopCamera(); }, [preview]);
  function announce(message){setToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),2800);}
  function stopLiveVoice(){liveRef.current?.stop();liveRef.current=null;setLiveState('idle');setLiveMicOn(false);}
  function startLiveVoice(targetCaseId=caseId, targetLang=outputLanguage, targetCsrf=csrfRef.current||csrfToken){
    if(!liveAvailable||!targetCaseId||!targetCsrf)return;
    stopLiveVoice();
    if('speechSynthesis'in window){window.speechSynthesis.cancel();setSpeaking(false);}
    setLiveTranscript([]);
    const client=createLiveVoiceClient({
      caseId:targetCaseId,
      csrfToken:targetCsrf,
      language:targetLang,
      onState:(next)=>{setLiveState(next);if(next==='closed'||next==='idle')setLiveMicOn(false);},
      onTranscript:({role,text})=>{
        setLiveTranscript(prev=>{
          if(prev.length>0&&prev[prev.length-1].role===role){
            const updated=[...prev];
            updated[updated.length-1]={role,text:updated[updated.length-1].text+text};
            return updated;
          }
          return [...prev.slice(-5),{role,text}];
        });
      },
      onDraftGenerating:()=>{setDraftModalOpen(true);setDraftEditMode(false);setDraftLoading(true);},
      onDraft:({draft:nextDraft,format:nextFmt,letter:nextLetter})=>{
        setDraftLoading(false);
        if(nextFmt)setDraftFormat(nextFmt);
        setDraft(nextDraft||'');
        setDraftLetter(nextLetter||null);
        setDraftEditedManually(false);
        setDraftEditMode(false);
        setDraftModalOpen(true);
        announce(t.voiceDraftReady);
      },
      onError:(msg)=>{announce(msg);},
    });
    liveRef.current=client;
    client.start();
  }
  async function toggleLiveMic(){
    if(!liveRef.current){startLiveVoice();return;}
    if(liveMicOn){liveRef.current.stopMic();setLiveMicOn(false);return;}
    try{const ok=await liveRef.current.startMic();if(ok)setLiveMicOn(true);}catch{announce(t.liveMicError);}
  }
  function clearChat(){stopLiveVoice();setLiveTranscript([]);setQuestion('');setQuestionCount(0);setCaseExpired(false);setChatMessages([]);setDraft('');setDraftLetter(null);setDraftFormat('govt_indian');setDraftModalOpen(false);setDraftEditMode(false);setDraftEditedManually(false);setChatOpen(false);setShowReviewLangs(false);}
  function setDocument(next, autoSend=false){
    if(!next)return;
    if(!ACCEPTED.has(next.type)){announce(t.unsupportedFile);return;}
    if(next.size>MAX_BYTES){announce(t.oversizedFile);return;}
    stopCamera();
    if(preview)URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(next.type.startsWith('image/')?URL.createObjectURL(next):'');
    setAnalysis(null);setCaseId('');setError('');clearChat();setMoreOpen(false);
    if(autoSend){
      analyze(outputLanguage, next, true);
    }
  }
  function clearDocument(){try{localStorage.removeItem(ACTIVE_SCAN_KEY);}catch{}if(preview)URL.revokeObjectURL(preview);setPreview('');setFile(null);setAnalysis(null);setCaseId('');setError('');clearChat();if(inputRef.current)inputRef.current.value='';if(cameraRef.current)cameraRef.current.value='';}
  async function compressedUpload(source){if(!source.type.startsWith('image/'))return source;try{const bitmap=await createImageBitmap(source);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));return blob?new File([blob],source.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:Date.now()}):source;}catch{return source;}}
  async function fetchWithSession(url, initFactory, retry=true){
    let token=await ensureSession();
    let response=await fetch(url, initFactory(token));
    if(retry&&(response.status===401||response.status===403)){
      token=await ensureSession(true);
      response=await fetch(url, initFactory(token));
    }
    return { response, token };
  }
  async function analyze(target=outputLanguage, targetFile=file, targetConsent=consent){
    if(!targetFile){announce(t.explainFirst);return;}
    if(!targetConsent){announce(t.consent);return;}
    setLoading(true);setError('');setAnalysis(null);setCaseId('');clearChat();
    try{
      const upload=await compressedUpload(targetFile);
      const makeBody=()=>{const f=new FormData();f.append('file',upload);f.append('language',target);f.append('consent','true');return f;};
      const { response, token } = await fetchWithSession('/api/analyze', (tok)=>({method:'POST',headers:{'X-CSRF-Token':tok},body:makeBody()}));
      const data=await readApiResponse(response,t,t.requestFail);
      if(data.analysis?.readable===false){setError(t.unreadable);return;}
      setAnalysis(data.analysis);setCaseId(data.case_id);persistScan(data.analysis);
      announce(isHindi?'दस्तावेज़ की जानकारी तैयार है।':'Document review is ready.');
      if(liveAvailable&&autoVoiceBrief)startLiveVoice(data.case_id,target,tokOr(token));
    }catch(e){setError(safeErrorMessage(e,t.requestFail));}finally{setLoading(false);}
  }
  function tokOr(tok){return tok||csrfRef.current;}
  async function loadSample(sampleId){
    stopCamera();
    setLoading(true);setError('');setAnalysis(null);setCaseId('');setFile(null);setPreview('');clearChat();setMoreOpen(false);
    try{
      const { response, token } = await fetchWithSession('/api/sample', (tok)=>({method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':tok},body:JSON.stringify({sample_id:sampleId,language:outputLanguage})}));
      const data=await readApiResponse(response,t,t.requestFail);
      setAnalysis(data.analysis);setCaseId(data.case_id);persistScan(data.analysis);
      announce(isHindi?'नमूना दस्तावेज़ तैयार है।':'Sample document review is ready.');
      if(liveAvailable&&autoVoiceBrief)startLiveVoice(data.case_id,outputLanguage,tokOr(token));
    }catch(e){setError(safeErrorMessage(e,t.requestFail));}finally{setLoading(false);}
  }
  async function makeDraft(nextFormat=draftFormat){
    if(!caseId||busy||caseExpired)return;
    setDraftModalOpen(true);
    setDraftEditMode(false);
    setDraftLoading(true);setBusy(true);
    try{
      const { response }=await fetchWithSession('/api/draft',(tok)=>({method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':tok},body:JSON.stringify({case_id:caseId,language:outputLanguage,format:nextFormat})}));
      const d=await readApiResponse(response,t,t.requestFail);
      setDraft(d.draft||'');
      setDraftLetter(d.letter||null);
      setDraftEditedManually(false);
      if(d.format)setDraftFormat(d.format);
    }catch(e){handleCaseError(e);announce(safeErrorMessage(e,t.requestFail));}finally{setDraftLoading(false);setBusy(false);}
  }
  function openOrMakeDraft(){
    if(draft){setDraftModalOpen(true);return;}
    makeDraft(draftFormat);
  }
  function applyFieldSubstitutions(text){
    let out=String(text||'');
    if(draftFields.name.trim()) out=out.replace(/\[(?:Your Name|आपका नाम|Name)\]/gi,draftFields.name.trim());
    if(draftFields.address.trim()) out=out.replace(/\[(?:Your Address|आपका पता|Address)\]/gi,draftFields.address.trim());
    if(draftFields.phone.trim()) out=out.replace(/\[(?:Phone Number|Phone \/ Account Number|Phone \/ Consumer No\.|संपर्क नंबर|फ़ोन \/ खाता संख्या|Consumer \/ Account Number)\]/gi,draftFields.phone.trim());
    if(draftFields.date.trim()) out=out.replace(/\[(?:Date|तारीख़)\]/gi,draftFields.date.trim());
    return out;
  }
  const effectiveDraft=applyFieldSubstitutions(draft);
  const resolvedLetter=draftLetter?{
    ...draftLetter,
    sender_name:draftFields.name.trim()||draftLetter.sender_name,
    sender_address:draftFields.address.trim()||draftLetter.sender_address,
    date_text:draftFields.date.trim()||draftLetter.date_text,
    signature_name:draftFields.name.trim()||draftLetter.signature_name,
    signature_meta:draftFields.phone.trim()||draftLetter.signature_meta,
    paragraphs:(draftLetter.paragraphs||[]).map(p=>applyFieldSubstitutions(p)),
    subject:applyFieldSubstitutions(draftLetter.subject||''),
  }:null;
  function handleCaseError(e){if(e?.code==='case_expired'||e?.code==='session_required'||e?.code==='not_found'){setCaseExpired(true);setChatOpen(false);}if(e?.code==='chat_limit_reached'){setQuestionCount(12);}}
  async function askQuestion(value=question){const text=value.trim();if(!text||!caseId||asking||caseExpired||questionCount>=12)return;setAsking(true);setChatMessages(m=>[...m,{role:'user',text}]);try{const { response }=await fetchWithSession('/api/chat',(tok)=>({method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':tok},body:JSON.stringify({case_id:caseId,language:outputLanguage,question:text})}));const d=await readApiResponse(response,t,t.requestFail);setQuestionCount(n=>n+1);setQuestion('');setChatMessages(m=>[...m,{role:'assistant',text:d.answer}]);}catch(e){handleCaseError(e);setChatMessages(m=>[...m,{role:'assistant',text:safeErrorMessage(e,t.requestFail)}]);}finally{setAsking(false);}}
  async function translate(value){
    setOutputLanguage(value);
    if(!analysis||!caseId||value===outputLanguage)return;
    const liveWasActive=Boolean(liveRef.current);
    setBusy(true);
    try{
      const { response }=await fetchWithSession('/api/translate',(tok)=>({method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':tok},body:JSON.stringify({case_id:caseId,language:value})}));
      const d=await readApiResponse(response,t,t.requestFail);
      setAnalysis(d.analysis);
      persistScan(d.analysis,value);
      if(liveWasActive&&liveAvailable){startLiveVoice(caseId,value);}
    }catch(e){handleCaseError(e);announce(safeErrorMessage(e,t.requestFail));}finally{setBusy(false);}
  }
  function download(name,text){const u=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  async function copyDraft(){try{await navigator.clipboard.writeText(effectiveDraft);announce(t.copied);}catch{announce(effectiveDraft);}}
  function summaryText(){return [analysis?.document_type,analysis?.amount&&`${t.amount}: ${analysis.amount}`,analysis?.deadline&&`${t.deadline}: ${analysis.deadline}`,...(analysis?.next_steps||analysis?.checklist||[])].filter(Boolean).join('\n');}
  function shareFamily(){const url=buildFamilyShareUrl(summaryText());window.open(url,'_blank','noopener,noreferrer');}
  function listen(){if(!('speechSynthesis'in window))return;const lang=OUTPUT_LANGUAGES.find(x=>x.value===outputLanguage);const locale=({Hindi:'hi-IN',English:'en-IN',Bengali:'bn-IN',Gujarati:'gu-IN',Kannada:'kn-IN',Malayalam:'ml-IN',Marathi:'mr-IN',Odia:'or-IN',Punjabi:'pa-IN',Tamil:'ta-IN',Telugu:'te-IN',Urdu:'ur-IN',Hinglish:'hi-IN'})[outputLanguage]||'en-IN';const voice=voices.find(v=>v.lang.toLowerCase()===locale.toLowerCase())||voices.find(v=>v.lang.toLowerCase().startsWith(locale.split('-')[0]));if(!voice){announce(isHindi?'इस भाषा की आवाज़ इस फ़ोन पर उपलब्ध नहीं है।':'Voice is not available for this language on this phone.');return;}const text=[analysis.document_type,analysis.amount,analysis.deadline,...(analysis.next_steps||analysis.checklist||[])].filter(Boolean).join('. ');const utterance=new SpeechSynthesisUtterance(text);utterance.voice=voice;utterance.lang=locale;utterance.rate=.9;utterance.onend=()=>setSpeaking(false);utterance.onerror=()=>setSpeaking(false);window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);setSpeaking(true);}
  async function clearSession(){try{const tok=csrfRef.current||csrfToken;if(tok){await fetch('/api/session',{method:'DELETE',headers:{'X-CSRF-Token':tok}}).catch(()=>{});}clearDocument();setConsent(false);csrfRef.current='';setCsrfToken('');setSessionReady(false);await ensureSession(true);}catch{announce(t.requestFail);}}
  function changeUiLanguage(){setLanguage(isHindi?'English':'Hindi');}
  function toggleTheme(){setTheme(cur=>cur==='dark'?'light':'dark');}
  function triggerListen(){
    if(speaking){window.speechSynthesis.cancel();setSpeaking(false);return;}
    if(hasVoice&&(import.meta.env.VITE_TTS_PROVIDER||'browser')==='browser'){listen();return;}
    announce(isHindi?'इस भाषा की आवाज़ इस फ़ोन पर उपलब्ध नहीं है।':'Voice is not available for this language on this phone.');
  }
  const urgency=(analysis?.urgency||'UNKNOWN').toUpperCase();const daysLabel=analysis?.days_left===null||analysis?.days_left===undefined?'':analysis.days_left<0?(isHindi?`${Math.abs(analysis.days_left)} दिन बीत गए · तारीख़ निकल चुकी है`:`${Math.abs(analysis.days_left)} days overdue · The date has passed`):(isHindi?`${analysis.days_left} दिन बाकी`:`${analysis.days_left} days left`);const urgencyText=urgency==='OVERDUE'?t.overdue:urgency==='URGENT'?t.urgent:urgency==='IGNORE'?t.ignore:urgency==='UNKNOWN'?t.unknown:t.soon;const steps=(analysis?.next_steps?.length?analysis.next_steps:analysis?.checklist||[]).slice(0,3);const voicePrefix=({Hindi:'hi',English:'en',Bengali:'bn',Gujarati:'gu',Kannada:'kn',Malayalam:'ml',Marathi:'mr',Odia:'or',Punjabi:'pa',Tamil:'ta',Telugu:'te',Urdu:'ur',Hinglish:'hi'})[outputLanguage]||'en';const hasVoice=voices.some(v=>v.lang.toLowerCase().startsWith(voicePrefix));
  const stageStates=analysis?[true,analysis.evidence_status==='verified'||Boolean(analysis.evidence?.length||analysis.deadline_evidence),Boolean(steps.length||analysis.deadline),Boolean(draft||moreOpen),Boolean(analysis.official_route||speaking),false]:[];
  const activeStageIdx=stageStates.reduce((acc,done,idx)=>(done?idx:acc),0);
  const activeOutputLabel=OUTPUT_LANGUAGES.find(o=>o.value===outputLanguage)?.label||outputLanguage;
  const liveActive=liveState!=='idle'&&liveState!=='closed';
  return <div className={`app-shell ${draft?'has-draft-print':''}`}><header className="topbar"><a className="brand" href="#top" aria-label="E-Kagaz"><span className="brand-mark"><FileText size={19}/></span><span>E-Kagaz</span></a><div className="top-actions"><span className="nav-label">{t.nav}</span><button type="button" className="theme-button" onClick={toggleTheme} aria-label={theme==='dark'?t.themeToLight:t.themeToDark} title={theme==='dark'?t.themeToLight:t.themeToDark}>{theme==='dark'?<Sun size={16} aria-hidden="true"/>:<Moon size={16} aria-hidden="true"/>}<span className="theme-label">{theme==='dark'?t.themeToLight:t.themeToDark}</span></button><button type="button" className="language-button" onClick={changeUiLanguage}><Languages size={16}/>{t.lang}</button></div></header>
    <main id="top" className={`main-content ${analysis?'has-result':''} ${chatOpen?'has-chat-open':''}`}>
      {!analysis?<><section className={`hero-banner ${loading?'is-compact':''}`} aria-labelledby="hero-title"><div className="hero-visual"><img loading="eager" decoding="async" src={heroBannerImg} alt=""/></div><div className="hero-copy"><h1 id="hero-title">{t.title}</h1><p>{t.intro}</p><div className="hero-steps">{t.heroSteps.map((s,i)=><span key={i}>{s}</span>)}</div></div></section>
      <section className="start-intro"><h2>{t.add}</h2><p>{t.fileHint}</p></section></>:<header className="review-top-bar">
        <div className="review-top-left">
          <div className="review-doc-pill">
            <FileText size={16} aria-hidden="true"/>
            <h1 ref={resultHeadingRef} tabIndex="-1" className="review-doc-title" title={file?.name||analysis.document_type||t.resultTitle}>{file?.name||analysis.document_type||t.resultTitle}</h1>
            {busy&&<span className="reading-status"><LoaderCircle size={14} className="spin"/> {t.reading}</span>}
            <button type="button" className="button secondary-button review-change-btn" onClick={clearDocument}>{t.change}</button>
          </div>
          <ol className="review-stepper" aria-label={isHindi?'दस्तावेज़ प्रक्रिया के चरण':'Document review stages'}>
            {t.stages.map((label,idx)=><li key={label} className={`${stageStates[idx]?'is-active':''} ${idx===activeStageIdx?'is-current':''}`} aria-current={idx===activeStageIdx?'step':undefined}><span className="stage-node" aria-hidden="true">{stageStates[idx]&&idx<activeStageIdx?<Check size={11} strokeWidth={2.6}/>:idx+1}</span><span className="stage-label">{label}</span></li>)}
          </ol>
        </div>
        <div className="review-top-right" ref={langPickerRef}>
          <div className="top-lang-picker" role="group" aria-label={t.explainIn}>
            {OUTPUT_LANGUAGES.slice(0,2).map(o=><button key={o.value} type="button" className={`lang-pill ${outputLanguage===o.value?'selected':''}`} aria-pressed={outputLanguage===o.value} onClick={()=>{setShowReviewLangs(false);translate(o.value);}} disabled={busy}>{o.label}</button>)}
            <div className="more-langs-anchor">
              <button type="button" className={`lang-pill ${OUTPUT_LANGUAGES.slice(2).some(x=>x.value===outputLanguage)?'selected':''}`} aria-expanded={showReviewLangs} onClick={()=>setShowReviewLangs(v=>!v)} disabled={busy}>{OUTPUT_LANGUAGES.slice(2).some(x=>x.value===outputLanguage)?activeOutputLabel:t.moreLanguages} <ChevronDown size={14}/></button>
              {showReviewLangs&&<div className="top-lang-popover" role="group" aria-label={t.moreLanguages}>
                {OUTPUT_LANGUAGES.slice(2).map(o=><button key={o.value} type="button" className={outputLanguage===o.value?'selected':''} aria-pressed={outputLanguage===o.value} onClick={()=>{setShowReviewLangs(false);translate(o.value);}} disabled={busy}>{o.label}</button>)}
              </div>}
            </div>
          </div>
        </div>
      </header>}
      <div className={`workspace ${analysis?'has-analysis':''} ${file?'has-file':''} ${loading?'is-loading':''}`}>
        <aside className={`upload-panel ${analysis?'is-collapsed':''} ${isDragging?'is-dragging':''}`} aria-label={t.add} onDragOver={e=>{if(analysis||loading)return;e.preventDefault();setIsDragging(true);}} onDragLeave={()=>setIsDragging(false)} onDrop={e=>{if(analysis||loading)return;e.preventDefault();setIsDragging(false);setDocument(e.dataTransfer?.files?.[0]);}}>
          {loading?<div className="collapsed-file"><span><FileText size={18}/>{file?.name||t.reading}</span><span className="reading-status">{t.reading}</span></div>:analysis?<div className="collapsed-review-rail">
            <div className="collapsed-preview">
              <span className="collapsed-thumb">{preview?<img src={preview} alt={file?.name||'Uploaded document'}/>:<FileText size={22} aria-hidden="true"/>}</span>
              <div className="collapsed-meta"><strong>{analysis.document_type||file?.name||t.sampleDocTag}</strong><small>{file?`${(file.size/1048576).toFixed(2)} MB · ${file.type==='application/pdf'?'PDF':'Image'}`:t.sampleDocTag}</small></div>
            </div>
            <div className="collapsed-actions" role="group" aria-label="Document actions">
              <button type="button" className="button secondary-button" onClick={triggerListen}>{speaking?<VolumeX size={16} aria-hidden="true"/>:<Volume2 size={16} aria-hidden="true"/>}<span>{speaking?t.stop:t.readAloud}</span></button>
              <button type="button" className="button secondary-button" onClick={openOrMakeDraft} disabled={!caseId||draftLoading||busy||caseExpired}><PencilLine size={16} aria-hidden="true"/><span>{t.draftTitle}</span></button>
              <button type="button" className="button secondary-button" onClick={()=>download('e-kagaz-summary.txt',summaryText())}><Download size={16} aria-hidden="true"/><span>{t.downloadSummary}</span></button>
              <button type="button" className="button secondary-button" onClick={shareFamily}><Send size={16} aria-hidden="true"/><span>{t.shareSummary}</span></button>
            </div>
            {liveAvailable&&caseId&&<section className={`live-voice-card state-${liveState} ${liveActive?'is-live-active':''}`} aria-live="polite">
              <div className="live-voice-head">
                <h3><AudioLines size={16} aria-hidden="true"/> <span>{t.liveVoiceTitle}</span> <span className="live-lang-tag">{activeOutputLabel}</span></h3>
                <span className={`live-status-pill ${liveActive?'is-active':''}`}>
                  {liveActive&&<span className="voice-waveform" aria-hidden="true"><i/><i/><i/><i/></span>}
                  <span>{liveState==='connecting'?t.liveConnecting:liveState==='briefing'?t.liveBriefing:liveState==='speaking'?t.liveSpeaking:liveState==='listening'?t.liveListening:liveState==='ready'?t.liveReady:t.liveIdle}</span>
                </span>
              </div>
              <div className="live-voice-actions">
                {liveState==='idle'||liveState==='closed'?<button type="button" className="button primary-button" onClick={()=>startLiveVoice()}><AudioLines size={16}/>{t.liveStart}</button>:<>
                  <button type="button" className={`button ${liveMicOn?'primary-button mic-live':'secondary-button'}`} onClick={toggleLiveMic}>{liveMicOn?<MicOff size={16}/>:<Mic size={16}/>}{liveMicOn?t.liveMicOff:t.liveMicOn}</button>
                  <button type="button" className="button secondary-button" onClick={()=>liveRef.current?.reBrief()}><RotateCcw size={15}/>{t.liveRebrief}</button>
                  <button type="button" className="button secondary-button" onClick={stopLiveVoice}><VolumeX size={15}/>{t.liveStop}</button>
                </>}
              </div>
              {liveTranscript.length>0&&<div className="live-transcript">{liveTranscript.map((item,idx)=><p key={idx} className={`live-line ${item.role}`}><strong>{item.role==='user'?(isHindi?'आप':'You'):'E-Kagaz'}:</strong> {item.text}</p>)}</div>}
            </section>}
          </div>:<>
            <div className="output-language"><span>{t.explainIn}</span><div className="language-chips">{OUTPUT_LANGUAGES.slice(0,2).map(o=><button key={o.value} type="button" className={outputLanguage===o.value?'selected':''} onClick={()=>translate(o.value)}>{o.label}</button>)}<button type="button" onClick={()=>setShowLanguages(v=>!v)} aria-expanded={showLanguages}>{t.moreLanguages}<ChevronDown size={15}/></button></div>{showLanguages&&<div className="language-chips extra-languages">{OUTPUT_LANGUAGES.slice(2).map(o=><button key={o.value} type="button" className={outputLanguage===o.value?'selected':''} onClick={()=>translate(o.value)}>{o.label}</button>)}</div>}</div>
            <input ref={cameraRef} className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={e=>setDocument(e.target.files?.[0])}/><input ref={inputRef} className="visually-hidden" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e=>setDocument(e.target.files?.[0])}/>
            {cameraOpen&&!file&&<div className="scanner-box">
              <div className="scanner-viewport">
                <video ref={videoRef} autoPlay playsInline muted/>
                {!cameraReady&&<div className="scanner-loading"><LoaderCircle size={20} className="spin"/><span>{t.liveCamStarting}</span></div>}
              </div>
              <div className="scanner-actions">
                <button type="button" className="button primary-button" onClick={captureFromCamera} disabled={!cameraReady}><Camera size={18}/>{t.liveCamCapture}</button>
                <button type="button" className="button secondary-button" onClick={stopCamera}><X size={17}/>{t.liveCamClose}</button>
              </div>
            </div>}
            {cameraError&&<p className="camera-note" role="status">{cameraError}</p>}
            {!file?<><div className="start-actions">{!cameraOpen&&<button type="button" className="button primary-button" onClick={()=>startCamera(false)}><Camera size={19}/>{t.liveCamOpen}</button>}<button type="button" className="button secondary-button" onClick={()=>cameraRef.current?.click()}><Camera size={18}/>{t.takePhoto}</button><button type="button" className="button secondary-button" onClick={()=>inputRef.current?.click()}><Upload size={18}/>{t.choosePhone}</button></div><p className="drop-hint">{t.dropHint}</p></>:<div className="selected-file"><span>{preview?<img src={preview} alt=""/>:<FileText size={22}/>}</span><div><strong>{file.name}</strong><small>{(file.size/1048576).toFixed(2)} MB</small></div><button type="button" className="icon-only" onClick={clearDocument} aria-label={t.remove}><X size={18}/></button></div>}
            <label className="consent-row"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{t.consent}</span></label>
            <label className="consent-row auto-voice-toggle"><input type="checkbox" checked={autoOpenCamera} onChange={e=>setAutoOpenCamera(e.target.checked)}/><span>{t.liveCamAuto}</span></label>
            {liveAvailable&&<label className="consent-row auto-voice-toggle"><input type="checkbox" checked={autoVoiceBrief} onChange={e=>setAutoVoiceBrief(e.target.checked)}/><span>{t.autoVoiceLabel}</span></label>}
            {file&&<button className="button primary-button analyze-button" type="button" onClick={()=>analyze()} disabled={!file||loading||!consent}>{loading?<LoaderCircle size={18} className="spin"/>:null}{loading?t.reading:t.explain}</button>}{sessionError&&<p role="alert">{sessionError}</p>}
            {!file&&<div className="sample-actions"><p>{t.sampleLabel}</p><div className="sample-buttons"><button type="button" className="button secondary-button" onClick={()=>loadSample('electricity_bill')} disabled={loading}>{t.trySampleBill}</button><button type="button" className="button secondary-button" onClick={()=>loadSample('land_record')} disabled={loading}>{t.trySampleLand}</button></div></div>}
            {!file&&<p className="privacy-once">{t.privacy}</p>}
          </>}
        </aside>
        <section className="results-panel" aria-label={t.resultTitle}>
          {loading?<SkeletonResult text={t.reading}/>:error?<div className="error-state" role="alert"><CircleAlert size={24}/><h2>{t.errorTitle}</h2><p>{error}</p><button type="button" className="button secondary-button" onClick={()=>error===t.unreadable?cameraRef.current?.click():analyze()}>{error===t.unreadable?t.takePhoto:t.retry}</button></div>:analysis?<div className={`review-layout ${chatOpen?'has-chat':''}`}><article className="record compact-record" aria-live="polite" lang={OUTPUT_LANGUAGES.find(o=>o.value===outputLanguage)?.locale||'hi'}>
            {caseExpired&&<div className="session-ended" role="status"><span>{t.ended}</span><button className="button" onClick={clearDocument}>{t.reviewAgain}</button></div>}
            <div className="bento-row bento-row-top">
              <section className="bento-card bento-summary">
                <h3>{t.whatIsThis}</h3>
                <p className="doc-identity"><strong>{analysis.document_type||t.noDetails}</strong>{analysis.sender&&analysis.sender!=='Not clear from this document'?` · ${analysis.sender}`:''}</p>
                <p>{analysis.simple_summary||analysis.explanation||t.noDetails}</p>
                {analysis.amount&&<div className="inline-amount"><span>{t.amountCard}</span><strong className="amount-value">{analysis.amount}</strong></div>}
              </section>
              <section className="bento-card bento-deadline deadline-card">
                <div className="bento-card-head">
                  <h3><CalendarDays size={16} aria-hidden="true"/> {t.deadlineCard}</h3>
                  <span className={`urgency-badge urgency-${urgency.toLowerCase()}`}>
                    {urgency==='OVERDUE'||urgency==='URGENT'?<CircleAlert size={13} aria-hidden="true"/>:<ShieldCheck size={13} aria-hidden="true"/>}
                    <span>{urgencyText}</span>
                  </span>
                </div>
                <p className="deadline-value">{analysis.deadline||(isHindi?'स्पष्ट तारीख़ नहीं':'No explicit date')}</p>
                {daysLabel&&<p className="deadline-days">{daysLabel}</p>}
                {analysis.deadline_evidence&&<blockquote><span>{isHindi?'दस्तावेज़ में लिखा है':'The document says'}: “{analysis.deadline_evidence}”</span><small>{analysis.deadline_evidence_verified===true?t.evidenceVerified:t.evidenceUnverified}</small></blockquote>}
                <p className="confirm-office">{t.confirmOffice}</p>
                {analysis.planning_warning?.includes('old notice')&&<p className="old-notice">{t.oldNotice}</p>}
              </section>
            </div>
            <div className={`bento-row bento-row-bottom ${analysis.official_route?'has-two':'single-col'}`}>
              <section className="bento-card bento-steps">
                <h3>{t.whatNext}</h3>
                <ol className="next-steps">{steps.map((step,i)=><li key={i}>{step}</li>)}</ol>
              </section>
              {analysis.official_route&&<section className="bento-card official-route-card">
                <h3><ShieldCheck size={17} aria-hidden="true"/> {t.officialRoute}</h3>
                <p><strong>{analysis.official_route.title}</strong></p>
                {analysis.official_route.steps?.length>0&&<ul className="detail-list official-steps">{analysis.official_route.steps.map((s,i)=><li key={i}>{s}</li>)}</ul>}
                {analysis.official_route.documents_needed?.length>0&&<p className="official-docs"><strong>{t.officialDocsNeeded}:</strong> {analysis.official_route.documents_needed.join(', ')}</p>}
                {analysis.official_route.helpline?.source_url&&<div className="official-route-footer"><a className="official-route-link" href={analysis.official_route.helpline.source_url} target="_blank" rel="noopener noreferrer"><span>{analysis.official_route.helpline.name||analysis.official_route.helpline.source_url}</span><ExternalLink size={14} aria-hidden="true"/></a><small>{t.lastChecked}: {analysis.official_route.last_verified}</small></div>}
              </section>}
            </div>

            <div className="bento-bottom-bar">
              <details className="more-details" open={moreOpen} onToggle={e=>setMoreOpen(e.currentTarget.open)}><summary>{t.moreDetails}</summary><div className="more-details-body"><ul className="detail-list">{analysis.key_details?.map((d,i)=><li key={i}>{d}</li>)}</ul>{analysis.evidence?.length>0&&<section><h3>{t.evidence}</h3><ul className="detail-list">{analysis.evidence.map((line,i)=><li key={i}>{line}<small className="evidence-mark">{analysis.evidence_verified?.[i]===true?t.evidenceVerified:t.evidenceUnverified}</small></li>)}</ul></section>}{analysis.checklist_evidence?.length>0&&<section><ul className="detail-list">{analysis.checklist_evidence.map((line,i)=><li key={i}>{line}<small className="evidence-mark">{analysis.checklist_evidence_verified?.[i]===true?t.evidenceVerified:t.evidenceUnverified}</small></li>)}</ul></section>}{analysis.deadline_evidence&&<small className="evidence-mark">{analysis.deadline_evidence_verified===true?t.evidenceVerified:t.evidenceUnverified}</small>}{draft&&<button type="button" className="button secondary-button" onClick={()=>setDraftModalOpen(true)}><FileText size={16} aria-hidden="true"/><span>{t.openA4Preview}</span></button>}</div></details>
              {caseId&&<button type="button" className="chat-trigger" onClick={()=>setChatOpen(v=>!v)} aria-expanded={chatOpen}><Bot size={18}/><span>{t.questions}</span>{questionCount>0&&<small className="chat-count-pill">{questionCount}/12</small>}</button>}
            </div>
            <p className="footer-note">{t.verify}</p>
          </article>
          {chatOpen&&<div className="drawer-backdrop" onClick={()=>setChatOpen(false)} aria-hidden="true"/>}
          <aside className={`questions-sidebar ${chatOpen?'open':''}`} aria-label={t.questions}><header><Bot size={20}/><h3>{t.questions}</h3><button type="button" className="icon-only close-chat" onClick={()=>setChatOpen(false)} aria-label={t.close}><X/></button></header>{caseExpired?<div className="chat-expired"><p>{t.ended}</p><button className="button" onClick={clearDocument}>{t.reviewAgain}</button></div>:<><div className="chat-thread" aria-live="polite">{chatMessages.map((m,i)=><div className={`chat-message ${m.role}`} key={i}>{m.role==='assistant'?<FormattedChatMessage text={m.text}/>:m.text}</div>)}{asking&&<div className="chat-message assistant">{t.reading}</div>}</div>{questionCount>=12&&<div className="chat-limit-banner" role="status"><p>{t.chatLimitNext}</p><button type="button" className="button secondary-button" onClick={clearDocument}>{t.reviewAgain}</button></div>}<div className="suggested-questions">{[t.askNext,t.askDeadline,t.askMeaning].map((q,i)=><button key={i} type="button" disabled={asking||questionCount>=12} onClick={()=>askQuestion([isHindi?'इस दस्तावेज़ के लिए मुझे अब क्या करना चाहिए?':'What should I do next with this document?',isHindi?'क्या इसमें अंतिम तारीख़ है?':'Is there a deadline?',isHindi?'इस दस्तावेज़ का क्या मतलब है?':'What does this document mean?'][i])}>{q}</button>)}</div><form className="question-form" onSubmit={e=>{e.preventDefault();askQuestion();}}><textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder={t.askHint} maxLength={500} rows={2} disabled={asking||questionCount>=12}/><button className="button" disabled={!question.trim()||asking||questionCount>=12}><Send size={17}/>{t.ask}</button></form><small>{questionCount}/12</small></>}</aside></div>:<EmptyResult t={t} savedScans={savedScans} onOpenSaved={openSavedScan} onClearSaved={clearSavedScans}/>}
        </section>
      </div>
    </main>
    {analysis&&caseId&&!chatOpen&&<button type="button" className="chat-fab" onClick={()=>setChatOpen(true)} aria-label={t.questions} title={t.questions}><Bot size={22} aria-hidden="true"/></button>}
    {analysis&&<nav className="mobile-actions" aria-label="Document actions"><button onClick={triggerListen}>{speaking?<VolumeX/>:<Volume2/>}{speaking?t.stop:t.listen}</button><button onClick={openOrMakeDraft}><PencilLine/>{t.draftTitle}</button><button onClick={shareFamily}><Send/>{t.sendFamily}</button></nav>}
    {draftModalOpen&&<div className="letter-modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setDraftModalOpen(false);}}>
      <section className="letter-modal" role="dialog" aria-modal="true" aria-label={t.draftTitle}>
        <header className="letter-modal-head">
          <div className="letter-modal-title-group">
            <FileText size={18} aria-hidden="true"/>
            <h2>{t.draftTitle}</h2>
            <div className="draft-format-pills" role="group" aria-label="Letter format">
              <button type="button" className={draftFormat==='govt_indian'?'selected':''} aria-pressed={draftFormat==='govt_indian'} disabled={draftLoading||busy} onClick={()=>{setDraftFormat('govt_indian');makeDraft('govt_indian');}}>{t.draftFormatGovt}</button>
              <button type="button" className={draftFormat==='formal'?'selected':''} aria-pressed={draftFormat==='formal'} disabled={draftLoading||busy} onClick={()=>{setDraftFormat('formal');makeDraft('formal');}}>{t.draftFormatFormal}</button>
            </div>
          </div>
          <div className="letter-modal-mode">
            <div className="draft-format-pills" role="group" aria-label="View mode">
              <button type="button" className={!draftEditMode?'selected':''} onClick={()=>setDraftEditMode(false)}>{t.draftPreviewTab}</button>
              <button type="button" className={draftEditMode?'selected':''} onClick={()=>setDraftEditMode(true)} disabled={!draft||draftLoading}>{t.draftEditTab}</button>
            </div>
            <button type="button" className="icon-only" onClick={()=>setDraftModalOpen(false)} aria-label={t.close}><X size={18}/></button>
          </div>
        </header>
        {!draftLoading&&draft&&<div className="letter-fields-bar">
          <input type="text" value={draftFields.name} onChange={e=>setDraftFields(f=>({...f,name:e.target.value}))} placeholder={t.fieldName} aria-label={t.fieldName}/>
          <input type="text" value={draftFields.address} onChange={e=>setDraftFields(f=>({...f,address:e.target.value}))} placeholder={t.fieldAddress} aria-label={t.fieldAddress}/>
          <input type="text" value={draftFields.phone} onChange={e=>setDraftFields(f=>({...f,phone:e.target.value}))} placeholder={t.fieldPhone} aria-label={t.fieldPhone}/>
          <input type="text" value={draftFields.date} onChange={e=>setDraftFields(f=>({...f,date:e.target.value}))} placeholder={t.fieldDate} aria-label={t.fieldDate}/>
        </div>}
        <div className="a4-stage">
          {draftLoading?<div className="a4-sheet a4-loading" aria-busy="true">
            <p className="loading-label"><LoaderCircle size={18} className="spin"/> <span>{t.draftBuilding}</span></p>
            <div className="skeleton skeleton-line short"/><div className="skeleton skeleton-line wide"/><div className="skeleton skeleton-line"/><div className="skeleton skeleton-line wide"/><div className="skeleton skeleton-line"/><div className="skeleton skeleton-line short"/>
          </div>:<>
            {draftEditMode&&<div className="a4-edit-wrap">
              <textarea className="a4-textarea" value={effectiveDraft} onChange={e=>{setDraft(e.target.value);setDraftEditedManually(true);}} rows={18}/>
            </div>}
            <article className={`a4-sheet format-${draftFormat} ${draftEditMode?'is-edit-hidden':''}`} lang={OUTPUT_LANGUAGES.find(o=>o.value===outputLanguage)?.locale||'hi'}>
            {draftEditedManually||!resolvedLetter?<pre className="a4-plain-flow">{effectiveDraft}</pre>:draftFormat==='govt_indian'?<>
              {(resolvedLetter.reference_line||resolvedLetter.department_header)&&<div className="a4-govt-header">
                {resolvedLetter.reference_line&&<p className="a4-ref">{resolvedLetter.reference_line}</p>}
                {resolvedLetter.department_header&&<p className="a4-dept">{resolvedLetter.department_header}</p>}
              </div>}
              <div className="a4-sender-right">
                <p>{resolvedLetter.sender_name}</p>
                <p>{resolvedLetter.sender_address}</p>
                <p>{isHindi?'दिनांक':'Dated'}: {resolvedLetter.date_text}</p>
              </div>
              <div className="a4-recipient">
                <p>{resolvedLetter.recipient_prefix}</p>
                <div className="a4-recipient-indent">{resolvedLetter.recipient_lines.map((ln,i)=><p key={i}>{ln}</p>)}</div>
              </div>
              <p className="a4-subject">{resolvedLetter.subject}</p>
              <p className="a4-salutation">{resolvedLetter.salutation}</p>
              <div className="a4-body">{resolvedLetter.paragraphs.map((p,i)=><p key={i}>{p}</p>)}</div>
              <div className="a4-closing-right">
                <p>{resolvedLetter.closing}</p>
                <div className="a4-sig-space"/>
                <p>({resolvedLetter.signature_name})</p>
                {resolvedLetter.signature_meta&&<p>{resolvedLetter.signature_meta}</p>}
              </div>
            </>:<>
              <div className="a4-formal-sender">
                <p>{resolvedLetter.sender_name}</p>
                <p>{resolvedLetter.sender_address}</p>
                <p>{resolvedLetter.date_text}</p>
              </div>
              <div className="a4-formal-recipient">
                {resolvedLetter.recipient_prefix&&<p>{resolvedLetter.recipient_prefix}</p>}
                {resolvedLetter.recipient_lines.map((ln,i)=><p key={i}>{ln}</p>)}
              </div>
              <p className="a4-formal-subject">{resolvedLetter.subject}</p>
              <p className="a4-salutation">{resolvedLetter.salutation}</p>
              <div className="a4-formal-body">{resolvedLetter.paragraphs.map((p,i)=><p key={i}>{p}</p>)}</div>
              <div className="a4-formal-closing">
                <p>{resolvedLetter.closing}</p>
                <div className="a4-sig-space"/>
                <p>{resolvedLetter.signature_name}</p>
                {resolvedLetter.signature_meta&&<p>{resolvedLetter.signature_meta}</p>}
              </div>
            </>}
          </article>
          </>}
        </div>
        <footer className="letter-modal-foot">
          <small className="letter-help-note">{t.draftHelp}</small>
          <div className="letter-modal-actions">
            <button type="button" className="button secondary-button" onClick={copyDraft} disabled={!effectiveDraft||draftLoading}><Copy size={15} aria-hidden="true"/><span>{t.copy}</span></button>
            <button type="button" className="button secondary-button" onClick={()=>download('e-kagaz-reply.txt',effectiveDraft)} disabled={!effectiveDraft||draftLoading}><Download size={15} aria-hidden="true"/><span>{t.download}</span></button>
            <button type="button" className="button primary-button" onClick={()=>window.print()} disabled={!effectiveDraft||draftLoading}><Printer size={16} aria-hidden="true"/><span>{t.printPdf}</span></button>
          </div>
        </footer>
      </section>
    </div>}
    <footer className="footer"><span>E-Kagaz</span><button type="button" className="clear-session" onClick={clearSession} disabled={!sessionReady}>{t.clearSession}</button><p>{t.footer}</p></footer><div className="toast" role="status" aria-live="polite" data-visible={Boolean(toast)}>{toast}</div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').then(r => r.update()).catch(() => {});
