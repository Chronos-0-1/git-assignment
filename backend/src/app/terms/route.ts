import {
  escapeHtml,
  htmlResponse,
  renderPublicHtmlPage,
  resolvePublicPageContext,
} from "@/lib/public-pages";

export const runtime = "nodejs";

export const GET = async () => {
  const context = resolvePublicPageContext();
  const companyName = escapeHtml(context.companyName);
  const supportEmail = escapeHtml(context.supportEmail);
  const companyAddress = context.companyAddress ? escapeHtml(context.companyAddress) : "Not provided";

  const html = renderPublicHtmlPage({
    title: "Terms of Service | ARTE",
    description: "ARTE Terms of Service",
    body: `<main>
      <article>
        <h1>Terms of Service</h1>
        <p class="muted">Last updated: ${escapeHtml(context.lastUpdated)}</p>

        <div class="top-links" aria-label="Policy Links">
          <a href="/privacy">Privacy Policy</a>
          <a href="/account-delete">Account Deletion</a>
        </div>

        <h2>1. Service Scope</h2>
        <p>${companyName} provides a digital magazine service (“ARTE”) accessible via web and mobile applications.</p>

        <h2>2. Account</h2>
        <ul>
          <li>You are responsible for activity performed through your account.</li>
          <li>You must provide accurate account information and keep access credentials secure.</li>
          <li>We may suspend or terminate accounts for abuse, policy violations, or legal obligations.</li>
        </ul>

        <h2>3. Subscription and Billing</h2>
        <ul>
          <li>Some content requires an active subscription entitlement.</li>
          <li>Purchases, renewals, cancellations, and refunds are handled by Apple App Store or Google Play based on your platform.</li>
          <li>Subscription management is available through platform subscription management pages.</li>
        </ul>

        <h2>4. Acceptable Use</h2>
        <ul>
          <li>No unauthorized scraping, bulk extraction, or automated abuse of service endpoints.</li>
          <li>No unlawful copying/distribution of paid or copyrighted content.</li>
          <li>No interference with service integrity, including security bypass attempts.</li>
        </ul>

        <h2>5. Intellectual Property</h2>
        <p>All service content, software, and branding are protected by applicable intellectual property laws unless otherwise stated.</p>

        <h2>6. Service Availability</h2>
        <p>We aim for stable availability, but we do not guarantee uninterrupted operation. Planned maintenance and third-party platform incidents may affect access.</p>

        <h2>7. Limitation of Liability</h2>
        <p>To the maximum extent permitted by law, ${companyName} is not liable for indirect or consequential damages arising from service use.</p>

        <h2>8. Termination and Deletion</h2>
        <ul>
          <li>You may request account deletion in-app or via <a href="/account-delete">/account-delete</a>.</li>
          <li>Some data may remain for legal compliance, fraud prevention, and backup retention windows.</li>
        </ul>

        <h2>9. Governing Terms Updates</h2>
        <p>We may update these terms over time. Material updates are reflected by the “Last updated” date.</p>

        <div class="card">
          <p><strong>Operator:</strong> ${companyName}</p>
          <p><strong>Address:</strong> ${companyAddress}</p>
          <p><strong>Contact:</strong> <a href="mailto:${supportEmail}">${supportEmail}</a></p>
        </div>
      </article>
    </main>`,
  });

  return htmlResponse(html);
};
