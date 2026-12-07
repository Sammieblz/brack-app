import { expect, it } from "vitest";
import { buildSearchQuery, cleanExtractedText } from "./ocrHelpers";
it.each([
  "百年孤独",
  "Gabriel García Márquez",
  "श्रीमद्भगवद्गीता",
  "L’Art de lire",
  "A–Z Reading",
])("preserves meaningful Unicode names: %s", (value) => {
  expect(cleanExtractedText(value)).toBe(value);
  expect(buildSearchQuery({ title: value, confidence: 0, rawText: "" })).toBe(
    value
  );
});
it("retains the existing OCR punctuation and whitespace cleanup", () => {
  expect(
    buildSearchQuery({
      title: "  A: reading   book! ",
      author: "Ursula K. Le Guin",
      confidence: 50,
      rawText: "",
    })
  ).toBe("A reading book Ursula K Le Guin");
});
