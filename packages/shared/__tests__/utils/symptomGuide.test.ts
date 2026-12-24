import { symptomGuidance } from "@/utils/symptomGuide";

describe("symptomGuidance", () => {
  it.each([
    "chest pain since morning", "Pain in my chest", "I can’t breathe", "my father is having difficulty in breathing", "shortness of breath",
    "she fainted", "his face is drooping", "left arm feels weak", "slurred speech", "heavy bleeding", "vomiting blood",
    "my tongue is swelling", "swallowed cleaning liquid", "snake bite", "bleeding and pregnant",
  ])("sends %j to an ambulance, never to a doctor search", (words) => {
    expect(symptomGuidance(words)).toMatchObject({ kind: "emergency", text: expect.stringContaining("108") });
  });

  it("puts an emergency ahead of an everyday symptom in the same sentence", () => {
    expect(symptomGuidance("cough and fever, now breathless").kind).toBe("emergency");
  });

  it("offers a helpline to someone thinking of harming themselves", () => {
    expect(symptomGuidance("I want to kill myself").kind).toBe("crisis");
  });

  it.each([
    ["tooth pain", "Dentist"], ["itchy rash", "Dermatology"], ["knee pain", "Orthopedics"],
    ["my son has a fever", "Pediatrics"], ["dry cough for 3 days", "General Medicine"],
  ])("suggests a kind of doctor for %j", (words, specialty) => {
    expect(symptomGuidance(words)).toMatchObject({ kind: "doctor", specialty });
  });

  it("says so when it does not understand", () => {
    const result = symptomGuidance("something odd");
    expect(result.kind).toBe("unknown");
    expect(result.text).toContain("did not recognise");
  });

  it("never names an illness", () => {
    for (const words of ["dry cough", "itchy rash", "knee pain", "something odd"]) {
      expect(symptomGuidance(words).text).not.toMatch(/bronchitis|viral|allergic|infection|arthritis/i);
    }
  });
});
