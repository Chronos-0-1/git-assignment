import { Resend } from "resend";
import { renderAccountDeletionConfirmEmail } from "@/lib/email/templates/accountDeletionConfirm";
import { renderMagicLinkEmail } from "@/lib/email/templates/magicLink";

interface SendMagicLinkEmailInput {
  toEmail: string;
  magicLinkUrl: string;
  ttlMinutes: number;
}

interface SendDeletionConfirmEmailInput {
  toEmail: string;
  confirmUrl: string;
  ttlMinutes: number;
}

interface SendEmailResult {
  sent: boolean;
  reason?: "missing_config" | "provider_error";
}

function readResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.EMAIL_FROM?.trim() ?? "";
  if (!apiKey || !from) {
    return null;
  }
  return { apiKey, from };
}

export async function sendMagicLinkEmail({
  toEmail,
  magicLinkUrl,
  ttlMinutes,
}: SendMagicLinkEmailInput): Promise<SendEmailResult> {
  const config = readResendConfig();
  if (!config) {
    return { sent: false, reason: "missing_config" };
  }

  const { subject, html, text } = renderMagicLinkEmail({
    magicLinkUrl,
    ttlMinutes,
  });

  try {
    const resend = new Resend(config.apiKey);
    await resend.emails.send({
      from: config.from,
      to: [toEmail],
      subject,
      html,
      text,
    });
    return { sent: true };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}

export async function sendDeletionConfirmEmail({
  toEmail,
  confirmUrl,
  ttlMinutes,
}: SendDeletionConfirmEmailInput): Promise<SendEmailResult> {
  const config = readResendConfig();
  if (!config) {
    return { sent: false, reason: "missing_config" };
  }

  const { subject, html, text } = renderAccountDeletionConfirmEmail({
    confirmUrl,
    ttlMinutes,
  });

  try {
    const resend = new Resend(config.apiKey);
    await resend.emails.send({
      from: config.from,
      to: [toEmail],
      subject,
      html,
      text,
    });
    return { sent: true };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}
