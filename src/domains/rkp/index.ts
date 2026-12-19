import { parseRkpFile } from "./parser";
import { VALDY_DEFAULT_RKP_CONTENT, VALDY_DEFAULT_RKP_FILENAME } from "./data/valdy-default";
import type { ParsedRkpProfile } from "./types";

let cachedDefaultProfile: ParsedRkpProfile | null = null;

export function getDefaultValdyProfile(): ParsedRkpProfile {
  if (!cachedDefaultProfile) {
    cachedDefaultProfile = parseRkpFile(
      VALDY_DEFAULT_RKP_CONTENT,
      VALDY_DEFAULT_RKP_FILENAME
    );
  }
  return cachedDefaultProfile;
}

export * from "./types";
export * from "./key-normalizer";
export * from "./parser";
export * from "./diff";
export * from "./free-keys";
export * from "./related-keys";
export * from "./compatibility";
