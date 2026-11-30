export type CivicRelevance =
  | "relevant"
  | "unrelated"
  | "needs_clarification";

type CivicCategory =
  | "roads"
  | "drainage"
  | "drinking_water"
  | "streetlights"
  | "public_facilities"
  | "other";

const categoryTerms: Record<CivicCategory, string[]> = {
  roads: [
    "road",
    "roads",
    "सड़क",
    "सड़क",
    "రోడ్డు",
    "రహదారి",
    "రహదారులు",
    "sadak",
    "rasta",
  ],
  drainage: [
    "drainage",
    "drain",
    "sewage",
    "sewer",
    "नाली",
    "नालियां",
    "सीवर",
    "जलनिकासी",
    "కాలువ",
    "డ్రైనేజీ",
    "మురుగు కాలువ",
    "naali",
    "nala",
  ],
  drinking_water: [
    "drinking water",
    "water supply",
    "पेयजल",
    "पानी की आपूर्ति",
    "నిత్యావసర నీరు",
    "తాగునీరు",
    "నీటి సరఫరా",
    "pani supply",
    "paani supply",
  ],
  streetlights: [
    "street light",
    "street lights",
    "streetlight",
    "streetlights",
    "स्ट्रीट लाइट",
    "सड़क की लाइट",
    "వీధి దీపం",
    "వీధి దీపాలు",
    "స్ట్రీట్ లైట్",
  ],
  public_facilities: [
    "public facility",
    "public facilities",
    "school",
    "school building",
    "anganwadi",
    "public toilet",
    "community hall",
    "public building",
    "park",
    "bus stop",
    "bus shelter",
    "panchayat office",
    "स्वास्थ्य केंद्र भवन",
    "विद्यालय",
    "स्कूल",
    "आंगनवाड़ी",
    "सार्वजनिक शौचालय",
    "सामुदायिक भवन",
    "పాఠశాల",
    "అంగన్వాడీ",
    "ప్రజా మరుగుదొడ్డి",
    "కమ్యూనిటీ హాల్",
    "ప్రభుత్వ భవనం",
    "పార్క్",
  ],
  other: [
    "public works",
    "village infrastructure",
    "garbage collection",
    "waste collection",
    "solid waste",
    "transformer",
    "electricity pole",
    "irrigation canal",
    "ग्राम विकास",
    "सार्वजनिक निर्माण",
    "कचरा संग्रह",
    "कूड़ा उठाना",
    "ट्रांसफॉर्मर",
    "बिजली का खंभा",
    "सिंचाई नहर",
    "గ్రామ అభివృద్ధి",
    "ప్రజా పనులు",
    "చెత్త సేకరణ",
    "చెత్త తొలగింపు",
    "ట్రాన్స్‌ఫార్మర్",
    "విద్యుత్ స్తంభం",
    "సాగునీటి కాలువ",
  ],
};

const assetTerms: Record<CivicCategory, string[]> = {
  roads: [
    ...categoryTerms.roads,
    "street",
    "streets",
    "highway",
    "bridge",
    "culvert",
    "footpath",
    "पुल",
    "వంతెన",
    "కాలిబాట",
    "గుంటలు",
    "गड्ढे",
  ],
  drainage: [
    ...categoryTerms.drainage,
    "gutter",
    "manhole",
    "storm drain",
    "नाला",
    "మురుగు",
    "మురుగునీరు",
    "naala",
  ],
  drinking_water: [
    ...categoryTerms.drinking_water,
    "water pipe",
    "water pipeline",
    "public tap",
    "tap water",
    "borewell",
    "bore well",
    "handpump",
    "hand pump",
    "water tank",
    "नल",
    "हैंडपंप",
    "बोरवेल",
    "నీటి పైపు",
    "కుళాయి",
    "బోరు",
    "చేతి పంపు",
  ],
  streetlights: [
    ...categoryTerms.streetlights,
    "street lamp",
    "lamp post",
    "light pole",
    "బల్బు",
    "వీధి లైటు",
  ],
  public_facilities: [
    ...categoryTerms.public_facilities,
    "library",
    "playground",
    "health center building",
    "primary health center building",
    "పుస్తకాలయం",
    "ఆరోగ్య కేంద్రం భవనం",
    "पुस्तकालय",
    "toilet",
    "శౌచాలయం",
    "शौचालय",
  ],
  other: [
    ...categoryTerms.other,
    "public waste bin",
    "public power line",
    "garbage not collected",
    "waste not collected",
    "trash not collected",
    "कचरा",
    "कूड़ा",
    "చెత్త",
  ],
};

