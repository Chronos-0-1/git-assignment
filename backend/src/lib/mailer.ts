import nodemailer from "nodemailer";

interface SendMailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

interface MailerConfig {
  smtpUrl: string;
  from: string;
}

export interface SendMailResult {
  sent: boolean;
  reason?: "disabled" | "missing_config" | "provider_error";
}

let transporterCache: ReturnType<typeof nodemailer.createTransport> | null = null;
let transporterCacheKey = "";

function readMailerConfig(): MailerConfig | null {
  const mailEnabled = process.env.MAIL_ENABLED?.trim();
  if (mailEnabled !== "1") {
    return null;
  }

  const smtpUrl = process.env.SMTP_URL?.trim() ?? "";
  const from = process.env.MAIL_FROM?.trim() ?? process.env.EMAIL_FROM?.trim() ?? "";

  if (!smtpUrl || !from) {
    return null;
  }

  return {
    smtpUrl,
    from,
  };
}

function getTransporter(smtpUrl: string) {
  if (!transporterCache || transporterCacheKey !== smtpUrl) {
    transporterCache = nodemailer.createTransport(smtpUrl);
    transporterCacheKey = smtpUrl;
  }
  return transporterCache;
}

export function isMailerEnabled() {
  return process.env.MAIL_ENABLED?.trim() === "1";
}

export async function sendMail(input: SendMailInput): Promise<SendMailResult> {
  if (!isMailerEnabled()) {
    return { sent: false, reason: "disabled" };
  }

  const config = readMailerConfig();
  if (!config) {
    return { sent: false, reason: "missing_config" };
  }

  try {
    const transporter = getTransporter(config.smtpUrl);
    await transporter.sendMail({
      from: config.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { sent: true };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}
