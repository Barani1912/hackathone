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
    "tamil_text": "வலி எங்கே இருக்கிறது?",
    "tamil_native_text": [
      "எங்க வலிக்குது?",
      "எந்த இடத்துல வலி இருக்கு?",
      "வலி கரெக்டா எங்க இருக்குன்னு காட்டுங்க."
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
    "tamil_text": "இந்தப் பிரச்சினை எவ்வளவு நாட்களாக இருக்கிறது?",
    "tamil_native_text": [
      "எத்தனை நாளா இந்த பிரச்சினை இருக்கு?",
      "எப்போல இருந்து இப்படி இருக்கு?",
      "இது ஆரம்பிச்சு எத்தனை நாள் ஆச்சு?"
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
    "tamil_text": "வலி தொடர்ந்து இருக்கிறதா அல்லது விட்டு விட்டு வருகிறதா?",
    "tamil_native_text": [
      "வலி விடாம தொடர்ந்து இருக்கா, இல்ல விட்டு விட்டு வருதா?",
      "எப்பவும் வலிக்குதா இல்ல அப்பப்போ வந்து போகுதா?"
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
    "tamil_text": "உங்களுக்கு காய்ச்சல் அல்லது குளிர் நடுக்கம் இருக்கிறதா?",
    "tamil_native_text": [
      "காய்ச்சல் இருக்கா, குளிர் நடுக்கம் ஏதாச்சும் இருக்கா?",
      "உடம்பு சூடா இருக்கா இல்ல குளிருதா?"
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
    "tamil_text": "உங்களுக்கு இருமல் அல்லது மூச்சுத்திணறல் இருக்கிறதா?",
    "tamil_native_text": [
      "இருமல் இருக்கா, மூச்சு வாங்கற மாதிரி இருக்கா?",
      "மூச்சு விட ஏதாச்சும் கஷ்டமா இருக்கா?"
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
    "tamil_text": "உங்களுக்கு வாந்தி அல்லது வயிற்றுப்போக்கு ஏற்பட்டதா?",
    "tamil_native_text": [
      "வாந்தி இல்லனா லூஸ் மோஷன் ஏதாச்சும் போச்சா?",
      "வாந்தி, பேதி ஏதாச்சும் இருக்கா?"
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
    "tamil_text": "நீங்கள் இப்போது ஏதாவது மருந்துகள் சாப்பிடுகிறீர்களா?",
    "tamil_native_text": [
      "இப்போ ஏதாச்சும் மாத்திரை, மருந்து சாப்பிடுறீங்களா?",
      "ரெகுலரா ஏதாச்சும் டேப்லெட் எடுக்குறீங்களா?"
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
    "tamil_text": "உங்களுக்கு மருந்து அல்லது உணவு ஒவ்வாமை ஏதேனும் உள்ளதா?",
    "tamil_native_text": [
      "ஏதாச்சும் மாத்திரை இல்ல ஃபுட் அலர்ஜி இருக்கா?",
      "எந்த மருந்தாச்சும் ஒத்துக்காம போயிருக்கா?"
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
    "tamil_text": "1 முதல் 10 வரை சொன்னால், வலி எவ்வளவு தீவிரமாக இருக்கிறது?",
    "tamil_native_text": [
      "1 ல இருந்து 10 வரை சொன்னா, வலி எவ்வளவு அதிகமா இருக்கு?",
      "ரொம்ப தாங்க முடியாத வலியா இருக்கா?"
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
    "tamil_text": "உங்களுக்கு சர்க்கரை நோய் அல்லது ரத்த அழுத்தம் உள்ளதா?",
    "tamil_native_text": [
      "சுகர், பிபி ஏதாச்சும் இருக்கா?",
      "சர்க்கரை நோய் இல்ல பிரஷர் இருக்கா?"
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
    "tamil_text": "சிறுநீர் கழிக்கும் போது வலி அல்லது எரிச்சல் இருக்கிறதா?",
    "tamil_native_text": [
      "யூரின் போகும்போது வலி இல்லனா எரிச்சல் இருக்கா?",
      "சிறுநீர் போறதுல ஏதாச்சும் சிரமம் இருக்கா?"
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
    "tamil_text": "உங்களுக்கு தூக்கம் மற்றும் பசி சரியாக இருக்கிறதா?",
    "tamil_native_text": [
      "சாப்பாடு, தூக்கம்லாம் சரியா இருக்கா?",
      "நல்லா தூக்கம் வருதா, பசி எடுக்குதா?"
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
    "tamil_text": "உங்களுக்கு தலைவலி அல்லது கண் பார்வை மங்கலாக இருக்கிறதா?",
    "tamil_native_text": [
      "தலைவலி இல்லனா கண்ணு மங்கலா தெரியுற மாதிரி இருக்கா?",
      "தலை ரொம்ப பாரமா சுத்துற மாதிரி இருக்கா?"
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
    "tamil_text": "உங்களுக்கு முன்பு ஏதேனும் அறுவை சிகிச்சை நடந்துள்ளதா?",
    "tamil_native_text": [
      "முன்னாடி ஏதாச்சும் ஆபரேஷன் பண்ணியிருக்கா?",
      "உடம்புல ஏதாச்சும் சர்ஜரி நடந்திருக்கா?"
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
    "tamil_text": "நீங்கள் தற்போது கர்ப்பமாக இருக்கிறீர்களா?",
    "tamil_native_text": [
      "இப்போ கன்சீவா (கர்ப்பமா) இருக்கீங்களா?",
      "விசேஷமா ஏதாச்சும் இருக்கீங்களா?"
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
    "tamil_text": "நீங்கள் சொன்னதை தயவுசெய்து மெதுவாக மீண்டும் சொல்லுங்கள்.",
    "tamil_native_text": [
      "கொஞ்சம் ஸ்லோவா சொல்லுங்க.",
      "இன்னொரு வாட்டி கொஞ்சம் ஸ்லோவா சொல்லுங்க.",
      "திரும்பவும் கொஞ்சம் ஸ்லோவா சொல்லுங்க."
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
    "tamil_text": "உங்களுக்கு நெஞ்சு வலி அல்லது படபடப்பு இருக்கிறதா?",
    "tamil_native_text": [
      "நெஞ்சு வலி இல்லனா படபடப்பா இருக்கா?",
      "நெஞ்சு பாரமா அமுக்குற மாதிரி இருக்கா?"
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
    "tamil_text": "இந்தப் பிரச்சினை திடீரென்று ஆரம்பித்ததா அல்லது படிப்படியாக வந்ததா?",
    "tamil_native_text": [
      "திடீர்னு வந்ததா இல்ல கொஞ்சம் கொஞ்சமா வந்ததா?",
      "திடீர்னு ஆரம்பிச்சதா?"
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
    "tamil_text": "உடலில் வீக்கம், அரிப்பு அல்லது தடிப்புகள் ஏதேனும் உள்ளதா?",
    "tamil_native_text": [
      "உடம்புல வீக்கம், அரிப்பு இல்லனா தடிப்பு ஏதாச்சும் இருக்கா?",
      "கால் வீக்கம் ஏதாச்சும் இருக்கா?"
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
    "tamil_text": "இன்று நீங்கள் ஏதேனும் சாப்பிட்டீர்களா அல்லது வெறும் வயிற்றுடன் இருக்கிறீர்களா?",
    "tamil_native_text": [
      "இன்னைக்கு ஏதாச்சும் சாப்பிட்டீங்களா இல்ல வெறும் வயிறா?",
      "காலைல சாப்ட்டீங்களா?"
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
    "tamil_text": "புகைபிடித்தல் அல்லது மது அருந்தும் பழக்கம் உள்ளதா?",
    "tamil_native_text": [
      "சிகரெட், பீடி இல்லனா ட்ரிங்க்ஸ் பழக்கம் ஏதாச்சும் இருக்கா?",
      "புகையிலை பழக்கம் ஏதாச்சும் இருக்கா?"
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
    "tamil_text": "உங்கள் வீட்டில் வேறு யாருக்காவது இதே போன்ற அறிகுறிகள் உள்ளதா?",
    "tamil_native_text": [
      "வீட்ல வேற யாருக்காச்சும் இதே மாதிரி காய்ச்சல் இல்லனா உடம்பு சரியில்லாம இருக்கா?",
      "குடும்பத்துல மத்தவங்க யாருக்காச்சும் இந்த தொந்தரவு இருக்கா?"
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
  symptom_detail: 'Symptoms',
  vital_symptoms: 'Vital Signs',
  history: 'Medical History',
  safety: 'Safety Check',
  general: 'General Health',
  neuro: 'Neurological',
  fallback: 'Clarification',
};
