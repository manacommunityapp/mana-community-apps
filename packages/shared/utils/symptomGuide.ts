export interface SymptomGuidance {
  kind: "emergency" | "crisis" | "doctor" | "unknown";
  /** Which kind of doctor to look for, as written in the doctor search. */
  specialty: string;
  text: string;
}

const CRISIS = /suicid|kill (myself|me)|end (my|it all)|want to die|self.?harm|hurt(ing)? myself/;
const EMERGENCY = new RegExp([
  "chest (pain|pressure|tight)", "pain in (my |the )?chest", "heart attack", "breathless", "short(ness)? of breath",
  "(can'?t|cannot|can not|unable to|hard to|difficult\\w* (in |to )?|trouble) ?breath", "chok(e|ing)", "unconscious", "not waking", "faint", "passed out", "collaps",
  "stroke", "slurred", "face (is )?droop", "(arm|side|leg).{0,20}(weak|numb)", "seizure", "\\bfits\\b", "convuls",
  "(heavy|severe|lot of|too much) bleed", "bleeding (a lot|heavily|badly)", "(vomit|cough|throw)\\w*( up)? blood", "poison", "overdos", "snake ?bite", "swallowed",
  "(face|tongue|throat|lips?).{0,15}swell", "swollen (face|tongue|throat|lips?)", "severe (allerg|burn|abdominal|stomach|head)", "stiff neck", "accident", "electric shock",
  "pregnan.*bleed", "bleed.*pregnan",
].join("|"));

const DOCTORS: [RegExp, string][] = [
  [/tooth|teeth|\bgums?\b|dental/, "Dentist"],
  [/skin|rash|itch|acne|pimple|hair ?(fall|loss)/, "Dermatology"],
  [/knee|joint|back ?(pain|ache)|shoulder|\bbones?\b|sprain|neck pain/, "Orthopedics"],
  [/stomach|acidity|vomit|loose motion|diarrh|constipat|indigestion/, "Gastroenterology"],
  [/period|pregnan|menstr|menopause/, "Gynecology"],
  [/\b(baby|infant|toddler|my (child|kid|son|daughter))\b/, "Pediatrics"],
  [/anxi|depress|stress|panic|can'?t sleep|insomnia|\bsad\b/, "Psychiatry"],
  [/cough|cold|fever|throat|flu\b|body ?ache|tired|weak/, "General Medicine"],
];

/**
 * Matches words to a kind of doctor. It does not work out what is wrong, so it never names an illness,
 * and it says so when it has not understood.
 */
export function symptomGuidance(input: string): SymptomGuidance {
  const said = input.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  if (CRISIS.test(said)) {
    return { kind: "crisis", specialty: "Psychiatry", text: "Please talk to someone now. If you are in danger, call 112." };
  }
  if (EMERGENCY.test(said)) {
    return { kind: "emergency", specialty: "", text: "This could be an emergency. Call 108 for an ambulance now. Do not wait for an appointment and do not drive yourself." };
  }
  const match = DOCTORS.find(([words]) => words.test(said));
  if (match) {
    return { kind: "doctor", specialty: match[1], text: "Based on the words you used, this is the kind of doctor to look for. Only a doctor can tell you what is wrong." };
  }
  return { kind: "unknown", specialty: "General Medicine", text: "We did not recognise these words, so we can't suggest a specialist. A general doctor is a good place to start." };
}
