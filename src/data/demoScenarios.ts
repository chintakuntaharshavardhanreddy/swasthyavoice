import type {
  ConsultationSession,
  LanguageCode,
  MedicalHighlight,
} from '../types/consultation.ts';

export interface DemoUtteranceSample {
  id: string;
  role: 'patient' | 'doctor';
  label: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  originalText: string;
  translatedText: string;
  backTranslation: string;
  isCodeMixed: boolean;
  confidence: 'high' | 'medium' | 'low';
  uncertaintyNotes: string[];
  medicalHighlights: MedicalHighlight[];
}

export const DEMO_PATIENT_SAMPLES: DemoUtteranceSample[] = [
  {
    id: 'pat-stomach-3days',
    role: 'patient',
    label: 'Abdominal pain (3 days)',
    sourceLang: 'te',
    targetLang: 'en',
    originalText: 'నాకు మూడు రోజులుగా కడుపు నొప్పిగా ఉంది.',
    translatedText: 'I have had stomach pain for three days.',
    backTranslation: 'నాకు మూడు రోజులుగా కడుపులో నొప్పి ఉంది.',
    isCodeMixed: false,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: 'three days',
        category: 'duration',
        needsVerification: true,
        note: 'Confirm exact symptom onset (3 days ago)',
      },
    ],
  },
  {
    id: 'pat-mixed-dolo',
    role: 'patient',
    label: 'Mixed Telugu-English + Dolo 650',
    sourceLang: 'te',
    targetLang: 'en',
    originalText:
      'రాత్రి భోజనం తర్వాత నొప్పి ఎక్కువగా ఉంటుంది. నిన్న Dolo 650 ఒక టాబ్లెట్ వేసుకున్నాను, కానీ తగ్గలేదు.',
    translatedText:
      'The pain gets worse after dinner at night. Yesterday I took one Dolo 650 tablet, but it did not reduce.',
    backTranslation:
      'రాత్రి భోజనం తర్వాత నొప్పి పెరుగుతుంది. నిన్న ఒక Dolo 650 మాత్ర వేసుకున్నాను కానీ తగ్గలేదు.',
    isCodeMixed: true,
    confidence: 'high',
    uncertaintyNotes: [
      'Mixed Telugu-English speech detected ("Dolo 650"). Verify exact medication strength (650 mg).',
    ],
    medicalHighlights: [
      {
        text: 'Dolo 650',
        category: 'medicine',
        needsVerification: true,
        note: 'Verify medicine name (Paracetamol 650 mg)',
      },
      {
        text: 'one tablet',
        category: 'dosage',
        needsVerification: true,
        note: 'Verify quantity taken yesterday',
      },
      {
        text: 'did not reduce',
        category: 'negation',
        needsVerification: true,
        note: 'Confirm lack of relief after medication',
      },
    ],
  },
  {
    id: 'pat-allergy-negation',
    role: 'patient',
    label: 'Allergy + No fever / No vomiting',
    sourceLang: 'te',
    targetLang: 'en',
    originalText: 'నాకు జ్వరం లేదు, వాంతులు కూడా లేవు. కానీ నాకు Penicillin అలర్జీ ఉంది.',
    translatedText: 'I have no fever and no vomiting. However, I have a Penicillin allergy.',
    backTranslation: 'నాకు జ్వరం లేదు మరియు వాంతులు లేవు. కానీ పెన్సిలిన్ అలర్జీ ఉంది.',
    isCodeMixed: true,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: 'no fever',
        category: 'negation',
        needsVerification: true,
        note: 'Confirm patient denies fever',
      },
      {
        text: 'no vomiting',
        category: 'negation',
        needsVerification: true,
        note: 'Confirm patient denies vomiting',
      },
      {
        text: 'Penicillin allergy',
        category: 'allergy',
        needsVerification: true,
        note: 'Critical drug allergy — confirm reaction history',
      },
    ],
  },
  {
    id: 'pat-severity-7',
    role: 'patient',
    label: 'Pain severity 7/10 upper stomach',
    sourceLang: 'te',
    targetLang: 'en',
    originalText: 'పై కడుపులో మంటగా మరియు తీవ్రమైన నొప్పిగా ఉంది, పదికి ఏడు ఉంటుంది.',
    translatedText:
      'There is a burning and severe pain in my upper stomach, about 7 out of 10 in severity.',
    backTranslation: 'పై కడుపులో మంట మరియు తీవ్రమైన నొప్పి ఉంది, 10 లో 7 స్థాయిలో ఉంది.',
    isCodeMixed: false,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: 'severe',
        category: 'severity',
        needsVerification: true,
        note: 'Verify pain character (burning, severe)',
      },
      {
        text: '7 out of 10',
        category: 'number',
        needsVerification: true,
        note: 'Verify pain scale rating',
      },
    ],
  },
];