const categoryIssueTerms: Record<CivicCategory, string[]> = {
  roads: [
    "pothole",
    "potholes",
    "guntalu",
    "gaddalu",
    "road damaged",
    "damaged road",
    "broken road",
    "road is broken",
    "road needs repair",
    "no road",
    "road not there",
    "road needed",
    "road is missing",
    "road missing",
    "గుంత",
    "గుంతలు",
    "రోడ్డు పాడైంది",
    "రోడ్డు దెబ్బతింది",
    "రోడ్డు లేదు",
    "రోడ్డు వేయాలి",
    "రహదారి పాడైంది",
    "गड्ढा",
    "गड्ढे",
    "सड़क टूटी",
    "टूटी सड़क",
    "सड़क खराब",
    "सड़क नहीं",
    "gaddha",
    "sadak kharab",
    "sadak nahi",
  ],
  drainage: [
    "blocked drain",
    "drain is blocked",
    "drain overflow",
    "sewage overflow",
    "drain is clogged",
    "नाली जाम",
    "नाली बंद",
    "नाली भर गई",
    "सीवर जाम",
    "కాలువ పొంగి",
    "డ్రైనేజీ బ్లాక్",
    "మురుగు పొంగి",
    "naali jam",
    "nala block",
  ],
  drinking_water: [
    "no drinking water",
    "no water",
    "water not coming",
    "water supply stopped",
    "dirty water",
    "water is dirty",
    "contaminated water",
    "पानी नहीं",
    "पानी नहीं आ रहा",
    "नल में पानी नहीं",
    "पेयजल नहीं",
    "నీళ్లు రావడం లేదు",
    "నీరు రావడం లేదు",
    "నీటి సరఫరా లేదు",
    "తాగునీరు లేదు",
    "నీరు కలుషితం",
    "pani nahi aa raha",
    "paani nahi aa raha",
    "water raavatledu",
    "water nahi aa raha",
    "water not available",
    "pani not coming",
    "paani not coming",
    "water రావడం లేదు",
    "నీళ్లు రావడం లేదు",
  ],
  streetlights: [
    "street light not working",
    "streetlights not working",
    "no street light",
    "street light is off",
    "not lit",
    "street lamp is broken",
    "स्ट्रीट लाइट नहीं",
    "लाइट नहीं जल",
    "बत्ती नहीं जल",
    "రోడ్డు లైట్లు వెలగడం లేదు",
    "వీధి దీపాలు వెలగడం లేదు",
    "వీధి లైట్లు పనిచేయడం లేదు",
    "deepam velagatledu",
    "street light dark",
    "street lights dark",
  ],
  public_facilities: [
    "public toilet unusable",
    "school roof leaking",
    "school building damaged",
    "community hall damaged",
    "सार्वजनिक शौचालय खराब",
    "विद्यालय की छत टूट",
    "పాఠశాల పైకప్పు కారుతోంది",
    "పాఠశాల భవనం పాడైంది",
    "no public toilet",
    "toilet missing",
    "school has no toilet",
  ],
  other: [
    "garbage not collected",
    "waste not collected",
    "trash not collected",
    "trash is not collected",
    "transformer not working",
    "power pole damaged",
    "irrigation canal blocked",
    "कचरा नहीं उठाया",
    "कचरा नहीं उठता",
    "ट्रांसफॉर्मर खराब",
    "सिंचाई नहर बंद",
    "చెత్త సేకరించడం లేదు",
    "చెత్త తీయడం లేదు",
    "ట్రాన్స్‌ఫార్మర్ పనిచేయడం లేదు",
    "కాలువ మూసుకుపోయింది",
  ],
};

const generalIssueTerms = [
  "broken",
  "damaged",
  "damage",
  "not working",
  "does not work",
  "doesn't work",
  "not functioning",
  "stopped working",
  "blocked",
  "clogged",
  "overflow",
  "overflowing",
  "leaking",
  "leak",
  "needs repair",
  "need repair",
  "repair",
  "please fix",
  "fix it",
  "no supply",
  "dirty",
  "contaminated",
  "low pressure",
  "not available",
  "unusable",
  "unsafe",
  "not started",
  "not yet started",
  "yet to start",
  "not begun",
  "not been sanctioned",
  "not sanctioned",
  "awaiting sanction",
  "pending sanction",
  "dark",
  "darkness",
  "missing",
  "not present",
  "no toilet",
  "no facility",
  "bad smell",
  "foul smell",
  "stench",
  "garbage not collected",
  "waste not collected",
  "is not collected",
  "not cleaned",
  "निर्माण",
  "मरम्मत",
  "खराब",
  "टूटा",
  "टूटी",
  "बंद",
  "जाम",
  "लीक",
  "रिसाव",
  "ओवरफ्लो",
  "पानी नहीं आ रहा",
  "काम नहीं कर",
  "ठीक करें",
  "गंदा",
  "दूषित",
  "दुर्गंध",
  "गायब",
  "उपलब्ध नहीं",
  "కారుతోంది",
  "పాడైంది",
  "దెబ్బతింది",
  "మరమ్మతు",
  "సరిచేయండి",
  "పనిచేయడం లేదు",
  "పనిచేయటం లేదు",
  "రావడం లేదు",
  "పొంగి",
  "మూసుకుపోయింది",
  "మురికి",
  "కలుషితం",
  "సరఫరా లేదు",
  "దుర్వాసన",
  "కనిపించడం లేదు",
  "kharab",
  "toot gaya",
  "marammat",
  "repair karo",
  "nahi aa raha",
  "kaam nahi kar raha",
];

