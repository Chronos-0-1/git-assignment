interface EmailVerificationTemplateInput {
  verifyUrl: string;
  ttlMinutes: number;
}

export function renderEmailVerificationEmail({
  verifyUrl,
  ttlMinutes,
}: EmailVerificationTemplateInput) {
  const subject = "ARTE 이메일 인증";
  const intro = "아래 버튼을 눌러 이메일 인증을 완료해 주세요.";
  const expiry = `${ttlMinutes}분 후 만료됩니다.`;

  const text = [
    intro,
    "",
    verifyUrl,
    "",
    expiry,
    "",
    "요청하지 않았다면 이 메일을 무시하세요.",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #111111;">
      <h2 style="margin: 0 0 16px 0;">ARTE 이메일 인증</h2>
      <p style="margin: 0 0 16px 0;">${intro}</p>
      <p style="margin: 0 0 20px 0;">
        <a href="${verifyUrl}" style="display: inline-block; padding: 10px 16px; background: #111111; color: #ffffff; text-decoration: none; border-radius: 6px;">
          이메일 인증하기
        </a>
      </p>
      <p style="margin: 0 0 8px 0;">버튼이 동작하지 않으면 아래 링크를 브라우저에 붙여 넣어 주세요.</p>
      <p style="margin: 0 0 16px 0; word-break: break-all;"><a href="${verifyUrl}">${verifyUrl}</a></p>
      <p style="margin: 0 0 16px 0; color: #666666;">${expiry}</p>
      <p style="margin: 0; color: #666666;">요청하지 않았다면 이 메일을 무시하세요.</p>
    </div>
  `.trim();

  return { subject, text, html };
}