export const DEMO_DOCTOR_SAMPLES: DemoUtteranceSample[] = [
  {
    id: 'doc-ask-severity',
    role: 'doctor',
    label: 'Ask severity, vomiting & fever',
    sourceLang: 'en',
    targetLang: 'te',
    originalText:
      'On a scale of 1 to 10, how severe is the stomach pain, and have you had any fever or vomiting?',
    translatedText:
      '1 నుండి 10 స్కేల్‌లో మీ కడుపు నొప్పి ఎంత తీవ్రంగా ఉంది? మీకు జ్వరం లేదా వాంతులు ఉన్నాయా?',
    backTranslation:
      'On a scale of 1 to 10 how severe is your stomach pain? Do you have fever or vomiting?',
    isCodeMixed: false,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: '1 to 10',
        category: 'number',
        needsVerification: true,
        note: 'Confirm numeric pain scale',
      },
    ],
  },
  {
    id: 'doc-ask-allergies',
    role: 'doctor',
    label: 'Ask medicine allergies & meals',
    sourceLang: 'en',
    targetLang: 'te',
    originalText:
      'Do you have any medicine allergies, and does the pain increase after eating spicy food?',
    translatedText:
      'మీకు ఏవైనా మందుల అలర్జీలు ఉన్నాయా? మరియు కారం లేదా మసాలా ఆహారం తిన్న తర్వాత నొప్పి పెరుగుతుందా?',
    backTranslation:
      'Do you have any medication allergies? And does the pain increase after eating spicy food?',
    isCodeMixed: false,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: 'allergies',
        category: 'allergy',
        needsVerification: true,
        note: 'Verify allergy inquiry translated accurately',
      },
    ],
  },
  {
    id: 'doc-advice-caution',
    role: 'doctor',
    label: 'Dietary advice & no aspirin',
    sourceLang: 'en',
    targetLang: 'te',
    originalText:
      'Please avoid spicy and oily food for 3 days, drink plenty of water, and do not take Aspirin or Ibuprofen on an empty stomach.',
    translatedText:
      'దయచేసి 3 రోజుల పాటు కారం మరియు నూనె ఆహారాన్ని మానండి, తగినంత నీరు త్రాగండి, మరియు ఖాళీ కడుపుతో Aspirin లేదా Ibuprofen తీసుకోవద్దు.',
    backTranslation:
      'Please avoid spicy and oily food for 3 days, drink enough water, and do not take Aspirin or Ibuprofen on an empty stomach.',
    isCodeMixed: true,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: '3 days',
        category: 'duration',
        needsVerification: true,
        note: 'Verify dietary precaution duration',
      },
      {
        text: 'do not take',
        category: 'negation',
        needsVerification: true,
        note: 'Critical negation instruction',
      },
      {
        text: 'Aspirin',
        category: 'medicine',
        needsVerification: true,
        note: 'Verify contraindicated medication name',
      },
      {
        text: 'Ibuprofen',
        category: 'medicine',
        needsVerification: true,
        note: 'Verify contraindicated medication name',
      },
    ],
  },
  {
    id: 'doc-followup',
    role: 'doctor',
    label: 'Follow-up & red flag warning',
    sourceLang: 'en',
    targetLang: 'te',
    originalText:
      'If the pain becomes worse or you develop a fever above 101 degrees, please visit the clinic immediately. Otherwise, follow up in 2 days.',
    translatedText:
      'నొప్పి ఇంకా ఎక్కువైనా లేదా 101 డిగ్రీల కంటే ఎక్కువ జ్వరం వచ్చినా, వెంటనే క్లినిక్‌కు రండి. లేకపోతే 2 రోజుల్లో మళ్ళీ చూపించండి.',
    backTranslation:
      'If pain worsens or fever goes above 101 degrees, come to the clinic immediately. Otherwise follow up in 2 days.',
    isCodeMixed: false,
    confidence: 'high',
    uncertaintyNotes: [],
    medicalHighlights: [
      {
        text: '101 degrees',
        category: 'number',
        needsVerification: true,
        note: 'Verify temperature threshold',
      },
      {
        text: '2 days',
        category: 'duration',
        needsVerification: true,
        note: 'Verify follow-up timeframe',
      },
    ],
  },
];

