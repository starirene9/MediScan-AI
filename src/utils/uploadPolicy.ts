export function nextPatientFields(
  fields: { patientName: string; notes: string },
  replacing: boolean,
  samePatient = false,
) {
  if (!replacing) return { ...fields };
  return { patientName: samePatient ? fields.patientName : "", notes: "" };
}

// Use neutral filenames on the wire. Keep the suffix for server-side format checks.
export function uploadName(file: File) {
  const suffix = file.name.match(/\.[a-z0-9]+$/i)?.[0].toLowerCase();
  return "scan" + (suffix ?? "");
}
