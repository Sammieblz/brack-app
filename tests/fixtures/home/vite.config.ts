import path from "node:path";
import base from "../reading-session/vite.config";
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw new Error("Expected fixture aliases");
export default {
  ...base,
  root: __dirname,
  cacheDir: path.resolve(__dirname, "../../../node_modules/.vite/home-renewal"),
  resolve: {
    alias: [
      {
        find: /^@\/services\/api(?:\/.*)?$/,
        replacement: path.join(__dirname, "api.ts"),
      },
      { find: "@/hooks/useAuth", replacement: path.join(__dirname, "auth.ts") },
      {
        find: "@/services/onboarding",
        replacement: path.join(__dirname, "onboarding.ts"),
      },
      ...[
        "hooks/useDashboardHomeData",
        "hooks/useFeatureFlags",
        "hooks/useOnboardingStatus",
        "hooks/useGoals",
      ].map((name) => ({
        find: `@/${name}`,
        replacement: path.join(__dirname, "data.ts"),
      })),
      ...["hooks/useConfirmedRewardFeedback", "hooks/useStreakCelebration"].map(
        (name) => ({
          find: `@/${name}`,
          replacement: path.resolve(
            __dirname,
            "../../../apps/client/src",
            `${name}.ts`
          ),
        })
      ),
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8112 },
};
