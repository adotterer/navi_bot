import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";

// SES can be in a different region than the app (e.g. Beanstalk in us-west-1, SES in us-east-1).
const sesRegion = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
const sesClient = new SESClient({ region: sesRegion });






/**
 * Generates a mobile-responsive HTML template for the 2FA email.
 */
function getHtmlTemplate(code) {
    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: -apple-system, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 20px auto; padding: 20px; text-align: center; border: 1px solid #eee; border-radius: 8px; }
        .code { font-family: monospace; font-size: 40px; font-weight: bold; background: #f9f9f9; padding: 20px; margin: 20px 0; display: inline-block; letter-spacing: 5px; color: #222; }
    </style>
</head>
<body>
    <div class="container">
        <h2>Navi Admin</h2>
        <p>Your verification code is:</p>
        <div class="code">${code}</div>
        <p>It expires in 10 minutes.</p>
    </div>
</body>
</html>`;
}

/**
 * Sends a 2FA verification code to the specified email address using Amazon SES.
 * Requires SES_SENDER_EMAIL (verified in SES). Uses AWS SDK; no Lambda needed.
 */
export async function send2FACode(email, code) {
    const sender = process.env.SES_SENDER_EMAIL;
    if (!sender) {
        throw new Error("SES_SENDER_EMAIL environment variable is not set.");
    }

    const codeStr = String(code ?? '').trim();
    const htmlBody = `<!DOCTYPE html>
<html>
<body style="font-family: sans-serif; background-color: #0f172a; padding: 20px;">
    <div style="max-width: 400px; margin: auto; background: #1e293b; padding: 30px; border-radius: 10px; text-align: center; border: 1px solid #334155;">
        <h2 style="color: #f8fafc; margin-bottom: 20px;">Navi Admin</h2>
        <p style="font-size: 16px; color: #f1f5f9;">Your verification code is:</p>
        <table cellpadding="0" cellspacing="0" style="margin: 20px auto; border-collapse: collapse;"><tr><td style="font-size: 32px; font-weight: bold; background: #10b981; color: #0f172a; padding: 12px 24px; letter-spacing: 4px;">${codeStr}</td></tr></table>
        <p style="font-size: 14px; color: #f1f5f9; margin-top: 20px;">It expires in 10 minutes.</p>
    </div>
</body>
</html>`;

    const command = new SendEmailCommand({
        Source: sender,
        Destination: {
            ToAddresses: [email],
        },
        Message: {
            Subject: {
                Data: "Navi Admin – Verification Code",
                Charset: "UTF-8",
            },
            Body: {
                Html: {
                    Data: htmlBody,
                    Charset: "UTF-8",
                },
                Text: {
                    Data: `Your verification code is: ${codeStr}\n\nIt expires in 10 minutes.`,
                    Charset: "UTF-8",
                },
                Html: {
                    Data: getHtmlTemplate(code),
                    Charset: "UTF-8",
                },
            },
        },
    });

    console.info(`[2FA] Sending code to ${email}. Rendered HTML: ${command.input.Message.Body.Html.Data}`);
    return sesClient.send(command);
}

/**
 * Sends an admin invite email with a setup link. Link should point to /admin/setup?token=...
 * @param {string} toEmail - Invitee email.
 * @param {string} setupLink - Full URL to set password (e.g. https://yoursite.com/admin/setup?token=xxx).
 */
export async function sendAdminInviteEmail(toEmail, setupLink) {
    const sender = process.env.SES_SENDER_EMAIL;
    if (!sender) {
        throw new Error('SES_SENDER_EMAIL environment variable is not set.');
    }

    const htmlBody = `<!DOCTYPE html>
<html>
<body style="font-family: sans-serif; background-color: #0f172a; padding: 20px;">
    <div style="max-width: 400px; margin: auto; background: #1e293b; padding: 30px; border-radius: 10px; border: 1px solid #334155;">
        <h2 style="color: #f8fafc; margin-bottom: 20px;">Navi Admin – You're invited</h2>
        <p style="font-size: 16px; color: #f1f5f9;">You've been invited to join the Navi admin panel. Click the link below to set your password and sign in.</p>
        <p style="margin: 24px 0;"><a href="${setupLink}" style="display: inline-block; background: #10b981; color: #0f172a; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">Set your password</a></p>
        <p style="font-size: 14px; color: #94a3b8;">This link expires in 7 days. If you didn't expect this email, you can ignore it.</p>
    </div>
</body>
</html>`;

    const command = new SendEmailCommand({
        Source: sender,
        Destination: { ToAddresses: [toEmail] },
        Message: {
            Subject: { Data: 'Navi Admin – Set up your account', Charset: 'UTF-8' },
            Body: {
                Html: { Data: htmlBody, Charset: 'UTF-8' },
                Text: {
                    Data: `You've been invited to Navi Admin. Set your password here: ${setupLink}\n\nThis link expires in 7 days.`,
                    Charset: 'UTF-8',
                },
            },
        },
    });

    return sesClient.send(command);
}