const medicalRequestTerms = [
  "fever",
  "i am sick",
  "i am ill",
  "medical problem",
  "medical advice",
  "medical help",
  "medical assistance",
  "need medicine",
  "need a doctor",
  "need medical care",
  "need treatment",
  "doctor appointment",
  "medical treatment",
  "my health problem",
  "headache",
  "toothache",
  "stomach ache",
  "sore throat",
  "my back hurts",
  "ज्वर",
  "बुखार",
  "बीमार",
  "दवाई",
  "दवा",
  "डॉक्टर",
  "इलाज",
  "मेरी तबीयत",
  "सिरदर्द",
  "दांत दर्द",
  "पेट दर्द",
  "मुझे दवा चाहिए",
  "मुझे डॉक्टर चाहिए",
  "నాకు జ్వరం",
  "జ్వరం",
  "అనారోగ్యం",
  "మందులు",
  "డాక్టర్",
  "వైద్యం",
  "చికిత్స",
  "నా ఆరోగ్యం",
  "తలనొప్పి",
  "పంటి నొప్పి",
  "కడుపు నొప్పి",
  "నాకు మందులు కావాలి",
  "నాకు డాక్టర్ కావాలి",
];

const employmentRequestTerms = [
  "job application",
  "job seeker",
  "looking for work",
  "looking for a job",
  "need a job",
  "want a job",
  "please hire me",
  "job vacancy",
  "employment opportunity",
  "looking for employment",
  "seeking employment",
  "need employment",
  "want employment",
  "seeking a job",
  "find a job",
  "get a job",
  "job opportunities",
  "job please",
  "employment assistance",
  "help finding a job",
  "unemployed",
  "unemployment",
  "vacancy",
  "बेरोजगार",
  "बेरोजगारी",
  "नौकरी",
  "नौकरी चाहिए",
  "मुझे नौकरी",
  "रोजगार चाहिए",
  "काम की तलाश",
  "मुझे काम चाहिए",
  "ఉద్యోగం కావాలి",
  "ఉద్యోగం ఇవ్వండి",
  "ఉద్యోగం",
  "నిరుద్యోగి",
  "నిరుద్యోగం",
  "నాకు ఉద్యోగం",
  "నాకు పని కావాలి",
  "udyogam",
  "udyogam kavali",
  "naukri chahiye",
  "rojgar chahiye",
  "job kavali",
];

const categoryNames: Record<CivicCategory, string[]> = {
  roads: ["roads", "road"],
  drainage: ["drainage", "drainage and sewage", "sewage"],
  drinking_water: ["drinking water", "water"],
  streetlights: ["streetlights", "street lights", "street lighting"],
  public_facilities: ["public facilities", "public facility"],
  other: ["other", "village infrastructure", "public works"],
};

const categories: CivicCategory[] = [
  "roads",
  "drainage",
  "drinking_water",
  "streetlights",
  "public_facilities",
  "other",
];

export function classifyCivicComplaint(
  selectedCategory: string,
  description: string,
): CivicRelevance {
  const normalizedDescription = normalizeText(description);
  if (!normalizedDescription) {
    return "needs_clarification";
  }

  const normalizedCategory = normalizeText(selectedCategory);
  const selectedGroup = categories.find((category) =>
    containsAny(normalizedCategory, categoryNames[category]),
  );
  const descriptionGroups = categories.filter(
    (category) =>
      containsAny(normalizedDescription, assetTerms[category]) ||
      containsAny(normalizedDescription, categoryIssueTerms[category]),
  );
  const hasCivicIssue =
    containsAny(normalizedDescription, generalIssueTerms) ||
    categories.some((category) =>
      containsAny(normalizedDescription, categoryIssueTerms[category]),
    );
  const hasCivicEvidence = descriptionGroups.length > 0;
  const hasClearCivicReport = hasCivicEvidence && hasCivicIssue;

  if (containsAny(normalizedDescription, employmentRequestTerms)) {
    return "unrelated";
  }
  if (
    containsAny(normalizedDescription, medicalRequestTerms) &&
    !hasClearCivicReport
  ) {
    return "unrelated";
  }

  if (
    selectedGroup &&
    selectedGroup !== "other" &&
    descriptionGroups.length > 0 &&
    !descriptionGroups.includes(selectedGroup)
  ) {
    return "needs_clarification";
  }

  if (hasClearCivicReport) {
    return "relevant";
  }

  return "needs_clarification";
}

function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function containsAny(normalizedText: string, terms: string[]): boolean {
  const paddedText = ` ${normalizedText} `;
  return terms.some((term) => {
    const normalizedTerm = normalizeText(term);
    return normalizedTerm.length > 0 && paddedText.includes(` ${normalizedTerm} `);
  });
}
