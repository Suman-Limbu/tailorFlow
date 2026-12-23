import { env } from '../config/env.js';

export interface PasswordResetEmailParams {
  to: string;
  recipientName?: string | null;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface EmailSendResult {
  sent: boolean;
  reason?: 'not_configured' | 'provider_error' | 'invalid_recipient';
  statusCode?: number;
  providerMessageId?: string;
}

type PasswordResetEmailSender = (params: PasswordResetEmailParams) => Promise<EmailSendResult>;

let customSender: PasswordResetEmailSender | null = null;

/**
 * Allows automated tests to intercept outgoing password reset emails in memory
 * without logging raw reset tokens or hitting an external email provider.
 */
export function setEmailSenderForTesting(sender: PasswordResetEmailSender | null): void {
  if (env.NODE_ENV === 'production') {
    throw new Error('Test email sender override cannot be used in production.');
  }
  customSender = sender;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPasswordResetEmailContent(params: PasswordResetEmailParams): {
  subject: string;
  text: string;
  html: string;
} {
  const safeName = params.recipientName?.trim() || 'there';
  const escapedName = escapeHtml(safeName);
  const escapedUrl = escapeHtml(params.resetUrl);
  const minutes = params.expiresInMinutes;

  const subject = 'Reset your TailorFlow password';

  const text = [
    `Hello ${safeName},`,
    '',
    'We received a request to reset your TailorFlow account password.',
    `Use the link below within ${minutes} minutes to set a new password:`,
    '',
    params.resetUrl,
    '',
    'If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.',
    '',
    'For your security, this link can only be used once.',
    '',
    '— TailorFlow',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset your TailorFlow password</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:4px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;background-color:#4f46e5;color:#ffffff;">
              <h1 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.01em;">TailorFlow</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#e0e7ff;">Digital Tailoring Management System</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h2 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">Password Reset Request</h2>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Hello ${escapedName},</p>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
                We received a request to reset the password for your TailorFlow account. Click the button below to choose a new password. This link expires in <strong>${minutes} minutes</strong> and can only be used once.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                <tr>
                  <td style="border-radius:4px;background-color:#4f46e5;">
                    <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:4px;">Reset Password</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#64748b;">
                If the button does not work, copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 24px;font-size:12px;line-height:1.5;word-break:break-all;color:#4f46e5;">
                ${escapedUrl}
              </p>
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                If you did not request a password reset, you can safely ignore this email. Your existing password will remain unchanged.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

function sanitizeProviderResponse(rawBody: string, secretValues: string[]): string {
  let sanitized = rawBody.length > 500 ? `${rawBody.slice(0, 500)}...(truncated)` : rawBody;
  for (const secret of secretValues) {
    if (secret && sanitized.includes(secret)) {
      sanitized = sanitized.replaceAll(secret, '[REDACTED]');
    }
  }
  return sanitized;
}

/**
 * Send a TailorFlow password reset email via the configured email provider.
 * Uses native fetch with Resend HTTPS API (zero extra dependencies).
 * Never logs API keys, raw reset tokens, reset URLs, or passwords.
 */
export async function sendPasswordResetEmail(
  params: PasswordResetEmailParams
): Promise<EmailSendResult> {
  const isDevelopment = env.NODE_ENV === 'development';

  if (!params.to || !params.to.trim()) {
    if (isDevelopment) {
      console.warn('[email] Password reset email skipped: empty recipient address.');
    }
    return { sent: false, reason: 'invalid_recipient' };
  }

  if (customSender) {
    return customSender(params);
  }

  if (!env.hasEmailConfig || env.EMAIL_PROVIDER !== 'resend') {
    console.warn('[email] Password reset email was NOT sent: email delivery is not configured.', {
      EMAIL_PROVIDER: env.EMAIL_PROVIDER,
      hasResendApiKey: env.RESEND_API_KEY.length > 0,
      hasEmailFrom: env.EMAIL_FROM.length > 0,
    });
    return { sent: false, reason: 'not_configured' };
  }

  const content = buildPasswordResetEmailContent(params);
  let rawToken = '';
  try {
    rawToken = new URL(params.resetUrl).searchParams.get('token') || '';
  } catch {
    rawToken = '';
  }
  const redactList = [env.RESEND_API_KEY, rawToken, params.resetUrl];

  if (isDevelopment) {
    console.info('[email] Sending password reset email via Resend...', {
      provider: env.EMAIL_PROVIDER,
      from: env.EMAIL_FROM,
      recipientCount: 1,
    });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [params.to.trim()],
        subject: content.subject,
        text: content.text,
        html: content.html,
      }),
    });

    const rawBody = await response.text();
    const safeBody = sanitizeProviderResponse(rawBody, redactList);
    let parsedSafeBody: { id?: string; name?: string; message?: string; statusCode?: number } | null = null;
    try {
      parsedSafeBody = safeBody
        ? (JSON.parse(safeBody) as { id?: string; name?: string; message?: string; statusCode?: number })
        : null;
    } catch {
      parsedSafeBody = null;
    }

    if (!response.ok) {
      console.error('[email] Resend API rejected password reset email.', {
        status: response.status,
        ...(isDevelopment ? { responseBody: parsedSafeBody ?? safeBody } : {}),
      });
      return {
        sent: false,
        reason: 'provider_error',
        statusCode: response.status,
      };
    }

    const providerMessageId = typeof parsedSafeBody?.id === 'string' ? parsedSafeBody.id : undefined;

    if (isDevelopment) {
      console.info('[email] Resend API accepted password reset email.', {
        status: response.status,
        emailId: providerMessageId ?? null,
        responseBody: parsedSafeBody ?? safeBody,
      });
    }

    return {
      sent: true,
      statusCode: response.status,
      providerMessageId,
    };
  } catch (err: unknown) {
    const cause =
      err instanceof Error && 'cause' in err && err.cause && typeof err.cause === 'object'
        ? (err.cause as { name?: string; code?: string; message?: string })
        : undefined;

    console.error('[email] Failed to reach Resend API.', {
      error: err instanceof Error ? err.message : 'Unknown error',
      ...(cause
        ? {
            causeCode: cause.code,
            causeName: cause.name,
            causeMessage: cause.message,
          }
        : {}),
    });
    return { sent: false, reason: 'provider_error' };
  }
}
