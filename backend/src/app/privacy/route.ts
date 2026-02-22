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
  const privacyEmail = escapeHtml(context.privacyEmail);
  const companyAddress = context.companyAddress ? escapeHtml(context.companyAddress) : "Not provided";
  const publicBase = escapeHtml(context.publicWebBaseUrl);

  const html = renderPublicHtmlPage({
    title: "Privacy Policy | ARTE",
    description: "ARTE Privacy Policy",
    body: `<main>
      <article>
        <h1>Privacy Policy</h1>
        <p class="muted">Last updated: ${escapeHtml(context.lastUpdated)}</p>

        <div class="top-links" aria-label="Policy Links">
          <a href="/terms">Terms of Service</a>
          <a href="/account-delete">Account Deletion</a>
        </div>

        <h2>1. Who We Are</h2>
        <p>${companyName} operates the ARTE digital magazine service.</p>
        <p><strong>Legal entity:</strong> ${companyName}</p>
        <p><strong>Address:</strong> ${companyAddress}</p>

        <h2>2. Data We Collect</h2>
        <ul>
          <li>Account data: email, user ID, account status.</li>
          <li>Session/auth data: session metadata needed to keep users signed in securely.</li>
          <li>Subscription/entitlement data: active status, expiry, product metadata.</li>
          <li>Library data: bookmarks and reading progress.</li>
          <li>Operational data: request IDs, webhook processing metadata, rate-limit counters, audit records.</li>
          <li>Support data: messages submitted for customer support or deletion requests.</li>
        </ul>

        <h2>3. Why We Process Data</h2>
        <ul>
          <li>Authentication and account security.</li>
          <li>Subscription verification and premium access control.</li>
          <li>Content delivery and personalization (for example, continue reading).</li>
          <li>Fraud prevention, abuse prevention, and system operations.</li>
          <li>Legal obligations and customer support handling.</li>
        </ul>

        <h2>4. Third-Party Processors</h2>
        <ul>
          <li>RevenueCat (subscription events and entitlement reconciliation).</li>
          <li>Email provider (magic link and deletion confirmation delivery).</li>
          <li>Cloud storage/CDN providers (uploaded media storage and delivery).</li>
          <li>Error monitoring/observability providers (service reliability).</li>
          <li>Platform providers (Apple App Store / Google Play billing infrastructure).</li>
        </ul>

        <h2>5. Data Retention</h2>
        <p>Retention depends on data category and legal/operational requirements. Core policies are documented in backend runbooks.</p>
        <ul>
          <li>User library data (bookmarks/reading progress): deleted when account deletion is executed.</li>
          <li>Session tokens: revoked on logout and removed through lifecycle cleanup.</li>
          <li>Operational logs/audit/webhook records: retained for limited windows (for example, 30–90 days) based on configured cleanup policy.</li>
          <li>Backups may retain deleted data for a limited rotation period.</li>
        </ul>

        <h2>6. Your Rights</h2>
        <ul>
          <li>Request access/correction/deletion of your personal data.</li>
          <li>Request processing restrictions where applicable.</li>
          <li>Contact us for privacy questions or complaints.</li>
        </ul>

        <div class="card">
          <p><strong>Privacy contact:</strong> <a href="mailto:${privacyEmail}">${privacyEmail}</a></p>
          <p><strong>Support:</strong> <a href="mailto:${supportEmail}">${supportEmail}</a></p>
        </div>

        <h2>7. Account Deletion</h2>
        <p>You can start account deletion from:</p>
        <ul>
          <li>In-app path: Settings → Account → Delete Account.</li>
          <li>Web path: <a href="/account-delete">/account-delete</a>.</li>
        </ul>

        <h2>8. Public Policy URLs</h2>
        <ul>
          <li>Privacy Policy: ${publicBase}/privacy</li>
          <li>Terms of Service: ${publicBase}/terms</li>
          <li>Account Deletion: ${publicBase}/account-delete</li>
        </ul>
      </article>
    </main>`,
  });

  return htmlResponse(html);
};
