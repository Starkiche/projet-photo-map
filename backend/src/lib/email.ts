import { Resend } from 'resend'
import pool from '../db.js'

// Journal des emails envoyés (page admin « Ressources & limites » : quotas du plan gratuit Resend).
async function logEmailSent(kind: string): Promise<void> {
  await pool.query('INSERT INTO email_log (kind) VALUES ($1)', [kind]).catch((e) => console.error('[Email] ⚠️ Journal impossible:', e))
}

const PRIMARY_COLOR = '#44593a'

function confirmationEmailHtml(firstName: string, confirmationUrl: string): string {
  return `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f4f4f2;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f2;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:${PRIMARY_COLOR};padding:28px 32px;text-align:center;">
                <span style="color:#ffffff;font-size:20px;font-weight:bold;">Photo Map</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="font-size:16px;color:#222222;margin:0 0 16px;">Bonjour ${firstName},</p>
                <p style="font-size:15px;color:#444444;line-height:1.5;margin:0 0 24px;">
                  Merci de votre inscription sur Photo Map ! Pour activer votre compte, confirmez votre adresse email en cliquant sur le bouton ci-dessous.
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                  <tr>
                    <td style="border-radius:8px;background-color:${PRIMARY_COLOR};">
                      <a href="${confirmationUrl}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;border-radius:8px;">
                        Confirmer mon compte
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="font-size:13px;color:#888888;line-height:1.5;margin:24px 0 0;">
                  Ce lien expire dans 24 heures. Si vous n'êtes pas à l'origine de cette inscription, vous pouvez ignorer cet email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export async function sendConfirmationEmail(to: string, firstName: string, confirmationUrl: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY

  if (!apiKey) {
    console.log(`📧 [dev] Email de confirmation non envoyé (RESEND_API_KEY absente). Lien pour ${to} :\n${confirmationUrl}`)
    return
  }

  const resend = new Resend(apiKey)
  const from = process.env.RESEND_FROM_EMAIL || 'Photo Map <onboarding@resend.dev>'

  const { error } = await resend.emails.send({
    from,
    to,
    subject: 'Confirmez votre compte Photo Map',
    html: confirmationEmailHtml(firstName, confirmationUrl)
  })

  if (error) {
    throw new Error(`Échec de l'envoi de l'email de confirmation : ${error.message}`)
  }
  await logEmailSent('confirmation')
}

// Rappelle aussi le nom d'utilisateur dans le même email : c'est le seul identifiant que l'on
// puisse renvoyer (pas de champ "email" séparé côté login), ça couvre donc à la fois "mot de passe
// oublié" et "nom d'utilisateur oublié" en un seul envoi plutôt que deux flows distincts.
function passwordResetEmailHtml(username: string, resetUrl: string): string {
  return `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f4f4f2;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f2;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:${PRIMARY_COLOR};padding:28px 32px;text-align:center;">
                <span style="color:#ffffff;font-size:20px;font-weight:bold;">Photo Map</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="font-size:16px;color:#222222;margin:0 0 16px;">Bonjour,</p>
                <p style="font-size:15px;color:#444444;line-height:1.5;margin:0 0 8px;">
                  Votre nom d'utilisateur est <strong>${username}</strong>.
                </p>
                <p style="font-size:15px;color:#444444;line-height:1.5;margin:0 0 24px;">
                  Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                  <tr>
                    <td style="border-radius:8px;background-color:${PRIMARY_COLOR};">
                      <a href="${resetUrl}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;border-radius:8px;">
                        Réinitialiser mon mot de passe
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="font-size:13px;color:#888888;line-height:1.5;margin:24px 0 0;">
                  Ce lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export async function sendPasswordResetEmail(to: string, username: string, resetUrl: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY

  if (!apiKey) {
    console.log(`📧 [dev] Email de réinitialisation non envoyé (RESEND_API_KEY absente). Lien pour ${to} (${username}) :\n${resetUrl}`)
    return
  }

  const resend = new Resend(apiKey)
  const from = process.env.RESEND_FROM_EMAIL || 'Photo Map <onboarding@resend.dev>'

  const { error } = await resend.emails.send({
    from,
    to,
    subject: 'Réinitialisez votre mot de passe Photo Map',
    html: passwordResetEmailHtml(username, resetUrl)
  })

  if (error) {
    throw new Error(`Échec de l'envoi de l'email de réinitialisation : ${error.message}`)
  }
  await logEmailSent('password_reset')
}

// Emails liés à l'offre Premium (fin, rappel, suppression) : même mise en page que les autres.
const frontendUrl = () => process.env.FRONTEND_URL || 'https://projet-photo-map.pages.dev'

function planEmailHtml(greeting: string, paragraphs: string[], cta?: { label: string; url: string }): string {
  const body = paragraphs
    .map((p) => `<p style="font-size:15px;color:#444444;line-height:1.5;margin:0 0 16px;">${p}</p>`)
    .join('')
  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px auto 0;">
         <tr><td style="border-radius:8px;background-color:${PRIMARY_COLOR};">
           <a href="${cta.url}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;border-radius:8px;">${cta.label}</a>
         </td></tr>
       </table>`
    : ''
  return `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f4f4f2;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f2;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:${PRIMARY_COLOR};padding:28px 32px;text-align:center;">
                <span style="color:#ffffff;font-size:20px;font-weight:bold;">Photo Map</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="font-size:16px;color:#222222;margin:0 0 16px;">Bonjour ${greeting},</p>
                ${body}
                ${button}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export async function sendPlanEmail(
  to: string,
  email: { subject: string; greeting: string; paragraphs: string[]; cta?: { label: string; path: string }; kind: string }
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY
  const cta = email.cta ? { label: email.cta.label, url: `${frontendUrl()}${email.cta.path}` } : undefined
  if (!apiKey) {
    console.log(`📧 [dev] Email « ${email.subject} » non envoyé (RESEND_API_KEY absente) pour ${to}.`)
    return
  }
  const resend = new Resend(apiKey)
  const from = process.env.RESEND_FROM_EMAIL || 'Photo Map <onboarding@resend.dev>'
  const { error } = await resend.emails.send({ from, to, subject: email.subject, html: planEmailHtml(email.greeting, email.paragraphs, cta) })
  if (error) throw new Error(`Échec de l'envoi de l'email « ${email.subject} » : ${error.message}`)
  await logEmailSent(email.kind)
}
