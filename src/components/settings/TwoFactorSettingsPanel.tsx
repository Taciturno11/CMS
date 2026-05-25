import { FormEvent, useMemo, useState } from "react";
import Card from "../ui/Card";
import type { AuthSessionUser } from "../../hooks/useAuthSession";

type TwoFactorSettingsPanelProps = {
  user: AuthSessionUser;
  onRequestEnable: () => Promise<{ challengeId: string; expiresInSeconds: number; resendAvailableInSeconds: number }>;
  onConfirmEnable: (challengeId: string, code: string) => Promise<unknown>;
  onDisable: (password: string) => Promise<unknown>;
};

export default function TwoFactorSettingsPanel({
  user,
  onRequestEnable,
  onConfirmEnable,
  onDisable,
}: TwoFactorSettingsPanelProps) {
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const statusLabel = useMemo(() => {
    return user.twoFactorEnabled ? "Activa por correo" : "Desactivada";
  }, [user.twoFactorEnabled]);

  async function handleRequestEnable() {
    setFeedback(null);
    setIsSubmitting(true);

    try {
      const response = await onRequestEnable();
      setChallengeId(response.challengeId);
      setFeedback({
        tone: "success",
        message: "Enviamos un codigo de verificacion a tu correo para activar 2FA.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "No se pudo enviar el codigo.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmEnable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challengeId || !code.trim()) {
      setFeedback({ tone: "error", message: "Ingresa el codigo enviado por correo." });
      return;
    }

    setFeedback(null);
    setIsSubmitting(true);

    try {
      await onConfirmEnable(challengeId, code.trim());
      setChallengeId(null);
      setCode("");
      setFeedback({
        tone: "success",
        message: "La verificacion en dos pasos quedo activada.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "No se pudo activar 2FA.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDisable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim()) {
      setFeedback({ tone: "error", message: "Ingresa tu contrasena actual." });
      return;
    }

    setFeedback(null);
    setIsSubmitting(true);

    try {
      await onDisable(password);
      setPassword("");
      setFeedback({
        tone: "success",
        message: "La verificacion en dos pasos fue desactivada.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "No se pudo desactivar 2FA.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto grid w-full max-w-4xl gap-5">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Seguridad</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Verificacion en dos pasos</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Protege tu cuenta con un codigo OTP enviado al correo {user.email}. El token JWT se entrega solo despues de verificar ese codigo.
            </p>
          </div>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] ${user.twoFactorEnabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
            {statusLabel}
          </span>
        </div>

        {feedback ? (
          <div className={`mt-5 rounded-lg border px-4 py-3 text-sm font-medium ${feedback.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
            {feedback.message}
          </div>
        ) : null}

        {!user.twoFactorEnabled ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-base font-semibold text-slate-950">Activar 2FA por correo</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Primero enviaremos un codigo a tu correo. Solo despues de confirmarlo quedara activa la verificacion en dos pasos para futuros inicios de sesion.
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
                onClick={handleRequestEnable}
              >
                {isSubmitting ? "Enviando..." : "Enviar codigo de activacion"}
              </button>
            </div>

            <form className="rounded-lg border border-slate-200 bg-white p-4" onSubmit={handleConfirmEnable}>
              <h3 className="text-base font-semibold text-slate-950">Confirmar activacion</h3>
              <label className="mt-4 grid gap-2">
                <span className="text-sm font-medium text-slate-700">Codigo OTP</span>
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="123456"
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm tracking-[0.28em] text-slate-900 outline-none focus:border-blue-400"
                />
              </label>
              <button
                type="submit"
                disabled={isSubmitting || !challengeId}
                className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Confirmar y activar
              </button>
            </form>
          </div>
        ) : (
          <form className="mt-6 max-w-xl rounded-lg border border-slate-200 bg-white p-4" onSubmit={handleDisable}>
            <h3 className="text-base font-semibold text-slate-950">Desactivar 2FA</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Para desactivar la verificacion en dos pasos debes confirmar tu contrasena actual.
            </p>
            <label className="mt-4 grid gap-2">
              <span className="text-sm font-medium text-slate-700">Contrasena actual</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-400"
              />
            </label>
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-4 rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Desactivar 2FA
            </button>
          </form>
        )}
      </Card>
    </section>
  );
}
