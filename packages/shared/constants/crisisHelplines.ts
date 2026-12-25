/**
 * Crisis lines, checked on 24 December 2026.
 * Tele-MANAS: Ministry of Health. AASRA: the number on its own site, aasra.info.
 * iCall: the line its own site, icallhelpline.org, shows as working.
 */
export const CRISIS_HELPLINES = [
  { name: "Tele-MANAS (Government of India)", number: "14416", hours: "Free, day and night" },
  { name: "AASRA", number: "022-27546669", hours: "Day and night" },
  { name: "iCall (TISS)", number: "022-25521111", hours: "Monday to Saturday, 8 am to 9 pm" },
] as const;
