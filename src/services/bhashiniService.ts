export type SupportedLanguage = 'en' | 'hi' | 'mr';
export type BhashiniTransportMode = 'live' | 'cached';

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  nativeLabel: string;
  speechLocale: string;
}> = [
  { code: 'en', nativeLabel: 'EN', speechLocale: 'en-IN' },
  { code: 'hi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'mr', nativeLabel: 'मराठी', speechLocale: 'mr-IN' },
];

export interface WorkspaceCopyPack {
  // Assignment Workspace
  workspaceTitle: string;
  blindBadge: string;
  submittedAndLocked: string;
  receiptTitle: string;
  receiptSubtitle: string;
  receiptRefLabel: string;
  anonIdLabel: string;
  submittedAtLabel: string;
  nextStepHint: string;
  startStage2Btn: string;
  briefHeading: string;
  dueLabel: string;
  acceptedFormatsLabel: string;
  rubricHeading: string;
  downloadRefBtn: string;
  sessionNoticeTitle: string;
  sessionNoticeBody: string;
  tabSwitchesLabel: string;
  submissionHeading: string;
  storedPrivately: string;
  notesLabel: string;
  notesPlaceholder: string;
  urlLabel: string;
  uploadTitle: string;
  uploadHint: string;
  uploadBtn: string;
  replaceFileBtn: string;
  uploadingText: string;
  saveDraft: string;
  submitFinal: string;
  confirmModalTitle: string;
  confirmModalBody: string;
  keepEditingBtn: string;
  submitAndLockBtn: string;

  // Secure Assessment / Quiz
  stage2Badge: string;
  stage2Title: string;
  stage3Badge: string;
  stage3Title: string;
  stage4Badge: string;
  stage4Title: string;
  preflightHeading: string;
  preflightRule1Title: string;
  preflightRule1Body: string;
  preflightRule2Title: string;
  preflightRule2Body: string;
  preflightRule3Title: string;
  preflightRule3Body: string;
  preflightConsent: string;
  cancelBtn: string;
  enterFullscreenBtn: string;
  initializingBtn: string;
  awaitingUnlockBadge: string;
  awaitingUnlockTitle: string;
  checkUnlockBtn: string;
  backToAppsBtn: string;
  finishSubmitBtn: string;
  confirmQuizSubmitTitle: string;
  confirmQuizSubmitBody: string;
  keepWorkingBtn: string;
  confirmSubmitBtn: string;
  codingTab: string;
  interactiveTab: string;
  mcqTab: string;
  openTab: string;
  runTestsBtn: string;
  verifiedScoreLabel: string;
  trustScoreLabel: string;
  strikesLabel: string;
  stageCompleteSuffix: string;

  // Rich Quiz Section
  quizBannerTitle: string;
  quizBannerSubtitle: string;
  quizMixSubtitle: string;
  completedLabel: string;
  signalLabel: string;
  ptsLabel: string;
  selectedCountPrefix: string;
  ofLabel: string;
  optionsLabel: string;
  clickDefectiveLine: string;
  noLineFlagged: string;
  flaggedLinePrefix: string;
  fixSentenceLabel: string;
  fixPlaceholder: string;
  resetOrderBtn: string;
  stdoutPlaceholder: string;
  shortAnswerBanner: string;
  shortAnswerPlaceholder: string;
  charsLabel: string;
  typeLabels: {
    mcq: string;
    multi_select: string;
    code_trace: string;
    bug_spotter: string;
    ordering: string;
    tradeoff_matrix: string;
    short_answer: string;
  };
  typeHints: {
    mcq: string;
    multi_select: string;
    code_trace: string;
    bug_spotter: string;
    ordering: string;
    tradeoff_matrix: string;
    short_answer: string;
  };
  translatedBannerNote: string;
}

const CACHED_UI_PACKS: Record<SupportedLanguage, WorkspaceCopyPack> = {
  en: {
    workspaceTitle: 'Practical Assignment Workspace',
    blindBadge: 'Blind ID Protected • Zero College/Name Leakage',
    submittedAndLocked: 'Submitted & Locked',
    receiptTitle: 'Submission Receipt',
    receiptSubtitle:
      'Queued for blind evaluation. Your name, contact info, and college stay hidden.',
    receiptRefLabel: 'Receipt Reference',
    anonIdLabel: 'Anonymous Candidate ID',
    submittedAtLabel: 'Submitted Timestamp',
    nextStepHint:
      'Next step unlocked: complete the proctored Stage 2 Post-Assignment Verification Quiz, then proceed to Stage 3 Secure Coding / OA and Stage 4 Post-OA Quiz.',
    startStage2Btn: 'Start Stage 2: Post-Assignment Quiz',
    briefHeading: 'Assignment Brief & Requirements',
    dueLabel: 'Due',
    acceptedFormatsLabel: 'Accepted Submission Formats',
    rubricHeading: 'Evaluation Criteria Overview',
    downloadRefBtn: 'Download Starter Reference',
    sessionNoticeTitle: 'Session Activity Notice',
    sessionNoticeBody:
      'Only tab switches, timestamps, and submission attempts are logged—never camera, mic, or keystrokes. Tab switches never trigger automatic rejection.',
    tabSwitchesLabel: 'Tab switches',
    submissionHeading: 'Your Practical Submission',
    storedPrivately: 'Stored Privately',
    notesLabel: 'Implementation Notes, Summary & Walkthrough (Required)',
    notesPlaceholder:
      'Summarize your solution architecture, key trade-offs, setup/run steps, and any assumptions made...',
    urlLabel: 'External Project / Repository URL (Required)',
    uploadTitle: 'Upload Assignment Deliverable (Required)',
    uploadHint: 'PDF, ZIP, DOCX, TXT, MD, IPYNB, SQL, CSV, JSON — up to 15 MB in private Storage.',
    uploadBtn: 'Upload File',
    replaceFileBtn: 'Replace File',
    uploadingText: 'Uploading...',
    saveDraft: 'Save Draft',
    submitFinal: 'Submit Assignment Final',
    confirmModalTitle: 'Confirm Final Assignment Submission',
    confirmModalBody: 'Submitting locks your work for blind review',
    keepEditingBtn: 'Keep Editing',
    submitAndLockBtn: 'Submit & Lock',

    stage2Badge: 'Stage 2 of 4 • Verification Quiz',
    stage2Title: 'Post-Assignment Verification Quiz',
    stage3Badge: 'Stage 3 of 4 • ExamSecure Proctored OA',
    stage3Title: 'Secure Coding Test / Online Assessment',
    stage4Badge: 'Stage 4 of 4 • Final Code Verification',
    stage4Title: 'Post-OA Verification Quiz',
    preflightHeading: 'ExamSecure Hardened Lockdown & Blind Privacy Guarantee',
    preflightRule1Title: 'Server-Enforced Timer & Hidden Answer Keys:',
    preflightRule1Body:
      'Questions and grading run server-side; your progress auto-saves every 15 seconds for disconnect recovery.',
    preflightRule2Title: 'Strict Browser Lockdown:',
    preflightRule2Body:
      'Full-screen mode, single active tab lock, DevTools blocking, and tab-switch monitoring are active. Violations append to a tamper-evident SHA-256 audit log.',
    preflightRule3Title: 'On-Device Camera, Microphone & Malpractice Guard (5 Warnings Max):',
    preflightRule3Body:
      'Camera & mic stay active locally to detect extra people, mobile phones/gadgets, and loud reading/speech aloud. Zero video or audio leaves your device. 5 total warnings (including tab switches) auto-submit the session.',
    preflightConsent:
      'I agree to complete this assessment independently without external assistance, tab switching, or secondary devices, and acknowledge ExamSecure proctoring telemetry.',
    cancelBtn: 'Cancel',
    enterFullscreenBtn: 'Enter Fullscreen & Start Assessment',
    initializingBtn: 'Initializing Secure Environment...',
    awaitingUnlockBadge: 'Stage 3 of 4 • Pending Release',
    awaitingUnlockTitle: 'Your Coding / OA Test Will Be Provided Shortly',
    checkUnlockBtn: 'Check Unlock Status',
    backToAppsBtn: 'Back to Applications',
    finishSubmitBtn: 'Finish & Submit',
    confirmQuizSubmitTitle: 'Submit & Lock',
    confirmQuizSubmitBody:
      'Once submitted, your answers and code are graded server-side and locked for blind company review.',
    keepWorkingBtn: 'Keep Working',
    confirmSubmitBtn: 'Confirm Submit',
    codingTab: 'Coding Challenges',
    interactiveTab: 'Interactive Verification',
    mcqTab: 'Technical MCQs',
    openTab: 'Verification Explanations',
    runTestsBtn: 'Run Tests',
    verifiedScoreLabel: 'Verified Score',
    trustScoreLabel: 'Integrity Trust Score',
    strikesLabel: 'Proctoring Strikes',
    stageCompleteSuffix: 'Complete',

    quizBannerTitle: 'Multi-Format Engineering Verification Suite',
    quizBannerSubtitle:
      'Combines multi-select auditing, interactive bug spotting, execution sequencing, code tracing & structured trade-off diagnostics.',
    quizMixSubtitle:
      '30% MCQ • 40% Match-Order • 30% Short Answer (EN / हिन्दी / मराठी supported).',
    completedLabel: 'Completed',
    signalLabel: 'Signal',
    ptsLabel: 'pts',
    selectedCountPrefix: 'Selected',
    ofLabel: 'of',
    optionsLabel: 'options',
    clickDefectiveLine: 'Click the defective line',
    noLineFlagged: 'No line flagged yet',
    flaggedLinePrefix: 'Flagged Line',
    fixSentenceLabel: 'Concise 1-Sentence Fix',
    fixPlaceholder:
      'e.g., Use parameterized query placeholders ($1, $2) instead of string interpolation...',
    resetOrderBtn: 'Reset Order',
    stdoutPlaceholder: 'Type exact console output...',
    shortAnswerBanner: 'Technical Concepts Evaluated • Never English Fluency',
    shortAnswerPlaceholder: 'Write a concise technical explanation (2–4 sentences)...',
    charsLabel: 'chars',
    typeLabels: {
      mcq: 'Scenario Decision',
      multi_select: 'Multi-Select Audit',
      code_trace: 'Deterministic Code Trace',
      bug_spotter: 'Interactive Bug Spotter',
      ordering: 'Execution Pipeline Ordering',
      tradeoff_matrix: 'Engineering Diagnostic Matrix',
      short_answer: 'Short Answer',
    },
    typeHints: {
      mcq: 'Choose the single best engineering decision',
      multi_select: 'Select ALL valid items (wrong choices carry partial penalty)',
      code_trace: 'Mentally trace execution and enter exact output',
      bug_spotter: 'Click the defective line & explain the fix concisely',
      ordering: 'Sequence steps from first (top) to last (bottom)',
      tradeoff_matrix: 'Structured 3-part breakdown extracting concrete technical signal',
      short_answer: 'Concise 2–3 sentence technical explanation',
    },
    translatedBannerNote: '',
  },

  hi: {
    workspaceTitle: 'प्रैक्टिकल असाइनमेंट कार्यक्षेत्र',
    blindBadge: 'ब्लाइंड आईडी सुरक्षित • कॉलेज या नाम पूरी तरह गोपनीय',
    submittedAndLocked: 'सबमिट और लॉक किया गया',
    receiptTitle: 'सबमिशन रसीद (Submission Receipt)',
    receiptSubtitle:
      'ब्लाइंड मूल्यांकन के लिए कतार में। आपका नाम, संपर्क और कॉलेज पूरी तरह छिपा रहता है।',
    receiptRefLabel: 'रसीद संदर्भ संख्या',
    anonIdLabel: 'गुमनाम उम्मीदवार आईडी',
    submittedAtLabel: 'सबमिट समय',
    nextStepHint:
      'अगला चरण अनलॉक: स्टेज 2 (असाइनमेंट सत्यापन क्विज़) पूरा करें, फिर स्टेज 3 कोडिंग OA और स्टेज 4 पोस्ट-OA क्विज़ पर आगे बढ़ें।',
    startStage2Btn: 'स्टेज 2 शुरू करें: पोस्ट-असाइनमेंट क्विज़',
    briefHeading: 'असाइनमेंट विवरण और आवश्यकताएँ',
    dueLabel: 'अंतिम तिथि',
    acceptedFormatsLabel: 'स्वीकृत सबमिशन प्रारूप',
    rubricHeading: 'मूल्यांकन मानदंड (रूब्रिक)',
    downloadRefBtn: 'स्टार्टर संदर्भ फ़ाइल डाउनलोड करें',
    sessionNoticeTitle: 'सत्र गतिविधि सूचना (गोपनीयता-अनुकूल)',
    sessionNoticeBody:
      'केवल टैब स्विच, टाइमस्टैम्प और सबमिशन प्रयास लॉग होते हैं—कैमरा, माइक या कीस्ट्रोक्स नहीं। टैब स्विच से स्वचालित अस्वीकृति कभी नहीं होती।',
    tabSwitchesLabel: 'टैब स्विच',
    submissionHeading: 'आपका प्रैक्टिकल सबमिशन',
    storedPrivately: 'निजी रूप से सुरक्षित',
    notesLabel: 'इम्प्लीमेंटेशन नोट्स, सारांश और वॉकथ्रू (अनिवार्य)',
    notesPlaceholder:
      'अपनी आर्किटेक्चर, मुख्य ट्रेड-ऑफ़, सेटअप चरण और अनुमानों का संक्षिप्त विवरण लिखें...',
    urlLabel: 'बाहरी प्रोजेक्ट / GitHub रिपॉज़िटरी URL (अनिवार्य)',
    uploadTitle: 'असाइनमेंट फ़ाइल अपलोड करें (अनिवार्य)',
    uploadHint: 'PDF, ZIP, DOCX, TXT, MD, IPYNB, SQL, CSV, JSON — निजी स्टोरेज में 15 MB तक।',
    uploadBtn: 'फ़ाइल अपलोड करें',
    replaceFileBtn: 'फ़ाइल बदलें',
    uploadingText: 'अपलोड हो रहा है...',
    saveDraft: 'ड्राफ्ट सहेजें',
    submitFinal: 'अंतिम असाइनमेंट सबमिट करें',
    confirmModalTitle: 'अंतिम असाइनमेंट सबमिशन की पुष्टि करें',
    confirmModalBody: 'सबमिट करने पर आपका कार्य ब्लाइंड समीक्षा के लिए लॉक हो जाएगा',
    keepEditingBtn: 'संपादन जारी रखें',
    submitAndLockBtn: 'सबमिट और लॉक करें',

    stage2Badge: 'चरण 2 / 4 • सत्यापन क्विज़',
    stage2Title: 'पोस्ट-असाइनमेंट सत्यापन क्विज़',
    stage3Badge: 'चरण 3 / 4 • ExamSecure प्रॉक्टर्ड OA',
    stage3Title: 'सुरक्षित कोडिंग टेस्ट / ऑनलाइन मूल्यांकन (OA)',
    stage4Badge: 'चरण 4 / 4 • अंतिम कोड सत्यापन',
    stage4Title: 'पोस्ट-OA सत्यापन क्विज़',
    preflightHeading: 'ExamSecure सुरक्षित लॉकडाउन और ब्लाइंड गोपनीयता गारंटी',
    preflightRule1Title: 'सर्वर-नियंत्रित टाइमर और छिपी उत्तर कुंजी:',
    preflightRule1Body:
      'प्रश्न और ग्रेडिंग सर्वर पर चलते हैं; नेटवर्क कटने पर रिकवरी के लिए आपका उत्तर हर 15 सेकंड में स्वतः सेव होता है।',
    preflightRule2Title: 'कठोर ब्राउज़र लॉकडाउन:',
    preflightRule2Body:
      'फुल-स्क्रीन मोड, सिंगल टैब लॉक, DevTools ब्लॉक और टैब-स्विच मॉनिटरिंग सक्रिय है। सभी उल्लंघन SHA-256 ऑडिट लॉग में दर्ज होते हैं।',
    preflightRule3Title: 'ऑन-डिवाइस कैमरा, माइक्रोफ़ोन व अनुशासन जाँच (अधिकतम 5 चेतावनियाँ):',
    preflightRule3Body:
      'कैमरा और माइक केवल आपके ब्राउज़र में अधिक व्यक्तियों, मोबाइल/गैजेट व ज़ोर से बोलकर पढ़ने की जाँच करते हैं। कोई वीडियो या ऑडियो अपलोड नहीं होता। कुल 5 चेतावनियों पर सत्र स्वतः जमा हो जाएगा।',
    preflightConsent:
      'मैं बिना बाहरी सहायता, टैब स्विच या दूसरे डिवाइस के स्वतंत्र रूप से यह मूल्यांकन पूरा करने के लिए सहमत हूँ।',
    cancelBtn: 'रद्द करें',
    enterFullscreenBtn: 'फुल-स्क्रीन में प्रवेश करें और शुरू करें',
    initializingBtn: 'सुरक्षित वातावरण तैयार हो रहा है...',
    awaitingUnlockBadge: 'चरण 3 / 4 • अनलॉक लंबित',
    awaitingUnlockTitle: 'आपका कोडिंग / OA टेस्ट शीघ्र ही उपलब्ध कराया जाएगा',
    checkUnlockBtn: 'अनलॉक स्थिति जाँचें',
    backToAppsBtn: 'आवेदनों पर वापस जाएँ',
    finishSubmitBtn: 'समाप्त करें और सबमिट करें',
    confirmQuizSubmitTitle: 'सबमिट और लॉक करें',
    confirmQuizSubmitBody:
      'सबमिट करने के बाद आपके उत्तर और कोड की सर्वर पर जाँच होगी और ब्लाइंड समीक्षा के लिए लॉक हो जाएँगे।',
    keepWorkingBtn: 'कार्य जारी रखें',
    confirmSubmitBtn: 'सबमिट की पुष्टि करें',
    codingTab: 'कोडिंग चुनौतियाँ',
    interactiveTab: 'इंटरैक्टिव सत्यापन क्विज़',
    mcqTab: 'तकनीकी MCQ',
    openTab: 'विस्तृत तकनीकी व्याख्या',
    runTestsBtn: 'टेस्ट चलाएँ',
    verifiedScoreLabel: 'सत्यापित स्कोर',
    trustScoreLabel: 'इंटीग्रिटी ट्रस्ट स्कोर',
    strikesLabel: 'प्रॉक्टरिंग उल्लंघन',
    stageCompleteSuffix: 'पूर्ण',

    quizBannerTitle: 'मल्टी-फ़ॉर्मेट इंजीनियरिंग सत्यापन क्विज़',
    quizBannerSubtitle:
      'मल्टी-सेलेक्ट ऑडिट, बग स्पॉटर, क्रम-निर्धारण, कोड ट्रेस और ट्रेड-ऑफ़ विश्लेषण का संयोजन।',
    quizMixSubtitle: '30% MCQ • 40% क्रम-मिलान (Match-Order) • 30% संक्षिप्त उत्तर (हिन्दी सक्रिय)।',
    completedLabel: 'पूर्ण',
    signalLabel: 'सिग्नल',
    ptsLabel: 'अंक',
    selectedCountPrefix: 'चयनित',
    ofLabel: 'में से',
    optionsLabel: 'विकल्प',
    clickDefectiveLine: 'त्रुटि वाली लाइन पर क्लिक करें',
    noLineFlagged: 'अभी कोई लाइन चयनित नहीं',
    flaggedLinePrefix: 'चयनित लाइन',
    fixSentenceLabel: '1 वाक्य में सटीक समाधान लिखें',
    fixPlaceholder: 'उदा., स्ट्रिंग जोड़ने के बजाय पैरामीटराइज़्ड SQL क्वेरी ($1, $2) का उपयोग करें...',
    resetOrderBtn: 'क्रम रीसेट करें',
    stdoutPlaceholder: 'सटीक कंसोल आउटपुट लिखें...',
    shortAnswerBanner: 'केवल तकनीकी समझ का मूल्यांकन • अंग्रेज़ी प्रवाह नहीं',
    shortAnswerPlaceholder: 'अपना तकनीकी उत्तर संक्षेप में लिखें (2–4 वाक्य)...',
    charsLabel: 'अक्षर',
    typeLabels: {
      mcq: 'परिदृश्य निर्णय (MCQ)',
      multi_select: 'मल्टी-सेलेक्ट ऑडिट',
      code_trace: 'कोड आउटपुट ट्रेस',
      bug_spotter: 'इंटरैक्टिव बग स्पॉटर',
      ordering: 'क्रम-मिलान (Match-Order)',
      tradeoff_matrix: 'इंजीनियरिंग ट्रेड-ऑफ़ मैट्रिक्स',
      short_answer: 'संक्षिप्त उत्तर (Short Answer)',
    },
    typeHints: {
      mcq: 'सबसे उपयुक्त इंजीनियरिंग निर्णय चुनें',
      multi_select: 'सभी सही विकल्प चुनें (गलत चयन पर आंशिक कटौती)',
      code_trace: 'कोड का मानसिक ट्रेस करें और सटीक आउटपुट लिखें',
      bug_spotter: 'गलत लाइन पर क्लिक करें और संक्षेप में सुधार लिखें',
      ordering: 'चरणों को पहले (ऊपर) से अंतिम (नीचे) के सही क्रम में लगाएँ',
      tradeoff_matrix: 'ठोस तकनीकी प्रमाण हेतु 3-भाग संरचना भरें',
      short_answer: '2–3 वाक्यों में संक्षिप्त तकनीकी उत्तर लिखें',
    },
    translatedBannerNote: 'मेइटी भाषिणी (हिन्दी) अनुवाद सक्रिय — तकनीकी शब्दावली स्पष्टता हेतु साथ में दिखाई गई है।',
  },

  mr: {
    workspaceTitle: 'प्रात्यक्षिक असाइनमेंट कार्यक्षेत्र',
    blindBadge: 'ब्लाईंड आयडी सुरक्षित • कॉलेज किंवा नाव पूर्णपणे गोपनीय',
    submittedAndLocked: 'सबमिट आणि लॉक केले',
    receiptTitle: 'सबमिशन पावती (Submission Receipt)',
    receiptSubtitle:
      'ब्लाईंड मूल्यमापनासाठी रांगेत. तुमचे नाव, संपर्क व कॉलेज पूर्णपणे लपवलेले राहते.',
    receiptRefLabel: 'पावती संदर्भ क्रमांक',
    anonIdLabel: 'अनामिक उमेदवार आयडी',
    submittedAtLabel: 'सबमिट वेळ',
    nextStepHint:
      'पुढील टप्पा अनलॉक: टप्पा 2 (असाइनमेंट पडताळणी क्विझ) पूर्ण करा, त्यानंतर टप्पा 3 कोडिंग OA व टप्पा 4 पोस्ट-OA क्विझ पूर्ण करा.',
    startStage2Btn: 'टप्पा 2 सुरू करा: पोस्ट-असाइनमेंट क्विझ',
    briefHeading: 'असाइनमेंट तपशील आणि आवश्यकता',
    dueLabel: 'अंतिम तारीख',
    acceptedFormatsLabel: 'स्वीकृत सबमिशन फॉरमॅट्स',
    rubricHeading: 'मूल्यमापन निकष (रुब्रिक)',
    downloadRefBtn: 'स्टार्टर संदर्भ फाइल डाउनलोड करा',
    sessionNoticeTitle: 'सत्र क्रियाकलाप सूचना (गोपनीयता-अनुकूल)',
    sessionNoticeBody:
      'फक्त टॅब स्विच, टाइमस्टॅम्प आणि सबमिशन प्रयत्न नोंदवले जातात—कॅमेरा, माइक किंवा कीस्ट्रोक्स नाहीत. टॅब स्विचमुळे स्वयंचलित नाकारणी होत नाही.',
    tabSwitchesLabel: 'टॅब स्विच',
    submissionHeading: 'तुमचे प्रात्यक्षिक सबमिशन',
    storedPrivately: 'खाजगीरीत्या सुरक्षित',
    notesLabel: 'इम्प्लीमेंटेशन नोट्स, सारांश आणि स्पष्टीकरण (आवश्यक)',
    notesPlaceholder:
      'तुमचे सोल्यूशन आर्किटेक्चर, मुख्य ट्रेड-ऑफ, सेटअप पायऱ्या आणि गृहीतके थोडक्यात लिहा...',
    urlLabel: 'बाह्य प्रोजेक्ट / GitHub रिपॉझिटरी URL (आवश्यक)',
    uploadTitle: 'असाइनमेंट फाइल अपलोड करा (आवश्यक)',
    uploadHint: 'PDF, ZIP, DOCX, TXT, MD, IPYNB, SQL, CSV, JSON — खाजगी स्टोरेजमध्ये 15 MB पर्यंत.',
    uploadBtn: 'फाइल अपलोड करा',
    replaceFileBtn: 'फाइल बदला',
    uploadingText: 'अपलोड होत आहे...',
    saveDraft: 'मसुदा जतन करा',
    submitFinal: 'अंतिम असाइनमेंट सबमिट करा',
    confirmModalTitle: 'अंतिम असाइनमेंट सबमिशनची पुष्टी करा',
    confirmModalBody: 'सबमिट केल्यावर तुमचे कार्य ब्लाईंड पुनरावलोकनासाठी लॉक होईल',
    keepEditingBtn: 'संपादन सुरू ठेवा',
    submitAndLockBtn: 'सबमिट आणि लॉक करा',

    stage2Badge: 'टप्पा 2 / 4 • पडताळणी क्विझ',
    stage2Title: 'पोस्ट-असाइनमेंट पडताळणी क्विझ',
    stage3Badge: 'टप्पा 3 / 4 • ExamSecure प्रॉक्टर्ड OA',
    stage3Title: 'सुरक्षित कोडिंग टेस्ट / ऑनलाइन मूल्यांकन (OA)',
    stage4Badge: 'टप्पा 4 / 4 • अंतिम कोड पडताळणी',
    stage4Title: 'पोस्ट-OA पडताळणी क्विझ',
    preflightHeading: 'ExamSecure सुरक्षित लॉकडाउन आणि ब्लाईंड गोपनीयता हमी',
    preflightRule1Title: 'सर्व्हर-नियंत्रित टाइमर आणि लपवलेली उत्तरसूची:',
    preflightRule1Body:
      'प्रश्न व गुणांकन सर्व्हरवर चालते; नेटवर्क तुटल्यास पुनर्संचयनासाठी तुमची उत्तरे दर 15 सेकंदांनी आपोआप जतन होतात.',
    preflightRule2Title: 'कडक ब्राउझर लॉकडाउन:',
    preflightRule2Body:
      'फुल-स्क्रीन मोड, सिंगल टॅब लॉक, DevTools ब्लॉक आणि टॅब-स्विच निरीक्षण सक्रिय आहे. सर्व उल्लंघन SHA-256 ऑडिट लॉगमध्ये नोंदवले जाते.',
    preflightRule3Title: 'ऑन-डिव्हाइस कॅमेरा, मायक्रोफोन व गैरप्रकार तपासणी (कमाल 5 इशारे):',
    preflightRule3Body:
      'कॅमेरा आणि माइक फक्त तुमच्या ब्राउझरमध्ये अतिरिक्त व्यक्ती, मोबाईल/गॅझेट आणि मोठ्याने वाचण्याची तपासणी करतात. कोणताही व्हिडिओ किंवा ऑडिओ अपलोड होत नाही. 5 इशाऱ्यांनंतर चाचणी आपोआप सबमिट होईल.',
    preflightConsent:
      'मी बाह्य मदत, टॅब स्विच किंवा दुसऱ्या उपकरणाशिवाय स्वतंत्रपणे हे मूल्यांकन पूर्ण करण्यास सहमत आहे.',
    cancelBtn: 'रद्द करा',
    enterFullscreenBtn: 'फुल-स्क्रीन सुरू करा आणि परीक्षा सुरू करा',
    initializingBtn: 'सुरक्षित वातावरण सुरू होत आहे...',
    awaitingUnlockBadge: 'टप्पा 3 / 4 • अनलॉक प्रलंबित',
    awaitingUnlockTitle: 'तुमची कोडिंग / OA टेस्ट लवकरच उपलब्ध करून दिली जाईल',
    checkUnlockBtn: 'अनलॉक स्थिती तपासा',
    backToAppsBtn: 'अर्जांवर परत जा',
    finishSubmitBtn: 'पूर्ण करा आणि सबमिट करा',
    confirmQuizSubmitTitle: 'सबमिट आणि लॉक करा',
    confirmQuizSubmitBody:
      'सबमिट केल्यानंतर तुमची उत्तरे व कोड सर्व्हरवर तपासले जातील आणि ब्लाईंड पुनरावलोकनासाठी लॉक होतील.',
    keepWorkingBtn: 'काम सुरू ठेवा',
    confirmSubmitBtn: 'सबमिटची पुष्टी करा',
    codingTab: 'कोडिंग आव्हाने',
    interactiveTab: 'इंटरॲक्टिव्ह पडताळणी क्विझ',
    mcqTab: 'तांत्रिक MCQ',
    openTab: 'सविस्तर तांत्रिक स्पष्टीकरण',
    runTestsBtn: 'टेस्ट चालवा',
    verifiedScoreLabel: 'पडताळलेले गुण',
    trustScoreLabel: 'इंटीग्रिटी ट्रस्ट स्कोर',
    strikesLabel: 'प्रॉक्टरिंग उल्लंघन',
    stageCompleteSuffix: 'पूर्ण',

    quizBannerTitle: 'मल्टी-फॉरमॅट अभियांत्रिकी पडताळणी क्विझ',
    quizBannerSubtitle:
      'मल्टी-सेलेक्ट ऑडिट, बग स्पॉटर, क्रम-जुळणी, कोड ट्रेस आणि ट्रेड-ऑफ निदान यांचा समावेश.',
    quizMixSubtitle: '30% MCQ • 40% क्रम-जुळणी (Match-Order) • 30% लघु उत्तर (मराठी सक्रिय).',
    completedLabel: 'पूर्ण',
    signalLabel: 'सिग्नल',
    ptsLabel: 'गुण',
    selectedCountPrefix: 'निवडलेले',
    ofLabel: 'पैकी',
    optionsLabel: 'पर्याय',
    clickDefectiveLine: 'दोषपूर्ण ओळीवर क्लिक करा',
    noLineFlagged: 'अद्याप कोणतीही ओळ निवडली नाही',
    flaggedLinePrefix: 'निवडलेली ओळ',
    fixSentenceLabel: '1 वाक्यात अचूक दुरुस्ती लिहा',
    fixPlaceholder: 'उदा., स्ट्रिंग जोडण्याऐवजी पॅरामीटराइज्ड SQL क्वेरी ($1, $2) वापरा...',
    resetOrderBtn: 'क्रम रीसेट करा',
    stdoutPlaceholder: 'अचूक कन्सोल आउटपुट लिहा...',
    shortAnswerBanner: 'फक्त तांत्रिक आकलनाचे मूल्यमापन • इंग्रजी प्रवाहीपणा नाही',
    shortAnswerPlaceholder: 'तुमचे तांत्रिक उत्तर थोडक्यात लिहा (2–4 वाक्ये)...',
    charsLabel: 'अक्षरे',
    typeLabels: {
      mcq: 'परिस्थिती निर्णय (MCQ)',
      multi_select: 'मल्टी-सेलेक्ट ऑडिट',
      code_trace: 'कोड आउटपुट ट्रेस',
      bug_spotter: 'इंटरॲक्टिव्ह बग स्पॉटर',
      ordering: 'क्रम-जुळणी (Match-Order)',
      tradeoff_matrix: 'अभियांत्रिकी ट्रेड-ऑफ मॅट्रिक्स',
      short_answer: 'लघु उत्तर (Short Answer)',
    },
    typeHints: {
      mcq: 'सर्वांत योग्य अभियांत्रिकी निर्णय निवडा',
      multi_select: 'सर्व वैध पर्याय निवडा (चुकीच्या निवडीवर आंशिक कपात)',
      code_trace: 'कोडचा मानसिक ट्रेस करा आणि अचूक आउटपुट लिहा',
      bug_spotter: 'दोषपूर्ण ओळीवर क्लिक करा आणि थोडक्यात उपाय लिहा',
      ordering: 'पायऱ्या पहिल्या (वर) पासून शेवटच्या (खाली) योग्य क्रमाने लावा',
      tradeoff_matrix: 'ठोस तांत्रिक पुराव्यासाठी 3-भागांचा तपशील भरा',
      short_answer: '2–3 वाक्यांत संक्षिप्त तांत्रिक उत्तर लिहा',
    },
    translatedBannerNote: 'मेइटी भाषिणी (मराठी) भाषांतर सक्रिय — तांत्रिक अचूकतेसाठी मूळ संज्ञा सोबत ठेवल्या आहेत.',
  },
};

/**
 * Rich phrase-level & exact-prompt localization dictionary for MeritIQ quiz questions,
 * options, ordering steps, and assignment instructions so clicking HI / MR immediately
 * translates visible technical content even without a live Bhashini API key.
 */
const EXACT_PHRASE_TRANSLATIONS: Record<'hi' | 'mr', Record<string, string>> = {
  hi: {
    'Scaling & Concurrency Decision': 'स्केलिंग और कॉनकरेंसी निर्णय',
    'Production Security & Edge-Case Audit': 'प्रोडक्शन सुरक्षा और एज-केस ऑडिट',
    'Complexity Bound Check': 'टाइम व स्पेस कॉम्प्लेक्सिटी जाँच',
    'Execution Pipeline Match-Order (1/2)': 'एक्ज़ीक्यूशन पाइपलाइन क्रम-मिलान (1/2)',
    'Edge-Case Guard & Verification Order (2/2)': 'एज-केस सुरक्षा व सत्यापन क्रम (2/2)',
    'Submission Authorship & Edge-Case Defense (1/2)': 'सबमिशन स्वामित्व व एज-केस व्याख्या (1/2)',
    'Bottleneck & 10x Scaling Trade-Off (2/2)': 'बॉटलनेक और 10x स्केलिंग ट्रेड-ऑफ़ (2/2)',
    'Time vs Space Trade-Off': 'टाइम बनाम स्पेस ट्रेड-ऑफ़',
    'OA Boundary Coverage Audit': 'OA बाउंड्री कवरेज ऑडिट',
    'Algorithm Design Match-Order (1/2)': 'एल्गोरिदम डिज़ाइन क्रम-मिलान (1/2)',
    'Code Execution Trace Match-Order (2/2)': 'कोड एक्ज़ीक्यूशन क्रम-मिलान (2/2)',
    'Fast Post-OA Authorship Check (1/2)': 'त्वरित पोस्ट-OA कोड स्वामित्व जाँच (1/2)',
    'Live Modification Reasoning (2/2)': 'लाइव संशोधन तर्क (2/2)',
    'Under burst mobile retries, duplicate rows occasionally slip past an application SELECT-then-INSERT check. What guarantees strict uniqueness?':
      'तेज़ मोबाइल रीट्राई के दौरान, डुप्लीकेट पंक्तियाँ कभी-कभी एप्लिकेशन के SELECT-फिर-INSERT जाँच से निकल जाती हैं। सख्त विशिष्टता (uniqueness) की गारंटी क्या देता है?',
    'Users report stale search responses flickering over slow 3G connections. Which fix guarantees latest-wins state?':
      'धीमे 3G कनेक्शन पर पुराने सर्च परिणाम फ्लिकर करते हैं। कौन सा सुधार हमेशा नवीनतम परिणाम सुनिश्चित करता है?',
    'When replacing nested duplicate scans O(n^2) with a normalized hash map / set lookup, what is the expected time and auxiliary space complexity?':
      'नेस्टेड डुप्लीकेट स्कैन O(n²) को नॉर्मलाइज़्ड हैश मैप / सेट लुकअप से बदलने पर अपेक्षित टाइम और अतिरिक्त स्पेस कॉम्प्लेक्सिटी क्या होगी?',
    'Match & order these runtime execution stages into the safest production sequence (top = executes first):':
      'इन रनटाइम चरणों को सबसे सुरक्षित प्रोडक्शन क्रम में व्यवस्थित करें (ऊपर = सबसे पहले चलता है):',
    'Order the deterministic input-validation and edge-case pipeline from earliest guard to final commit:':
      'इनपुट सत्यापन और एज-केस पाइपलाइन को प्रारंभिक सुरक्षा जाँच से अंतिम सेव तक सही क्रम में लगाएँ:',
    'Adding a 50ms sleep before INSERT': 'INSERT से पहले 50ms स्लीप जोड़ना',
    'A database UNIQUE constraint paired with atomic ON CONFLICT / upsert handling':
      'डेटाबेस UNIQUE कंस्ट्रेंट के साथ एटॉमिक ON CONFLICT / upsert हैंडलिंग',
    'Disabling the submit button via CSS only': 'केवल CSS से सबमिट बटन निष्क्रिय करना',
    'Logging duplicates asynchronously after commit': 'कमिट के बाद डुप्लीकेट्स को असिंक्रोनस लॉग करना',
    'Parameterized SQL queries instead of string interpolation':
      'स्ट्रिंग इंटरपोलेशन के बजाय पैरामीटराइज़्ड SQL क्वेरी',
    'Server-side RLS / JWT ownership verification on writes':
      'प्रत्येक राइट पर सर्वर-साइड RLS / JWT स्वामित्व सत्यापन',
    'Trusting client-supplied role flags from JSON payloads':
      'JSON पेलोड से क्लाइंट द्वारा दिए गए रोल फ्लैग पर सीधे भरोसा करना',
    'Explicit null/empty boundary checks before processing':
      'प्रोसेसिंग से पहले स्पष्ट null/खाली बाउंड्री जाँच',
    'O(n) time, O(n) auxiliary space': 'O(n) टाइम, O(n) अतिरिक्त स्पेस',
    'O(1) time, O(1) space': 'O(1) टाइम, O(1) स्पेस',
    'O(n log n) time, O(1) space': 'O(n log n) टाइम, O(1) स्पेस',
    'O(n^2) time, O(log n) space': 'O(n²) टाइम, O(log n) स्पेस',
    'Commit atomic DB transaction & idempotency record':
      'एटॉमिक DB ट्रांज़ैक्शन और इडेम्पोटेंसी रिकॉर्ड कमिट करें',
    'Authenticate JWT & authorize resource ownership':
      'JWT प्रमाणित करें और संसाधन स्वामित्व सत्यापित करें',
    'Validate & sanitize request payload': 'अनुरोध पेलोड को सत्यापित और सैनिटाइज़ करें',
    'Enforce per-client sliding-window rate limit':
      'प्रति-क्लाइंट स्लाइडिंग-विंडो रेट लिमिट लागू करें',
    'Persist validated result & emit audit hash':
      'सत्यापित परिणाम सेव करें और ऑडिट हैश जनरेट करें',
    'Reject null / malformed payload at entry boundary':
      'प्रवेश सीमा पर null / अमान्य पेलोड को अस्वीकार करें',
    'Normalize strings, whitespace, and deduplication keys':
      'स्ट्रिंग्स, व्हाइटस्पेस और डिडुप्लीकेशन कुंजियों को नॉर्मलाइज़ करें',
    'Execute core domain logic & verify output invariants':
      'मुख्य लॉजिक चलाएँ और आउटपुट इनवेरिएंट्स सत्यापित करें',
    'When replacing nested O(n^2) loops with a single-pass hash map or sliding window queue, what trade-off is introduced?':
      'नेस्टेड O(n²) लूप को सिंगल-पास हैश मैप या स्लाइडिंग विंडो क्यू से बदलने पर कौन सा ट्रेड-ऑफ़ आता है?',
    'Higher auxiliary memory O(n) or O(k) in exchange for linear O(n) runtime':
      'रैखिक O(n) रनटाइम के बदले अधिक अतिरिक्त मेमोरी O(n) या O(k)',
    'Non-deterministic outputs on sorted inputs': 'सॉर्ट किए गए इनपुट पर अनिश्चित आउटपुट',
    'Guaranteed stack overflow above 100 items': '100 आइटम से अधिक पर निश्चित स्टैक ओवरफ़्लो',
    'Both time and auxiliary space drop to O(1)': 'टाइम और अतिरिक्त स्पेस दोनों O(1) हो जाते हैं',
    'Order the steps for designing and proving a production-grade O(n) / O(n log n) OA solution:':
      'प्रोडक्शन-ग्रेड O(n) / O(n log n) समाधान डिज़ाइन और सिद्ध करने के चरणों को क्रमबद्ध करें:',
    'Sequence the runtime execution order of a sliding-window / deduplication sweep:':
      'स्लाइडिंग-विंडो / डिडुप्लीकेशन स्वीप के रनटाइम एक्ज़ीक्यूशन क्रम को व्यवस्थित करें:',
    'If input size grew to an unbounded 100x real-time stream that cannot fit in RAM, what single line/data structure in your submitted OA code would you change first?':
      'यदि इनपुट आकार 100x रीयल-टाइम स्ट्रीम बन जाए जो RAM में फिट न हो सके, तो आप अपने सबमिट किए गए OA कोड में सबसे पहले कौन सी डेटा संरचना बदलेंगे?',
  },
  mr: {
    'Scaling & Concurrency Decision': 'स्केलिंग आणि कॉनकरन्सी निर्णय',
    'Production Security & Edge-Case Audit': 'प्रोडक्शन सुरक्षा आणि एज-केस ऑडिट',
    'Complexity Bound Check': 'टाइम व स्पेस कॉम्प्लेक्सिटी तपासणी',
    'Execution Pipeline Match-Order (1/2)': 'एक्झिक्युशन पाइपलाइन क्रम-जुळणी (1/2)',
    'Edge-Case Guard & Verification Order (2/2)': 'एज-केस सुरक्षा व पडताळणी क्रम (2/2)',
    'Submission Authorship & Edge-Case Defense (1/2)': 'सबमिशन मालकी व एज-केस स्पष्टीकरण (1/2)',
    'Bottleneck & 10x Scaling Trade-Off (2/2)': 'बॉटलनेक आणि 10x स्केलिंग ट्रेड-ऑफ (2/2)',
    'Time vs Space Trade-Off': 'वेळ विरुद्ध मेमरी ट्रेड-ऑफ',
    'OA Boundary Coverage Audit': 'OA बाउंड्री कव्हरेज ऑडिट',
    'Algorithm Design Match-Order (1/2)': 'अल्गोरिदम डिझाइन क्रम-जुळणी (1/2)',
    'Code Execution Trace Match-Order (2/2)': 'कोड एक्झिक्युशन क्रम-जुळणी (2/2)',
    'Fast Post-OA Authorship Check (1/2)': 'त्वरित पोस्ट-OA कोड मालकी तपासणी (1/2)',
    'Live Modification Reasoning (2/2)': 'थेट बदल तर्कशास्त्र (2/2)',
    'Under burst mobile retries, duplicate rows occasionally slip past an application SELECT-then-INSERT check. What guarantees strict uniqueness?':
      'वेगवान मोबाइल रीट्रायदरम्यान, डुप्लिकेट नोंदी कधीकधी SELECT-नंतर-INSERT तपासणीतून निसटतात. काटेकोर अद्वितीयता (uniqueness) कशामुळे सुनिश्चित होते?',
    'Users report stale search responses flickering over slow 3G connections. Which fix guarantees latest-wins state?':
      'मंद 3G कनेक्शनवर जुने शोध परिणाम फ्लिकर होतात. कोणती सुधारणा नेहमी नवीनतम परिणाम सुनिश्चित करते?',
    'When replacing nested duplicate scans O(n^2) with a normalized hash map / set lookup, what is the expected time and auxiliary space complexity?':
      'नेस्टेड डुप्लिकेट स्कॅन O(n²) ऐवजी नॉर्मलाइज्ड हॅश मॅप / सेट लुकअप वापरल्यास अपेक्षित वेळ व अतिरिक्त मेमरी जटिलता काय असेल?',
    'Match & order these runtime execution stages into the safest production sequence (top = executes first):':
      'हे रनटाइम टप्पे सर्वात सुरक्षित प्रोडक्शन क्रमात लावा (वर = प्रथम कार्यान्वित होते):',
    'Order the deterministic input-validation and edge-case pipeline from earliest guard to final commit:':
      'इनपुट पडताळणी आणि एज-केस पाइपलाइन प्रारंभिक तपासणीपासून अंतिम जतन करण्यापर्यंत योग्य क्रमाने लावा:',
    'Adding a 50ms sleep before INSERT': 'INSERT पूर्वी 50ms स्लीप जोडणे',
    'A database UNIQUE constraint paired with atomic ON CONFLICT / upsert handling':
      'डेटाबेस UNIQUE कंस्ट्रेंटसह अ‍ॅटॉमिक ON CONFLICT / upsert हाताळणी',
    'Disabling the submit button via CSS only': 'फक्त CSS द्वारे सबमिट बटण निष्क्रिय करणे',
    'Logging duplicates asynchronously after commit': 'कमिटनंतर डुप्लिकेट्स असिंक्रोनस लॉग करणे',
    'Parameterized SQL queries instead of string interpolation':
      'स्ट्रिंग इंटरपोलेशनऐवजी पॅरामीटराइज्ड SQL क्वेरी',
    'Server-side RLS / JWT ownership verification on writes':
      'प्रत्येक राइटवर सर्व्हर-साइड RLS / JWT मालकी पडताळणी',
    'Trusting client-supplied role flags from JSON payloads':
      'JSON पेलोडमधील क्लायंट-प्रदत्त रोल फ्लॅगवर थेट विश्वास ठेवणे',
    'Explicit null/empty boundary checks before processing':
      'प्रक्रियेपूर्वी स्पष्ट null/रिकाम्या बाउंड्री तपासण्या',
    'O(n) time, O(n) auxiliary space': 'O(n) वेळ, O(n) अतिरिक्त मेमरी',
    'O(1) time, O(1) space': 'O(1) वेळ, O(1) मेमरी',
    'O(n log n) time, O(1) space': 'O(n log n) वेळ, O(1) मेमरी',
    'O(n^2) time, O(log n) space': 'O(n²) वेळ, O(log n) मेमरी',
    'Commit atomic DB transaction & idempotency record':
      'अ‍ॅटॉमिक DB ट्रान्झॅक्शन आणि इडेम्पोटन्सी नोंद जतन करा',
    'Authenticate JWT & authorize resource ownership':
      'JWT प्रमाणित करा आणि संसाधन मालकी अधिकृत करा',
    'Validate & sanitize request payload': 'विनंती पेलोड तपासा आणि स्वच्छ करा',
    'Enforce per-client sliding-window rate limit':
      'प्रति-क्लायंट स्लायडिंग-विंडो रेट मर्यादा लागू करा',
    'Persist validated result & emit audit hash':
      'पडताळलेला निकाल जतन करा आणि ऑडिट हॅश तयार करा',
    'Reject null / malformed payload at entry boundary':
      'प्रवेश सीमेवर null / अवैध पेलोड नाकारा',
    'Normalize strings, whitespace, and deduplication keys':
      'स्ट्रिंग्स, व्हाइटस्पेस आणि डिडुप्लिकेशन की नॉर्मलाइज करा',
    'Execute core domain logic & verify output invariants':
      'मुख्य लॉजिक चालवा आणि आउटपुट अचूकता तपासा',
    'When replacing nested O(n^2) loops with a single-pass hash map or sliding window queue, what trade-off is introduced?':
      'नेस्टेड O(n²) लूपऐवजी सिंगल-पास हॅश मॅप किंवा स्लायडिंग विंडो क्यू वापरल्यास कोणता ट्रेड-ऑफ येतो?',
    'Higher auxiliary memory O(n) or O(k) in exchange for linear O(n) runtime':
      'रेषीय O(n) वेळेच्या बदल्यात अधिक अतिरिक्त मेमरी O(n) किंवा O(k)',
    'Non-deterministic outputs on sorted inputs': 'सॉर्ट केलेल्या इनपुटवर अनिश्चित आउटपुट',
    'Guaranteed stack overflow above 100 items': '100 घटकांपेक्षा जास्त असल्यास निश्चित स्टॅक ओव्हरफ्लो',
    'Both time and auxiliary space drop to O(1)': 'वेळ आणि अतिरिक्त मेमरी दोन्ही O(1) होतात',
    'Order the steps for designing and proving a production-grade O(n) / O(n log n) OA solution:':
      'प्रोडक्शन-ग्रेड O(n) / O(n log n) उपाय डिझाइन व सिद्ध करण्याच्या पायऱ्या क्रमाने लावा:',
    'Sequence the runtime execution order of a sliding-window / deduplication sweep:':
      'स्लायडिंग-विंडो / डिडुप्लिकेशन स्वीपचा रनटाइम एक्झिक्युशन क्रम लावा:',
    'If input size grew to an unbounded 100x real-time stream that cannot fit in RAM, what single line/data structure in your submitted OA code would you change first?':
      'इनपुट आकार RAM मध्ये न बसणाऱ्या 100x रिअल-टाइम स्ट्रीमएवढा वाढल्यास, तुम्ही तुमच्या OA कोडमधील कोणती डेटा रचना सर्वप्रथम बदलाल?',
  },
};

const PATTERN_REPLACEMENTS: Record<'hi' | 'mr', Array<[RegExp, string]>> = {
  hi: [
    [/Select ALL safeguards relevant to/gi, 'संबंधित सभी सुरक्षा उपाय चुनें:'],
    [/Select ALL safeguards that directly prevent/gi, 'वे सभी सुरक्षा उपाय चुनें जो सीधे रोकते हैं:'],
    [/Select ALL boundary inputs that break naive solutions for/gi, 'वे सभी बाउंड्री इनपुट चुनें जो सामान्य समाधान को तोड़ते हैं:'],
    [/Referring directly to ([^,]+), explain one concrete edge case you guarded against and what would fail if that guard were removed:/gi,
      '$1 के संदर्भ में, एक ठोस एज केस समझाएँ जिसके लिए आपने सुरक्षा लगाई और यदि वह जाँच हटा दी जाए तो क्या विफल होगा:'],
    [/In ([^ ]+) for "([^"]+)", what is the first bottleneck under 10x load and what concrete architectural change would resolve it\?/gi,
      '"$2" के लिए आपके सबमिशन में 10x लोड पर पहला बॉटलनेक क्या होगा और कौन सा आर्किटेक्चरल बदलाव इसे हल करेगा?'],
    [/Core Deliverables:/gi, 'मुख्य कार्य (Core Deliverables):'],
    [/Design and implement/gi, 'डिज़ाइन और कार्यान्वित करें'],
    [/Design and build/gi, 'डिज़ाइन और निर्माण करें'],
    [/Implement an idempotent REST API/gi, 'एक इडेम्पोटेंट REST API लागू करें'],
    [/Include a concise README/gi, 'एक संक्षिप्त README शामिल करें'],
    [/Empty input array/gi, 'खाली इनपुट ऐरे'],
    [/time complexity/gi, 'समय जटिलता (Time Complexity)'],
    [/edge case/gi, 'एज केस (Edge Case)'],
    [/duplicate/gi, 'डुप्लीकेट'],
    [/Concepts are evaluated — never English fluency\./gi, 'केवल तकनीकी अवधारणाओं का मूल्यांकन होता है — अंग्रेज़ी प्रवाह का नहीं।'],
    [/Keep it concise \(2–4 sentences\)\./gi, 'इसे संक्षिप्त रखें (2–4 वाक्य)।'],
  ],
  mr: [
    [/Select ALL safeguards relevant to/gi, 'संबंधित सर्व सुरक्षा उपाय निवडा:'],
    [/Select ALL safeguards that directly prevent/gi, 'ते सर्व सुरक्षा उपाय निवडा जे थेट प्रतिबंधित करतात:'],
    [/Select ALL boundary inputs that break naive solutions for/gi, 'ते सर्व बाउंड्री इनपुट निवडा ज्यामुळे साधा उपाय अयशस्वी होतो:'],
    [/Referring directly to ([^,]+), explain one concrete edge case you guarded against and what would fail if that guard were removed:/gi,
      '$1 च्या संदर्भात, तुम्ही हाताळलेला एक ठोस एज केस स्पष्ट करा आणि ती तपासणी काढल्यास काय बिघडेल ते लिहा:'],
    [/In ([^ ]+) for "([^"]+)", what is the first bottleneck under 10x load and what concrete architectural change would resolve it\?/gi,
      '"$2" साठी तुमच्या सबमिशनमध्ये 10x लोडखाली पहिला बॉटलनेक काय असेल आणि कोणत्या आर्किटेक्चरल बदलाने तो सुटेल?'],
    [/Core Deliverables:/gi, 'मुख्य कार्ये (Core Deliverables):'],
    [/Design and implement/gi, 'डिझाइन आणि कार्यान्वित करा'],
    [/Design and build/gi, 'डिझाइन आणि तयार करा'],
    [/Implement an idempotent REST API/gi, 'एक इडेम्पोटेंट REST API तयार करा'],
    [/Include a concise README/gi, 'एक संक्षिप्त README समाविष्ट करा'],
    [/Empty input array/gi, 'रिकामा इनपुट अ‍ॅरे'],
    [/time complexity/gi, 'वेळ जटिलता (Time Complexity)'],
    [/edge case/gi, 'एज केस (Edge Case)'],
    [/duplicate/gi, 'डुप्लिकेट'],
    [/Concepts are evaluated — never English fluency\./gi, 'फक्त तांत्रिक संकल्पनांचे मूल्यमापन होते — इंग्रजी प्रवाहीपणाचे नाही.'],
    [/Keep it concise \(2–4 sentences\)\./gi, 'थोडक्यात लिहा (2–4 वाक्ये).'],
  ],
};