export const BILINGUAL_CONSENT_COPY: Record<
  LanguageCode,
  { heading: string; explanation: string; safetyNote: string }
> = {
  te: {
    heading: 'రోగి ఆడియో మరియు అనువాద సమ్మతి',
    explanation:
      'ఈ సంభాషణలో మీ మాటలను రికార్డ్ చేసి, టెక్స్ట్‌గా మార్చి, డాక్టర్ భాషలోకి అనువదించడానికి SwasthyaVoice ఉపయోగించబడుతుంది. ఈ ప్రోటోటైప్‌లో సంభాషణ వివరాలు మీ పరికరంలో స్థానికంగా నిల్వ చేయబడతాయి.',
    safetyNote:
      'గమనిక: SwasthyaVoice కేవలం భాషా అనువాద సహాయకం మాత్రమే. ఇది వ్యాధి నిర్ధారణ (Diagnosis) చేయదు లేదా మందుల ప్రిస్క్రిప్షన్ ఇవ్వదు.',
  },
  en: {
    heading: 'Patient Audio & Translation Consent',
    explanation:
      'SwasthyaVoice records spoken audio during this session to transcribe and translate between patient and clinician languages. In this prototype, consultation transcripts are stored locally on this device.',
    safetyNote:
      'Notice: SwasthyaVoice is a communication aid only. It does not perform medical diagnosis or generate prescriptions.',
  },
  hi: {
    heading: 'रोगी ऑडियो और अनुवाद सहमति',
    explanation:
      'इस परामर्श के दौरान आपकी आवाज़ को टेक्स्ट में बदलने और डॉक्टर की भाषा में अनुवाद करने के लिए SwasthyaVoice का उपयोग किया जाएगा।',
    safetyNote:
      'सूचना: SwasthyaVoice केवल भाषा अनुवाद सहायता है। यह रोग का निदान या दवा का प्रिस्क्रिप्शन नहीं बनाता।',
  },
  ta: {
    heading: 'நோயாளி ஒலி மற்றும் மொழிபெயர்ப்பு ஒப்புதல்',
    explanation:
      'இந்த ஆலோசனையின் போது உங்கள் பேச்சை உரையாக மாற்றி மருத்துவரின் மொழியில் மொழிபெயர்க்க SwasthyaVoice பயன்படுத்தப்படும்.',
    safetyNote:
      'குறிப்பு: SwasthyaVoice மொழிபெயர்ப்பு உதவி மட்டுமே; இது மருத்துவ நோயறிதல் அல்லது மருந்துச் சீட்டு வழங்காது.',
  },
  kn: {
    heading: 'ರೋಗಿಯ ಆಡಿಯೋ ಮತ್ತು ಅನುವಾದ ಒಪ್ಪಿಗೆ',
    explanation:
      'ಈ ಸಮಾಲೋಚನೆಯಲ್ಲಿ ನಿಮ್ಮ ಮಾತನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಲು ಮತ್ತು ವೈದ್ಯರ ಭಾಷೆಗೆ ಅನುವಾದಿಸಲು SwasthyaVoice ಬಳಸಲಾಗುತ್ತದೆ.',
    safetyNote:
      'ಸೂಚನೆ: SwasthyaVoice ಕೇವಲ ಸಂವಹನ ಸಹಾಯಕವಾಗಿದೆ. ಇದು ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧಿ ಚೀಟಿ ನೀಡುವುದಿಲ್ಲ.',
  },
  ml: {
    heading: 'രോഗിയുടെ ഓഡിയോ, വിവർത്തന സമ്മതം',
    explanation:
      'ഈ കൺസൾട്ടേഷനിൽ നിങ്ങളുടെ സംസാരം ടെക്സ്റ്റാക്കി ഡോക്ടറുടെ ഭാഷയിലേക്ക് വിവർത്തനം ചെയ്യാൻ SwasthyaVoice ഉപയോഗിക്കും.',
    safetyNote:
      'കുറിപ്പ്: SwasthyaVoice ആശയവിനിമയ സഹായി മാത്രമാണ്. ഇത് രോഗനിർണയമോ കുറിപ്പടിയോ നൽകുന്നില്ല.',
  },
  mr: {
    heading: 'रुग्ण ऑडिओ आणि भाषांतर संमती',
    explanation:
      'या सल्लामसलतीदरम्यान तुमचे बोलणे मजकुरात रूपांतरित करण्यासाठी आणि डॉक्टरांच्या भाषेत भाषांतरित करण्यासाठी SwasthyaVoice वापरले जाईल.',
    safetyNote:
      'टीप: SwasthyaVoice फक्त संवादासाठी मदत करते; ते निदान किंवा प्रिस्क्रिप्शन तयार करत नाही.',
  },
  bn: {
    heading: 'রোগীর অডিও ও অনুবাদ সম্মতি',
    explanation:
      'এই পরামর্শের সময় আপনার কথা টেক্সটে রূপান্তর এবং ডাক্তারের ভাষায় অনুবাদ করতে SwasthyaVoice ব্যবহার করা হবে।',
    safetyNote:
      'দ্রষ্টব্য: SwasthyaVoice শুধুমাত্র ভাষা অনুবাদের সহায়ক। এটি রোগ নির্ণয় বা প্রেসক্রিপশন তৈরি করে না।',
  },
};

