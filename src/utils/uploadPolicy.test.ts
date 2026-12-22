import { describe, expect, it } from "vitest";
import { nextPatientFields } from "./uploadPolicy";

const pretyped = { patientName: "Ada Lovelace", notes: "pretyped note" };

describe("nextPatientFields", () => {
  it("keeps both pretyped fields for the first file", () => {
    expect(nextPatientFields(pretyped, false)).toEqual(pretyped);
    expect(nextPatientFields(pretyped, false, true)).toEqual(pretyped);
    expect(nextPatientFields(pretyped, false, false)).toEqual(pretyped);
  });

  it("clears both fields when a replacement does not say same patient", () => {
    expect(nextPatientFields(pretyped, true)).toEqual({
      patientName: "",
      notes: "",
    });
    expect(nextPatientFields(pretyped, true, false)).toEqual({
      patientName: "",
      notes: "",
    });
  });

  it("keeps the name and clears notes for an explicit same-patient replacement", () => {
    expect(nextPatientFields(pretyped, true, true)).toEqual({
      patientName: "Ada Lovelace",
      notes: "",
    });
  });

  it("does not mutate the input", () => {
    const input = { patientName: "Ada Lovelace", notes: "pretyped note" };

    const first = nextPatientFields(input, false);
    const replaced = nextPatientFields(input, true);
    const samePatient = nextPatientFields(input, true, true);

    expect(input).toEqual(pretyped);
    expect(first).not.toBe(input);
    expect(replaced).not.toBe(input);
    expect(samePatient).not.toBe(input);
  });
});
