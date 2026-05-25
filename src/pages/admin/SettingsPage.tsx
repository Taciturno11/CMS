import TwoFactorSettingsPanel from "../../components/settings/TwoFactorSettingsPanel";
import type { AuthSessionUser } from "../../hooks/useAuthSession";

type SettingsPageProps = {
  user: AuthSessionUser;
  onRequestEnable: () => Promise<{ challengeId: string; expiresInSeconds: number; resendAvailableInSeconds: number }>;
  onConfirmEnable: (challengeId: string, code: string) => Promise<unknown>;
  onDisable: (password: string) => Promise<unknown>;
};

export default function SettingsPage(props: SettingsPageProps) {
  return <TwoFactorSettingsPanel {...props} />;
}
