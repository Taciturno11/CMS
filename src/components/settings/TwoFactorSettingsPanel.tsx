import { FormEvent, useEffect, useMemo, useState } from "react";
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
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const normalizedCode = code.replace(/\D/g, "").slice(0, 6);

  const statusLabel = useMemo(() => {
    return user.twoFactorEnabled ? "2FA activado" : "2FA desactivado";
  }, [user.twoFactorEnabled]);

  function friendlyError(errorValue: unknown, fallbackMessage: string) {
    const rawMessage = errorValue instanceof Error ? errorValue.message : "";
    const message = rawMessage.toLowerCase();

    if (message.includes("credenciales") || message.includes("password") || message.includes("contrasena")) {
      return "La contrasena ingresada no es correcta.";
    }

    if (message.includes("codigo") || message.includes("otp") || message.includes("verificacion")) {
      return "Codigo incorrecto o vencido. Revisa tu correo e intenta nuevamente.";
    }

    if (message.includes("failed to fetch") || message.includes("network")) {
      return "No pudimos conectar con el servidor. Intenta nuevamente.";
    }

    return fallbackMessage;
  }

  async function handleRequestEnable() {
    setFeedback(null);
    setIsSubmitting(true);

    try {
      const response = await onRequestEnable();
      setChallengeId(response.challengeId);
      setOtpExpiresIn(response.expiresInSeconds);
      setResendCountdown(response.resendAvailableInSeconds);
      setFeedback({
        tone: "success",
        message: "Enviamos un codigo de verificacion a tu correo para activar 2FA.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: friendlyError(error, "No se pudo enviar el codigo."),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmEnable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challengeId || normalizedCode.length !== 6) {
      setFeedback({ tone: "error", message: "Ingresa el codigo de 6 digitos enviado por correo." });
      return;
    }

    setFeedback(null);
    setIsSubmitting(true);

    try {
      await onConfirmEnable(challengeId, normalizedCode);
      setChallengeId(null);
      setCode("");
      setOtpExpiresIn(0);
      setResendCountdown(0);
      setFeedback({
        tone: "success",
        message: "La verificacion en dos pasos quedo activada.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: friendlyError(error, "No se pudo activar 2FA."),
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
      setShowDisableForm(false);
      setFeedback({
        tone: "success",
        message: "La verificacion en dos pasos fue desactivada.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: friendlyError(error, "No se pudo desactivar 2FA."),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function cancelActivation() {
    setChallengeId(null);
    setCode("");
    setOtpExpiresIn(0);
    setResendCountdown(0);
    setFeedback(null);
  }

  function cancelDisable() {
    setShowDisableForm(false);
    setPassword("");
    setFeedback(null);
  }

  useEffect(() => {
    if (!otpExpiresIn) {
      return undefined;
    }

    const timeout = window.setTimeout(() => {
      setOtpExpiresIn((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [otpExpiresIn]);

  useEffect(() => {
    if (!resendCountdown) {
      return undefined;
    }

    const timeout = window.setTimeout(() => {
      setResendCountdown((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [resendCountdown]);

  return (
    <section className="grid w-full max-w-5xl gap-5">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Seguridad</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Verificacion en dos pasos</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Agrega una capa extra de seguridad. Te enviaremos un codigo a tu correo al iniciar sesion.
            </p>
            <dl className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-slate-800">Correo</dt>
                <dd className="break-all">{user.email}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-800">Metodo</dt>
                <dd>Correo electronico</dd>
              </div>
            </dl>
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
              <h3 className="text-base font-semibold text-slate-950">Activar verificacion en dos pasos</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Primero enviaremos un codigo a tu correo. Solo despues de confirmarlo quedara activa la verificacion en dos pasos para futuros inicios de sesion.
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
                onClick={handleRequestEnable}
              >
                {isSubmitting ? "Enviando..." : challengeId ? "Enviar nuevo codigo" : "Activar verificacion en dos pasos"}
              </button>
            </div>

            <form className="rounded-lg border border-slate-200 bg-white p-4" onSubmit={handleConfirmEnable}>
              <h3 className="text-base font-semibold text-slate-950">Confirmar activacion</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {challengeId
                  ? `Codigo enviado. ${otpExpiresIn > 0 ? `Expira aproximadamente en ${Math.ceil(otpExpiresIn / 60)} min.` : "Si expiro, solicita uno nuevo."}`
                  : "Primero solicita el codigo de activacion."}
              </p>
              <label className="mt-4 grid gap-2">
                <span className="text-sm font-medium text-slate-700">Codigo OTP</span>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={normalizedCode}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm tracking-[0.28em] text-slate-900 outline-none focus:border-blue-400"
                />
              </label>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting || !challengeId || normalizedCode.length !== 6}
                  className="rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "Confirmando..." : "Confirmar activacion"}
                </button>
                {challengeId ? (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={cancelActivation}
                  >
                    Cancelar
                  </button>
                ) : null}
              </div>
              {challengeId && resendCountdown > 0 ? (
                <p className="mt-3 text-xs text-slate-500">Podras solicitar otro codigo en {resendCountdown}s.</p>
              ) : null}
            </form>
          </div>
        ) : showDisableForm ? (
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
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={isSubmitting || !password.trim()}
                className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Desactivando..." : "Confirmar desactivacion"}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={cancelDisable}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 max-w-xl rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <h3 className="text-base font-semibold text-emerald-950">2FA activado</h3>
            <p className="mt-2 text-sm leading-6 text-emerald-800">
              Tu proximo inicio de sesion pedira un codigo enviado a tu correo.
            </p>
            <button
              type="button"
              className="mt-4 rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50"
              onClick={() => setShowDisableForm(true)}
            >
              Desactivar 2FA
            </button>
          </div>
        )}
      </Card>
    </section>
  );
}
