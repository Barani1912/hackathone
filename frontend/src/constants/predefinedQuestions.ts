export interface PredefinedQuestion {
  id: string;
  intent: string;
  english_text: string;
  tamil_text: string;
  tamil_native_text: string[];
  audio_filename: string;
  audio_filenames?: string[];
  category: 'intake' | 'symptom_detail' | 'vital_symptoms' | 'history' | 'safety' | 'general' | 'neuro' | 'fallback';
  reviewed?: boolean;
}

// 22 clinically approved intake questions (Tamil <-> English)
// Pre-generated offline audio files with colloquial/native Tamil spoken variations.
export const PREDEFINED_QUESTIONS: PredefinedQuestion[] = [
  {
    "id": "Q01",
    "intent": "CHIEF_COMPLAINT",
    "english_text": "Where is the pain?",
    "tamil_text": "à®µà®²à®¿ à®Žà®™à¯à®•à¯‡ à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à¯?",
    "tamil_native_text": [
      "à®Žà®™à¯à®• à®µà®²à®¿à®•à¯à®•à¯à®¤à¯?",
      "à®Žà®¨à¯à®¤ à®‡à®Ÿà®¤à¯à®¤à¯à®² à®µà®²à®¿ à®‡à®°à¯à®•à¯à®•à¯?",
      "à®µà®²à®¿ à®•à®°à¯†à®•à¯à®Ÿà®¾ à®Žà®™à¯à®• à®‡à®°à¯à®•à¯à®•à¯à®©à¯à®©à¯ à®•à®¾à®Ÿà¯à®Ÿà¯à®™à¯à®•."
    ],
    "audio_filename": "q01_pain_location.mp3",
    "category": "intake",
    "reviewed": true,
    "audio_filenames": [
      "q01_pain_location_v1.mp3",
      "q01_pain_location_v2.mp3",
      "q01_pain_location_v3.mp3"
    ]
  },
  {
    "id": "Q02",
    "intent": "DURATION",
    "english_text": "How long have you had this problem?",
    "tamil_text": "à®‡à®¨à¯à®¤à®ªà¯ à®ªà®¿à®°à®šà¯à®šà®¿à®©à¯ˆ à®Žà®µà¯à®µà®³à®µà¯ à®¨à®¾à®Ÿà¯à®•à®³à®¾à®• à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à¯?",
    "tamil_native_text": [
      "à®Žà®¤à¯à®¤à®©à¯ˆ à®¨à®¾à®³à®¾ à®‡à®¨à¯à®¤ à®ªà®¿à®°à®šà¯à®šà®¿à®©à¯ˆ à®‡à®°à¯à®•à¯à®•à¯?",
      "à®Žà®ªà¯à®ªà¯‹à®² à®‡à®°à¯à®¨à¯à®¤à¯ à®‡à®ªà¯à®ªà®Ÿà®¿ à®‡à®°à¯à®•à¯à®•à¯?",
      "à®‡à®¤à¯ à®†à®°à®®à¯à®ªà®¿à®šà¯à®šà¯ à®Žà®¤à¯à®¤à®©à¯ˆ à®¨à®¾à®³à¯ à®†à®šà¯à®šà¯?"
    ],
    "audio_filename": "q02_duration.mp3",
    "category": "intake",
    "reviewed": true,
    "audio_filenames": [
      "q02_duration_v1.mp3",
      "q02_duration_v2.mp3",
      "q02_duration_v3.mp3"
    ]
  },
  {
    "id": "Q03",
    "intent": "NATURE_OF_PAIN",
    "english_text": "Is the pain constant or does it come and go?",
    "tamil_text": "à®µà®²à®¿ à®¤à¯Šà®Ÿà®°à¯à®¨à¯à®¤à¯ à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾ à®…à®²à¯à®²à®¤à¯ à®µà®¿à®Ÿà¯à®Ÿà¯ à®µà®¿à®Ÿà¯à®Ÿà¯ à®µà®°à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®µà®²à®¿ à®µà®¿à®Ÿà®¾à®® à®¤à¯Šà®Ÿà®°à¯à®¨à¯à®¤à¯ à®‡à®°à¯à®•à¯à®•à®¾, à®‡à®²à¯à®² à®µà®¿à®Ÿà¯à®Ÿà¯ à®µà®¿à®Ÿà¯à®Ÿà¯ à®µà®°à¯à®¤à®¾?",
      "à®Žà®ªà¯à®ªà®µà¯à®®à¯ à®µà®²à®¿à®•à¯à®•à¯à®¤à®¾ à®‡à®²à¯à®² à®…à®ªà¯à®ªà®ªà¯à®ªà¯‹ à®µà®¨à¯à®¤à¯ à®ªà¯‹à®•à¯à®¤à®¾?"
    ],
    "audio_filename": "q03_nature_pain.mp3",
    "category": "symptom_detail",
    "reviewed": true,
    "audio_filenames": [
      "q03_nature_pain_v1.mp3",
      "q03_nature_pain_v2.mp3"
    ]
  },
  {
    "id": "Q04",
    "intent": "FEVER_SCREEN",
    "english_text": "Do you have a fever or chills?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®•à®¾à®¯à¯à®šà¯à®šà®²à¯ à®…à®²à¯à®²à®¤à¯ à®•à¯à®³à®¿à®°à¯ à®¨à®Ÿà¯à®•à¯à®•à®®à¯ à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®•à®¾à®¯à¯à®šà¯à®šà®²à¯ à®‡à®°à¯à®•à¯à®•à®¾, à®•à¯à®³à®¿à®°à¯ à®¨à®Ÿà¯à®•à¯à®•à®®à¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®‰à®Ÿà®®à¯à®ªà¯ à®šà¯‚à®Ÿà®¾ à®‡à®°à¯à®•à¯à®•à®¾ à®‡à®²à¯à®² à®•à¯à®³à®¿à®°à¯à®¤à®¾?"
    ],
    "audio_filename": "q04_fever.mp3",
    "category": "vital_symptoms",
    "reviewed": true,
    "audio_filenames": [
      "q04_fever_v1.mp3",
      "q04_fever_v2.mp3"
    ]
  },
  {
    "id": "Q05",
    "intent": "RESPIRATORY",
    "english_text": "Do you have any cough or shortness of breath?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®‡à®°à¯à®®à®²à¯ à®…à®²à¯à®²à®¤à¯ à®®à¯‚à®šà¯à®šà¯à®¤à¯à®¤à®¿à®£à®±à®²à¯ à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®‡à®°à¯à®®à®²à¯ à®‡à®°à¯à®•à¯à®•à®¾, à®®à¯‚à®šà¯à®šà¯ à®µà®¾à®™à¯à®•à®± à®®à®¾à®¤à®¿à®°à®¿ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®®à¯‚à®šà¯à®šà¯ à®µà®¿à®Ÿ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®•à®·à¯à®Ÿà®®à®¾ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q05_cough_breathing.mp3",
    "category": "vital_symptoms",
    "reviewed": true,
    "audio_filenames": [
      "q05_cough_breathing_v1.mp3",
      "q05_cough_breathing_v2.mp3"
    ]
  },
  {
    "id": "Q06",
    "intent": "GI_SYMPTOMS",
    "english_text": "Have you had any vomiting or loose stools?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®µà®¾à®¨à¯à®¤à®¿ à®…à®²à¯à®²à®¤à¯ à®µà®¯à®¿à®±à¯à®±à¯à®ªà¯à®ªà¯‹à®•à¯à®•à¯ à®à®±à¯à®ªà®Ÿà¯à®Ÿà®¤à®¾?",
    "tamil_native_text": [
      "à®µà®¾à®¨à¯à®¤à®¿ à®‡à®²à¯à®²à®©à®¾ à®²à¯‚à®¸à¯ à®®à¯‹à®·à®©à¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®ªà¯‹à®šà¯à®šà®¾?",
      "à®µà®¾à®¨à¯à®¤à®¿, à®ªà¯‡à®¤à®¿ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q06_gi_symptoms.mp3",
    "category": "vital_symptoms",
    "reviewed": true,
    "audio_filenames": [
      "q06_gi_symptoms_v1.mp3",
      "q06_gi_symptoms_v2.mp3"
    ]
  },
  {
    "id": "Q07",
    "intent": "MEDICATIONS",
    "english_text": "Are you currently taking any medicines?",
    "tamil_text": "à®¨à¯€à®™à¯à®•à®³à¯ à®‡à®ªà¯à®ªà¯‹à®¤à¯ à®à®¤à®¾à®µà®¤à¯ à®®à®°à¯à®¨à¯à®¤à¯à®•à®³à¯ à®šà®¾à®ªà¯à®ªà®¿à®Ÿà¯à®•à®¿à®±à¯€à®°à¯à®•à®³à®¾?",
    "tamil_native_text": [
      "à®‡à®ªà¯à®ªà¯‹ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®®à®¾à®¤à¯à®¤à®¿à®°à¯ˆ, à®®à®°à¯à®¨à¯à®¤à¯ à®šà®¾à®ªà¯à®ªà®¿à®Ÿà¯à®±à¯€à®™à¯à®•à®³à®¾?",
      "à®°à¯†à®•à¯à®²à®°à®¾ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®Ÿà¯‡à®ªà¯à®²à¯†à®Ÿà¯ à®Žà®Ÿà¯à®•à¯à®•à¯à®±à¯€à®™à¯à®•à®³à®¾?"
    ],
    "audio_filename": "q07_medications.mp3",
    "category": "history",
    "reviewed": true,
    "audio_filenames": [
      "q07_medications_v1.mp3",
      "q07_medications_v2.mp3"
    ]
  },
  {
    "id": "Q08",
    "intent": "ALLERGIES",
    "english_text": "Do you have any allergies to medicines or food?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®®à®°à¯à®¨à¯à®¤à¯ à®…à®²à¯à®²à®¤à¯ à®‰à®£à®µà¯ à®’à®µà¯à®µà®¾à®®à¯ˆ à®à®¤à¯‡à®©à¯à®®à¯ à®‰à®³à¯à®³à®¤à®¾?",
    "tamil_native_text": [
      "à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®®à®¾à®¤à¯à®¤à®¿à®°à¯ˆ à®‡à®²à¯à®² à®ƒà®ªà¯à®Ÿà¯ à®…à®²à®°à¯à®œà®¿ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®Žà®¨à¯à®¤ à®®à®°à¯à®¨à¯à®¤à®¾à®šà¯à®šà¯à®®à¯ à®’à®¤à¯à®¤à¯à®•à¯à®•à®¾à®® à®ªà¯‹à®¯à®¿à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q08_allergies.mp3",
    "category": "safety",
    "reviewed": true,
    "audio_filenames": [
      "q08_allergies_v1.mp3",
      "q08_allergies_v2.mp3"
    ]
  },
  {
    "id": "Q09",
    "intent": "SEVERITY_SCALE",
    "english_text": "On a scale of 1 to 10, how severe is the pain?",
    "tamil_text": "1 à®®à¯à®¤à®²à¯ 10 à®µà®°à¯ˆ à®šà¯Šà®©à¯à®©à®¾à®²à¯, à®µà®²à®¿ à®Žà®µà¯à®µà®³à®µà¯ à®¤à¯€à®µà®¿à®°à®®à®¾à®• à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à¯?",
    "tamil_native_text": [
      "1 à®² à®‡à®°à¯à®¨à¯à®¤à¯ 10 à®µà®°à¯ˆ à®šà¯Šà®©à¯à®©à®¾, à®µà®²à®¿ à®Žà®µà¯à®µà®³à®µà¯ à®…à®¤à®¿à®•à®®à®¾ à®‡à®°à¯à®•à¯à®•à¯?",
      "à®°à¯Šà®®à¯à®ª à®¤à®¾à®™à¯à®• à®®à¯à®Ÿà®¿à®¯à®¾à®¤ à®µà®²à®¿à®¯à®¾ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q09_severity_scale.mp3",
    "category": "symptom_detail",
    "reviewed": true,
    "audio_filenames": [
      "q09_severity_scale_v1.mp3",
      "q09_severity_scale_v2.mp3"
    ]
  },
  {
    "id": "Q10",
    "intent": "CHRONIC_CONDITIONS",
    "english_text": "Do you have diabetes or high blood pressure?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®šà®°à¯à®•à¯à®•à®°à¯ˆ à®¨à¯‹à®¯à¯ à®…à®²à¯à®²à®¤à¯ à®°à®¤à¯à®¤ à®…à®´à¯à®¤à¯à®¤à®®à¯ à®‰à®³à¯à®³à®¤à®¾?",
    "tamil_native_text": [
      "à®šà¯à®•à®°à¯, à®ªà®¿à®ªà®¿ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®šà®°à¯à®•à¯à®•à®°à¯ˆ à®¨à¯‹à®¯à¯ à®‡à®²à¯à®² à®ªà®¿à®°à®·à®°à¯ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q10_chronic_conditions.mp3",
    "category": "history",
    "reviewed": true,
    "audio_filenames": [
      "q10_chronic_conditions_v1.mp3",
      "q10_chronic_conditions_v2.mp3"
    ]
  },
  {
    "id": "Q11",
    "intent": "URINARY_SYMPTOMS",
    "english_text": "Do you have any pain or burning while urinating?",
    "tamil_text": "à®šà®¿à®±à¯à®¨à¯€à®°à¯ à®•à®´à®¿à®•à¯à®•à¯à®®à¯ à®ªà¯‹à®¤à¯ à®µà®²à®¿ à®…à®²à¯à®²à®¤à¯ à®Žà®°à®¿à®šà¯à®šà®²à¯ à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®¯à¯‚à®°à®¿à®©à¯ à®ªà¯‹à®•à¯à®®à¯à®ªà¯‹à®¤à¯ à®µà®²à®¿ à®‡à®²à¯à®²à®©à®¾ à®Žà®°à®¿à®šà¯à®šà®²à¯ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®šà®¿à®±à¯à®¨à¯€à®°à¯ à®ªà¯‹à®±à®¤à¯à®² à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®šà®¿à®°à®®à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q11_urinary_symptoms.mp3",
    "category": "symptom_detail",
    "reviewed": true,
    "audio_filenames": [
      "q11_urinary_symptoms_v1.mp3",
      "q11_urinary_symptoms_v2.mp3"
    ]
  },
  {
    "id": "Q12",
    "intent": "SLEEP_APPETITE",
    "english_text": "Are you able to sleep and eat properly?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®¤à¯‚à®•à¯à®•à®®à¯ à®®à®±à¯à®±à¯à®®à¯ à®ªà®šà®¿ à®šà®°à®¿à®¯à®¾à®• à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®šà®¾à®ªà¯à®ªà®¾à®Ÿà¯, à®¤à¯‚à®•à¯à®•à®®à¯à®²à®¾à®®à¯ à®šà®°à®¿à®¯à®¾ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®¨à®²à¯à®²à®¾ à®¤à¯‚à®•à¯à®•à®®à¯ à®µà®°à¯à®¤à®¾, à®ªà®šà®¿ à®Žà®Ÿà¯à®•à¯à®•à¯à®¤à®¾?"
    ],
    "audio_filename": "q12_sleep_appetite.mp3",
    "category": "general",
    "reviewed": true,
    "audio_filenames": [
      "q12_sleep_appetite_v1.mp3",
      "q12_sleep_appetite_v2.mp3"
    ]
  },
  {
    "id": "Q13",
    "intent": "HEADACHE_VISION",
    "english_text": "Do you have any headache or blurred vision?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®¤à®²à¯ˆà®µà®²à®¿ à®…à®²à¯à®²à®¤à¯ à®•à®£à¯ à®ªà®¾à®°à¯à®µà¯ˆ à®®à®™à¯à®•à®²à®¾à®• à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®¤à®²à¯ˆà®µà®²à®¿ à®‡à®²à¯à®²à®©à®¾ à®•à®£à¯à®£à¯ à®®à®™à¯à®•à®²à®¾ à®¤à¯†à®°à®¿à®¯à¯à®± à®®à®¾à®¤à®¿à®°à®¿ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®¤à®²à¯ˆ à®°à¯Šà®®à¯à®ª à®ªà®¾à®°à®®à®¾ à®šà¯à®¤à¯à®¤à¯à®± à®®à®¾à®¤à®¿à®°à®¿ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q13_headache_vision.mp3",
    "category": "neuro",
    "reviewed": true,
    "audio_filenames": [
      "q13_headache_vision_v1.mp3",
      "q13_headache_vision_v2.mp3"
    ]
  },
  {
    "id": "Q14",
    "intent": "PAST_SURGERY",
    "english_text": "Have you had any surgery in the past?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®®à¯à®©à¯à®ªà¯ à®à®¤à¯‡à®©à¯à®®à¯ à®…à®±à¯à®µà¯ˆ à®šà®¿à®•à®¿à®šà¯à®šà¯ˆ à®¨à®Ÿà®¨à¯à®¤à¯à®³à¯à®³à®¤à®¾?",
    "tamil_native_text": [
      "à®®à¯à®©à¯à®©à®¾à®Ÿà®¿ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®†à®ªà®°à¯‡à®·à®©à¯ à®ªà®£à¯à®£à®¿à®¯à®¿à®°à¯à®•à¯à®•à®¾?",
      "à®‰à®Ÿà®®à¯à®ªà¯à®² à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®šà®°à¯à®œà®°à®¿ à®¨à®Ÿà®¨à¯à®¤à®¿à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q14_past_surgery.mp3",
    "category": "history",
    "reviewed": true,
    "audio_filenames": [
      "q14_past_surgery_v1.mp3",
      "q14_past_surgery_v2.mp3"
    ]
  },
  {
    "id": "Q15",
    "intent": "PREGNANCY",
    "english_text": "Are you currently pregnant?",
    "tamil_text": "à®¨à¯€à®™à¯à®•à®³à¯ à®¤à®±à¯à®ªà¯‹à®¤à¯ à®•à®°à¯à®ªà¯à®ªà®®à®¾à®• à®‡à®°à¯à®•à¯à®•à®¿à®±à¯€à®°à¯à®•à®³à®¾?",
    "tamil_native_text": [
      "à®‡à®ªà¯à®ªà¯‹ à®•à®©à¯à®šà¯€à®µà®¾ (à®•à®°à¯à®ªà¯à®ªà®®à®¾) à®‡à®°à¯à®•à¯à®•à¯€à®™à¯à®•à®³à®¾?",
      "à®µà®¿à®šà¯‡à®·à®®à®¾ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à¯€à®™à¯à®•à®³à®¾?"
    ],
    "audio_filename": "q15_pregnancy.mp3",
    "category": "safety",
    "reviewed": true,
    "audio_filenames": [
      "q15_pregnancy_v1.mp3",
      "q15_pregnancy_v2.mp3"
    ]
  },
  {
    "id": "Q16",
    "intent": "CLARIFICATION",
    "english_text": "Please repeat what you just said slowly.",
    "tamil_text": "à®¨à¯€à®™à¯à®•à®³à¯ à®šà¯Šà®©à¯à®©à®¤à¯ˆ à®¤à®¯à®µà¯à®šà¯†à®¯à¯à®¤à¯ à®®à¯†à®¤à¯à®µà®¾à®• à®®à¯€à®£à¯à®Ÿà¯à®®à¯ à®šà¯Šà®²à¯à®²à¯à®™à¯à®•à®³à¯.",
    "tamil_native_text": [
      "à®•à¯Šà®žà¯à®šà®®à¯ à®¸à¯à®²à¯‹à®µà®¾ à®šà¯Šà®²à¯à®²à¯à®™à¯à®•.",
      "à®‡à®©à¯à®©à¯Šà®°à¯ à®µà®¾à®Ÿà¯à®Ÿà®¿ à®•à¯Šà®žà¯à®šà®®à¯ à®¸à¯à®²à¯‹à®µà®¾ à®šà¯Šà®²à¯à®²à¯à®™à¯à®•.",
      "à®¤à®¿à®°à¯à®®à¯à®ªà®µà¯à®®à¯ à®•à¯Šà®žà¯à®šà®®à¯ à®¸à¯à®²à¯‹à®µà®¾ à®šà¯Šà®²à¯à®²à¯à®™à¯à®•."
    ],
    "audio_filename": "q16_repeat_slowly.mp3",
    "category": "fallback",
    "reviewed": true,
    "audio_filenames": [
      "q16_repeat_slowly_v1.mp3",
      "q16_repeat_slowly_v2.mp3",
      "q16_repeat_slowly_v3.mp3"
    ]
  },
  {
    "id": "Q17",
    "intent": "CHEST_PAIN",
    "english_text": "Do you have any chest pain or palpitations?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯à®•à¯à®•à¯ à®¨à¯†à®žà¯à®šà¯ à®µà®²à®¿ à®…à®²à¯à®²à®¤à¯ à®ªà®Ÿà®ªà®Ÿà®ªà¯à®ªà¯ à®‡à®°à¯à®•à¯à®•à®¿à®±à®¤à®¾?",
    "tamil_native_text": [
      "à®¨à¯†à®žà¯à®šà¯ à®µà®²à®¿ à®‡à®²à¯à®²à®©à®¾ à®ªà®Ÿà®ªà®Ÿà®ªà¯à®ªà®¾ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®¨à¯†à®žà¯à®šà¯ à®ªà®¾à®°à®®à®¾ à®…à®®à¯à®•à¯à®•à¯à®± à®®à®¾à®¤à®¿à®°à®¿ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q17_chest_pain.mp3",
    "category": "vital_symptoms",
    "reviewed": true,
    "audio_filenames": [
      "q17_chest_pain_v1.mp3",
      "q17_chest_pain_v2.mp3"
    ]
  },
  {
    "id": "Q18",
    "intent": "ONSET_PATTERN",
    "english_text": "Did this problem start suddenly or gradually?",
    "tamil_text": "à®‡à®¨à¯à®¤à®ªà¯ à®ªà®¿à®°à®šà¯à®šà®¿à®©à¯ˆ à®¤à®¿à®Ÿà¯€à®°à¯†à®©à¯à®±à¯ à®†à®°à®®à¯à®ªà®¿à®¤à¯à®¤à®¤à®¾ à®…à®²à¯à®²à®¤à¯ à®ªà®Ÿà®¿à®ªà¯à®ªà®Ÿà®¿à®¯à®¾à®• à®µà®¨à¯à®¤à®¤à®¾?",
    "tamil_native_text": [
      "à®¤à®¿à®Ÿà¯€à®°à¯à®©à¯ à®µà®¨à¯à®¤à®¤à®¾ à®‡à®²à¯à®² à®•à¯Šà®žà¯à®šà®®à¯ à®•à¯Šà®žà¯à®šà®®à®¾ à®µà®¨à¯à®¤à®¤à®¾?",
      "à®¤à®¿à®Ÿà¯€à®°à¯à®©à¯ à®†à®°à®®à¯à®ªà®¿à®šà¯à®šà®¤à®¾?"
    ],
    "audio_filename": "q18_onset_pattern.mp3",
    "category": "symptom_detail",
    "reviewed": true,
    "audio_filenames": [
      "q18_onset_pattern_v1.mp3",
      "q18_onset_pattern_v2.mp3"
    ]
  },
  {
    "id": "Q19",
    "intent": "SWELLING_RASH",
    "english_text": "Do you have any swelling, itching, or rashes?",
    "tamil_text": "à®‰à®Ÿà®²à®¿à®²à¯ à®µà¯€à®•à¯à®•à®®à¯, à®…à®°à®¿à®ªà¯à®ªà¯ à®…à®²à¯à®²à®¤à¯ à®¤à®Ÿà®¿à®ªà¯à®ªà¯à®•à®³à¯ à®à®¤à¯‡à®©à¯à®®à¯ à®‰à®³à¯à®³à®¤à®¾?",
    "tamil_native_text": [
      "à®‰à®Ÿà®®à¯à®ªà¯à®² à®µà¯€à®•à¯à®•à®®à¯, à®…à®°à®¿à®ªà¯à®ªà¯ à®‡à®²à¯à®²à®©à®¾ à®¤à®Ÿà®¿à®ªà¯à®ªà¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®•à®¾à®²à¯ à®µà¯€à®•à¯à®•à®®à¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q19_swelling_rash.mp3",
    "category": "symptom_detail",
    "reviewed": true,
    "audio_filenames": [
      "q19_swelling_rash_v1.mp3",
      "q19_swelling_rash_v2.mp3"
    ]
  },
  {
    "id": "Q20",
    "intent": "FOOD_INTAKE",
    "english_text": "Have you eaten food today or are you on an empty stomach?",
    "tamil_text": "à®‡à®©à¯à®±à¯ à®¨à¯€à®™à¯à®•à®³à¯ à®à®¤à¯‡à®©à¯à®®à¯ à®šà®¾à®ªà¯à®ªà®¿à®Ÿà¯à®Ÿà¯€à®°à¯à®•à®³à®¾ à®…à®²à¯à®²à®¤à¯ à®µà¯†à®±à¯à®®à¯ à®µà®¯à®¿à®±à¯à®±à¯à®Ÿà®©à¯ à®‡à®°à¯à®•à¯à®•à®¿à®±à¯€à®°à¯à®•à®³à®¾?",
    "tamil_native_text": [
      "à®‡à®©à¯à®©à¯ˆà®•à¯à®•à¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®šà®¾à®ªà¯à®ªà®¿à®Ÿà¯à®Ÿà¯€à®™à¯à®•à®³à®¾ à®‡à®²à¯à®² à®µà¯†à®±à¯à®®à¯ à®µà®¯à®¿à®±à®¾?",
      "à®•à®¾à®²à¯ˆà®² à®šà®¾à®ªà¯à®Ÿà¯à®Ÿà¯€à®™à¯à®•à®³à®¾?"
    ],
    "audio_filename": "q20_food_intake.mp3",
    "category": "general",
    "reviewed": true,
    "audio_filenames": [
      "q20_food_intake_v1.mp3",
      "q20_food_intake_v2.mp3"
    ]
  },
  {
    "id": "Q21",
    "intent": "HABITS_SCREEN",
    "english_text": "Do you smoke, drink alcohol, or chew tobacco?",
    "tamil_text": "à®ªà¯à®•à¯ˆà®ªà®¿à®Ÿà®¿à®¤à¯à®¤à®²à¯ à®…à®²à¯à®²à®¤à¯ à®®à®¤à¯ à®…à®°à¯à®¨à¯à®¤à¯à®®à¯ à®ªà®´à®•à¯à®•à®®à¯ à®‰à®³à¯à®³à®¤à®¾?",
    "tamil_native_text": [
      "à®šà®¿à®•à®°à¯†à®Ÿà¯, à®ªà¯€à®Ÿà®¿ à®‡à®²à¯à®²à®©à®¾ à®Ÿà¯à®°à®¿à®™à¯à®•à¯à®¸à¯ à®ªà®´à®•à¯à®•à®®à¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®ªà¯à®•à¯ˆà®¯à®¿à®²à¯ˆ à®ªà®´à®•à¯à®•à®®à¯ à®à®¤à®¾à®šà¯à®šà¯à®®à¯ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q21_habits_screen.mp3",
    "category": "history",
    "reviewed": true,
    "audio_filenames": [
      "q21_habits_screen_v1.mp3",
      "q21_habits_screen_v2.mp3"
    ]
  },
  {
    "id": "Q22",
    "intent": "FAMILY_SYMPTOMS",
    "english_text": "Does anyone else in your family have these same symptoms?",
    "tamil_text": "à®‰à®™à¯à®•à®³à¯ à®µà¯€à®Ÿà¯à®Ÿà®¿à®²à¯ à®µà¯‡à®±à¯ à®¯à®¾à®°à¯à®•à¯à®•à®¾à®µà®¤à¯ à®‡à®¤à¯‡ à®ªà¯‹à®©à¯à®± à®…à®±à®¿à®•à¯à®±à®¿à®•à®³à¯ à®‰à®³à¯à®³à®¤à®¾?",
    "tamil_native_text": [
      "à®µà¯€à®Ÿà¯à®² à®µà¯‡à®± à®¯à®¾à®°à¯à®•à¯à®•à®¾à®šà¯à®šà¯à®®à¯ à®‡à®¤à¯‡ à®®à®¾à®¤à®¿à®°à®¿ à®•à®¾à®¯à¯à®šà¯à®šà®²à¯ à®‡à®²à¯à®²à®©à®¾ à®‰à®Ÿà®®à¯à®ªà¯ à®šà®°à®¿à®¯à®¿à®²à¯à®²à®¾à®® à®‡à®°à¯à®•à¯à®•à®¾?",
      "à®•à¯à®Ÿà¯à®®à¯à®ªà®¤à¯à®¤à¯à®² à®®à®¤à¯à®¤à®µà®™à¯à®• à®¯à®¾à®°à¯à®•à¯à®•à®¾à®šà¯à®šà¯à®®à¯ à®‡à®¨à¯à®¤ à®¤à¯Šà®¨à¯à®¤à®°à®µà¯ à®‡à®°à¯à®•à¯à®•à®¾?"
    ],
    "audio_filename": "q22_family_symptoms.mp3",
    "category": "history",
    "reviewed": true,
    "audio_filenames": [
      "q22_family_symptoms_v1.mp3",
      "q22_family_symptoms_v2.mp3"
    ]
  }
];

export const CATEGORY_LABELS: Record<PredefinedQuestion['category'], string> = {
  intake: 'Chief Complaint',
  symptom_detail: 'Symptom Detail',
  vital_symptoms: 'Vital Symptoms',
  history: 'Medical History',
  safety: 'Safety Check',
  general: 'General',
  neuro: 'Neurological',
  fallback: 'Clarification',
};
