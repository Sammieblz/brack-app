// Controlled setup requirement; onboarding persistence belongs to F17.
export * from "../reading-session/api";
export const needsSetupPrompt = () =>
  new URLSearchParams(location.search).has("setup");
