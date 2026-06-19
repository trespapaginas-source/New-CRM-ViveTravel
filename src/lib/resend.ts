import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY;

if (!resendApiKey) {
  throw new Error('Falta la variable de entorno RESEND_API_KEY en .env.local');
}

export const resend = new Resend(resendApiKey);

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

/**
 * Función auxiliar para realizar envíos de correos electrónicos a través de Resend.
 */
export async function sendEmail({
  to,
  subject,
  html,
  from = 'onboarding@resend.dev', // Dominio de prueba por defecto
}: SendEmailParams) {
  try {
    const data = await resend.emails.send({
      from,
      to,
      subject,
      html,
    });
    return { success: true, data };
  } catch (error) {
    console.error('Error enviando correo por Resend:', error);
    return { success: false, error };
  }
}