export function createInitialDemoConsultations(): ConsultationSession[] {
  const now = Date.now();
  const oneHourAgo = new Date(now - 65 * 60 * 1000).toISOString();
  const fiftyMinAgo = new Date(now - 50 * 60 * 1000).toISOString();
  const yesterday = new Date(now - 26 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'demo-session-abdominal-pain',
      referenceCode: 'SV-2026-1042',
      title: 'Upper Abdominal Pain — 3 Days (Demo)',
      mode: 'online',
      patientLanguage: 'te',
      doctorLanguage: 'en',
      processingMode: 'demo',
      status: 'approved',
      createdAt: oneHourAgo,
      updatedAt: fiftyMinAgo,
      isDemoSample: true,
      consent: {
        audioCaptureAccepted: true,
        localStorageAccepted: true,
        clinicalVerificationAccepted: true,
        confirmedBy: 'Patient (Verbal + Digital Confirmation)',
        consentedAt: oneHourAgo,
        languagePresented: 'te',
      },
      messages: [
        {
          id: 'msg-demo-1',
          role: 'patient',
          originalText: 'నాకు మూడు రోజులుగా కడుపు నొప్పిగా ఉంది.',
          originalLanguage: 'te',
          translatedText: 'I have had stomach pain for three days.',
          backTranslation: 'నాకు మూడు రోజులుగా కడుపులో నొప్పి ఉంది.',
          translatedLanguage: 'en',
          timestamp: new Date(now - 62 * 60 * 1000).toISOString(),
          confidence: 'high',
          isCodeMixed: false,
          uncertaintyNotes: [],
          audioWarnings: [],
          medicalHighlights: [
            {
              text: 'three days',
              category: 'duration',
              needsVerification: true,
              note: 'Confirm onset 3 days ago',
              verified: true,
            },
          ],
          editedManually: false,
          providerUsed: 'demo-mode',
          status: 'confirmed',
        },
        {
          id: 'msg-demo-2',
          role: 'doctor',
          originalText:
            'On a scale of 1 to 10, how severe is the stomach pain, and have you had any fever or vomiting?',
          originalLanguage: 'en',
          translatedText:
            '1 నుండి 10 స్కేల్‌లో మీ కడుపు నొప్పి ఎంత తీవ్రంగా ఉంది? మీకు జ్వరం లేదా వాంతులు ఉన్నాయా?',
          backTranslation:
            'On a scale of 1 to 10 how severe is your stomach pain? Do you have fever or vomiting?',
          translatedLanguage: 'te',
          timestamp: new Date(now - 60 * 60 * 1000).toISOString(),
          confidence: 'high',
          isCodeMixed: false,
          uncertaintyNotes: [],
          audioWarnings: [],
          medicalHighlights: [
            {
              text: '1 to 10',
              category: 'number',
              needsVerification: true,
              note: 'Pain scale range',
              verified: true,
            },
          ],
          editedManually: false,
          providerUsed: 'demo-mode',
          status: 'confirmed',
        },
        {
          id: 'msg-demo-3',
          role: 'patient',
          originalText:
            'పై కడుపులో మంటగా మరియు తీవ్రమైన నొప్పిగా ఉంది, పదికి ఏడు ఉంటుంది. నాకు జ్వరం లేదు, వాంతులు కూడా లేవు. కానీ నాకు Penicillin అలర్జీ ఉంది.',
          originalLanguage: 'te',
          translatedText:
            'There is a burning and severe pain in my upper stomach, about 7 out of 10. I have no fever and no vomiting. However, I have a Penicillin allergy.',
          backTranslation:
            'పై కడుపులో మంట, తీవ్రమైన నొప్పి 10కి 7 ఉంది. జ్వరం లేదు, వాంతులు లేవు. పెన్సిలిన్ అలర్జీ ఉంది.',
          translatedLanguage: 'en',
          timestamp: new Date(now - 57 * 60 * 1000).toISOString(),
          confidence: 'high',
          isCodeMixed: true,
          uncertaintyNotes: [
            'Mixed Telugu-English term detected ("Penicillin"). Verified by speaker.',
          ],
          audioWarnings: [],
          medicalHighlights: [
            {
              text: '7 out of 10',
              category: 'severity',
              needsVerification: true,
              note: 'Reported pain rating',
              verified: true,
            },
            {
              text: 'no fever',
              category: 'negation',
              needsVerification: true,
              note: 'Patient denies fever',
              verified: true,
            },
            {
              text: 'no vomiting',
              category: 'negation',
              needsVerification: true,
              note: 'Patient denies vomiting',
              verified: true,
            },
            {
              text: 'Penicillin allergy',
              category: 'allergy',
              needsVerification: true,
              note: 'Critical medication allergy',
              verified: true,
            },
          ],
          editedManually: false,
          providerUsed: 'demo-mode',
          status: 'confirmed',
        },
        {
          id: 'msg-demo-4',
          role: 'doctor',
          originalText:
            'Please avoid spicy and oily food for 3 days, drink plenty of water, and do not take Aspirin or Ibuprofen on an empty stomach. Follow up in 2 days or sooner if fever develops.',
          originalLanguage: 'en',
          translatedText:
            'దయచేసి 3 రోజుల పాటు కారం మరియు నూనె ఆహారాన్ని మానండి, తగినంత నీరు త్రాగండి, మరియు ఖాళీ కడుపుతో Aspirin లేదా Ibuprofen తీసుకోవద్దు. 2 రోజుల్లో మళ్ళీ చూపించండి లేదా జ్వరం వస్తే వెంటనే రండి.',
          backTranslation:
            'Please avoid spicy and oily food for 3 days, drink water, do not take Aspirin or Ibuprofen on empty stomach, and follow up in 2 days.',
          translatedLanguage: 'te',
          timestamp: new Date(now - 54 * 60 * 1000).toISOString(),
          confidence: 'high',
          isCodeMixed: true,
          uncertaintyNotes: [],
          audioWarnings: [],
          medicalHighlights: [
            {
              text: '3 days',
              category: 'duration',
              needsVerification: true,
              note: 'Dietary guidance duration',
              verified: true,
            },
            {
              text: 'do not take',
              category: 'negation',
              needsVerification: true,
              note: 'Medication avoidance instruction',
              verified: true,
            },
            {
              text: 'Aspirin',
              category: 'medicine',
              needsVerification: true,
              note: 'Medicine to avoid',
              verified: true,
            },
            {
              text: 'Ibuprofen',
              category: 'medicine',
              needsVerification: true,
              note: 'Medicine to avoid',
              verified: true,
            },
          ],
          editedManually: false,
          providerUsed: 'demo-mode',
          status: 'confirmed',
        },
      ],
      summary: {
        generatedAt: fiftyMinAgo,
        providerUsed: 'demo-mode',
        patientReportedSymptoms: [
          'Upper abdominal burning pain',
          'Pain worsens after evening meals',
        ],
        durationAndSeverity: [
          'Duration: 3 days',
          'Severity: Reported as 7/10 (severe, burning)',
        ],
        relevantPatientResponses: [
          'Denies fever and denies vomiting',
          'Reported Penicillin allergy',
        ],
        doctorObservations: [
          'Bilingual Telugu-English consultation completed with verified allergy and negation terms',
          'Patient alert and able to localize discomfort to upper abdomen',
        ],
        doctorProvidedAdvice: [
          'Avoid spicy and oily foods for 3 days and maintain hydration',
          'Do not take Aspirin or Ibuprofen on an empty stomach',
          'Return in 2 days for follow-up or immediately if fever or worsening pain occurs',
        ],
        unresolvedQuestions: [
          'Confirm prior history of acid reflux or regular home medications',
        ],
        verificationFlags: [
          'Allergy: Penicillin allergy reported by patient',
          'Negations: No fever, no vomiting',
          'Medications mentioned to avoid: Aspirin, Ibuprofen',
        ],
        approved: true,
        approvedBy: 'Dr. Ananya Rao',
        approvedAt: fiftyMinAgo,
        doctorNotes: 'Reviewed directly with patient via Telugu audio playback.',
      },
    },
    {
      id: 'demo-session-bedside-followup',
      referenceCode: 'SV-2026-1038',
      title: 'Face-to-Face Fever & Cough Intake (Demo)',
      mode: 'face-to-face',
      patientLanguage: 'te',
      doctorLanguage: 'en',
      processingMode: 'demo',
      status: 'completed',
      createdAt: yesterday,
      updatedAt: yesterday,
      isDemoSample: true,
      consent: {
        audioCaptureAccepted: true,
        localStorageAccepted: true,
        clinicalVerificationAccepted: true,
        confirmedBy: 'Patient (Bedside Digital Consent)',
        consentedAt: yesterday,
        languagePresented: 'te',
      },
      messages: [
        {
          id: 'msg-demo-b1',
          role: 'patient',
          originalText:
            'నిన్న రాత్రి నుండి జ్వరం మరియు దగ్గు ఉంది. Dolo 650 ఒక టాబ్లెట్ వేసుకున్నాను, కానీ తగ్గలేదు.',
          originalLanguage: 'te',
          translatedText:
            'I have had fever and cough since last night. I took one Dolo 650 tablet, but it did not come down.',
          backTranslation:
            'నిన్న రాత్రి నుండి జ్వరం, దగ్గు ఉంది. ఒక Dolo 650 మాత్ర వేసుకున్నాను కానీ తగ్గలేదు.',
          translatedLanguage: 'en',
          timestamp: yesterday,
          confidence: 'high',
          isCodeMixed: true,
          uncertaintyNotes: ['Code-mixed Telugu-English utterance ("Dolo 650").'],
          audioWarnings: [],
          medicalHighlights: [
            {
              text: 'Dolo 650',
              category: 'medicine',
              needsVerification: true,
              note: 'Verify paracetamol 650 mg intake',
              verified: true,
            },
            {
              text: 'one tablet',
              category: 'dosage',
              needsVerification: true,
              note: 'Verify dose count',
              verified: true,
            },
          ],
          editedManually: false,
          providerUsed: 'demo-mode',
          status: 'confirmed',
        },
      ],
      summary: null,
    },
  ];
}
