// Email notifications via SMTP (defaults to Gmail).
//
// Gmail setup (one time):
//   1. Turn on 2-Step Verification on your Google account (required for app passwords):
//      https://myaccount.google.com/signinoptions/twosv
//   2. Create an "app password":
//      https://myaccount.google.com/apppasswords
//      Name it e.g. "west-reservoir" — Google gives you a 16-character password.
//   3. Put these into the repo's GitHub Actions secrets:
//        EMAIL_USER          your Gmail address (e.g. billy.dosanjh@gmail.com)
//        EMAIL_APP_PASSWORD  the 16-char app password (spaces are fine)
//        EMAIL_TO            where to send alerts (defaults to EMAIL_USER)
//
// If EMAIL_USER / EMAIL_APP_PASSWORD aren't set, we just log to the console
// (handy for local dry runs).

import nodemailer from "nodemailer";

export async function notify(subject, body) {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_APP_PASSWORD;
  const to = process.env.EMAIL_TO || user;

  // Gmail by default; override for another provider if you ever want to.
  const host = process.env.EMAIL_HOST || "smtp.gmail.com";
  const port = Number(process.env.EMAIL_PORT || 465);

  if (!user || !pass) {
    console.log(`[notify — no email configured]\n${subject}\n${body}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 = implicit TLS
    auth: { user, pass },
  });

  try {
    await transporter.sendMail({
      from: `West Reservoir Watcher <${user}>`,
      to,
      subject,
      text: body,
    });
    console.log(`Email sent: ${subject}`);
  } catch (err) {
    console.error(`Email send failed: ${err.message}`);
  }
}
