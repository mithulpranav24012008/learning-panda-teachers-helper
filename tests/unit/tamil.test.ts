import { describe, expect, it } from "vitest";
import { detectLanguage } from "@/agent/understand";
import { language2 } from "@/agent/router";
import { editionFor, outputLanguageLine, tamilShare, uiFor } from "@/lib/lang";
import { HomeworkRequestBody, QueryRequest } from "@/lib/api/schemas";
import { TeacherProfile } from "@/lib/profile-schema";

describe("Tamil", () => {
  it("detects a question typed in Tamil", () => {
    expect(tamilShare("ஓம் விதியை விளக்குக")).toBeGreaterThan(0.9);
    expect(detectLanguage("ஓம் விதியை விளக்குக")).toBe("ta");
    expect(language2("ta")).toBe("ta");
    expect(detectLanguage("Explain Ohm's law")).toBe("en");
  });

  it("reads the English edition and keeps an English interface", () => {
    expect(editionFor("ta")).toBe("en");
    expect(editionFor("hi")).toBe("hi");
    expect(uiFor("ta")).toBe("en");
    expect(outputLanguageLine("ta")).toMatch(/Tamil/);
  });

  it("accepts Tamil in requests and the profile", () => {
    expect(QueryRequest.safeParse({ query: "Explain Ohm's law", language: "ta" }).success).toBe(true);
    expect(HomeworkRequestBody.safeParse({ chapters: ["jesc1:11"], questions: 5, easy: 2, challenging: 1, language: "ta" }).success).toBe(true);
    expect(TeacherProfile.safeParse({ classes: [10], subjects: ["10:Science"], language: "ta" }).success).toBe(true);
    expect(QueryRequest.safeParse({ query: "x y", language: "fr" }).success).toBe(false);
  });
});