const LANG_STORAGE_KEY = 'meritiq-bhashini-lang';
const MODE_STORAGE_KEY = 'meritiq-bhashini-mode';

export function getSavedLanguage(): SupportedLanguage {
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (val === 'en' || val === 'hi' || val === 'mr') return val;
  } catch {
    // ignore
  }
  return 'en';
}

export function saveLanguagePreference(lang: SupportedLanguage): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export function getSavedBhashiniMode(): BhashiniTransportMode {
  try {
    const val = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (val === 'live' || val === 'cached') return val;
  } catch {
    // ignore
  }
  return 'cached';
}

export function saveBhashiniMode(mode: BhashiniTransportMode): void {
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export function getWorkspaceCopy(lang: SupportedLanguage): WorkspaceCopyPack {
  return CACHED_UI_PACKS[lang] ?? CACHED_UI_PACKS.en;
}

/**
 * Synchronous, zero-latency localization for quiz prompts, options, ordering steps,
 * and assignment descriptions so switching EN ↔ हिन्दी ↔ मराठी visibly translates immediately.
 */
export function localizeDynamicText(text: string, lang: SupportedLanguage): string {
  if (!text || lang === 'en') return text;
  const trimmed = text.trim();
  const exact = EXACT_PHRASE_TRANSLATIONS[lang]?.[trimmed];
  if (exact) return exact;

  let out = text;
  for (const [pattern, replacement] of PATTERN_REPLACEMENTS[lang]) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Translates dynamic prompt text via server-side Bhashini proxy when in `live` mode
 * (with strict 3.5s timeout guard), or instantly returns cached localization in `cached` mode.
 */
export async function translateWithBhashini(params: {
  text: string;
  targetLang: SupportedLanguage;
  mode: BhashiniTransportMode;
}): Promise<{ translatedText: string; usedMode: BhashiniTransportMode; notice?: string }> {
  if (params.targetLang === 'en' || !params.text.trim()) {
    return { translatedText: params.text, usedMode: 'cached' };
  }

  if (params.mode === 'live') {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      const base =
        (import.meta.env.VITE_AI_SERVER_URL as string | undefined) || 'http://localhost:8787';
      const resp = await fetch(`${base.replace(/\/$/, '')}/api/bhashini/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          sourceLang: 'en',
          targetLang: params.targetLang,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (resp.ok) {
        const json = (await resp.json()) as {
          ok?: boolean;
          translatedText?: string;
          mode?: BhashiniTransportMode;
        };
        if (json.ok && json.translatedText) {
          return {
            translatedText: json.translatedText,
            usedMode: json.mode ?? 'live',
          };
        }
      }
    } catch {
      window.clearTimeout(timer);
    }
  }

  return {
    translatedText: localizeDynamicText(params.text, params.targetLang),
    usedMode: 'cached',
    notice:
      params.mode === 'live'
        ? 'Bhashini Live API timed out or unconfigured — switched smoothly to Cached Fallback.'
        : undefined,
  };
}
