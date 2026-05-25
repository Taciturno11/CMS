import type { OtpPurpose } from "./auth.types";

function resolvePurposeLabel(purpose: OtpPurpose) {
  return purpose === "ENABLE_2FA" ? "activar la verificacion en dos pasos" : "iniciar sesion";
}

export function buildOtpEmailContent({
  code,
  expiresInMinutes,
  purpose,
}: {
  code: string;
  expiresInMinutes: number;
  purpose: OtpPurpose;
}) {
  const purposeLabel = resolvePurposeLabel(purpose);
  const subject = "Codigo de verificacion - Unitek Signage";
  const text = [
    "Hola,",
    "",
    `Tu codigo de verificacion para ${purposeLabel} es: ${code}`,
    `Este codigo vence en ${expiresInMinutes} minutos.`,
    "",
    "No compartas este codigo con nadie.",
    "Si no solicitaste esta accion, puedes ignorar este correo.",
  ].join("\n");
  const html = `
    <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6;">
      <p>Hola,</p>
      <p>Tu codigo de verificacion para <strong>${purposeLabel}</strong> es:</p>
      <p style="font-size: 28px; font-weight: 700; letter-spacing: 6px; margin: 16px 0;">${code}</p>
      <p>Este codigo vence en <strong>${expiresInMinutes} minutos</strong>.</p>
      <p><strong>No compartas este codigo con nadie.</strong></p>
      <p>Si no solicitaste esta accion, puedes ignorar este correo.</p>
    </div>
  `;

  return { subject, text, html };
}
