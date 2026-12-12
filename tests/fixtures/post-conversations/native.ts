import { postControls } from "./api";
export const AppLauncher = {
  openUrl: async ({ url }: { url: string }) => {
    await postControls.external("support-open", url);
    return { completed: true };
  },
  canOpenUrl: async () => ({ value: true }),
};
