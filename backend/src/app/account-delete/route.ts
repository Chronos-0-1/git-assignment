import {
  escapeHtml,
  htmlResponse,
  renderPublicHtmlPage,
  resolvePublicPageContext,
} from "@/lib/public-pages";

export const runtime = "nodejs";

export const GET = async () => {
  const context = resolvePublicPageContext();
  const supportEmail = escapeHtml(context.supportEmail);

  const html = renderPublicHtmlPage({
    title: "Account Deletion Request | ARTE",
    description: "Submit an account deletion request for ARTE",
    body: `<main>
      <article>
        <h1>Account Deletion Request</h1>
        <p class="muted">Last updated: ${escapeHtml(context.lastUpdated)}</p>

        <div class="top-links" aria-label="Policy Links">
          <a href="/privacy">Privacy Policy</a>
          <a href="/terms">Terms of Service</a>
        </div>

        <p>
          Use this form to request account deletion for ARTE.
          For security and account-ownership confirmation, we may send a confirmation email before deletion is executed.
        </p>

        <form id="account-delete-form" novalidate>
          <label for="email"><strong>Email</strong></label>
          <input id="email" name="email" type="email" autocomplete="email" required maxlength="320" placeholder="you@example.com" />

          <label for="reason" style="display:block;margin-top:12px;"><strong>Reason (optional)</strong></label>
          <textarea id="reason" name="reason" rows="4" maxlength="1000" placeholder="Optional context"></textarea>

          <button id="submit-button" type="submit" aria-label="Submit account deletion request" style="margin-top:12px;">Submit deletion request</button>
          <p id="status" class="status" role="status" aria-live="polite"></p>
        </form>

        <h2>What happens next</h2>
        <ul>
          <li>Your request is accepted without exposing whether an account exists for that email.</li>
          <li>If applicable, a confirmation step is sent to your email address.</li>
          <li>After confirmation, account deletion is processed according to our retention policy.</li>
        </ul>

        <h2>Need help?</h2>
        <p>Contact support: <a href="mailto:${supportEmail}">${supportEmail}</a></p>

        <p class="muted">Certain records may be retained for legal, security, billing, or backup obligations.</p>
      </article>
    </main>

    <script>
      (() => {
        const form = document.getElementById("account-delete-form");
        const emailInput = document.getElementById("email");
        const reasonInput = document.getElementById("reason");
        const submitButton = document.getElementById("submit-button");
        const status = document.getElementById("status");

        if (!(form instanceof HTMLFormElement)) return;

        const showMessage = (message, kind) => {
          if (!status) return;
          status.textContent = message;
          status.className = "status " + kind;
        };

        form.addEventListener("submit", async (event) => {
          event.preventDefault();

          const email = typeof emailInput?.value === "string" ? emailInput.value.trim() : "";
          const reason = typeof reasonInput?.value === "string" ? reasonInput.value.trim() : "";

          if (!email) {
            showMessage("Please enter your email address.", "warn");
            return;
          }

          submitButton.disabled = true;
          showMessage("Submitting request...", "");

          const payload = {
            email,
            reason: reason || undefined,
            via: "WEB",
          };

          try {
            await fetch("/api/public/account-deletion-request", {
              method: "POST",
              headers: {
                "content-type": "application/json",
              },
              body: JSON.stringify(payload),
            });
          } catch (_) {
            // Intentionally ignored to keep invariant user-facing response.
          }

          showMessage(
            "If the email is eligible, the deletion request flow has been accepted. Please check your inbox for next steps.",
            "ok",
          );
          submitButton.disabled = false;
        });
      })();
    </script>`,
  });

  return htmlResponse(html);
};
