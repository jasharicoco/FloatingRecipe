import nodemailer from 'nodemailer';

export function createMailer(config, isProduction = false) {
  if (!config.host) return { enabled: false };

  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: isProduction && !config.secure,
    auth: config.user ? { user: config.user, pass: config.pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return {
    enabled: true,
    verify: () => transport.verify(),
    async sendPasswordReset({ to, resetUrl, expiresInMinutes }) {
      await transport.sendMail({
        from: config.from,
        to: { address: to },
        subject: 'Återställ lösenordet till Mina receptlappar',
        text: [
          'Hej!',
          '',
          'Du har begärt ett nytt lösenord till Mina receptlappar.',
          'Öppna länken för att välja ditt nya lösenord:',
          resetUrl,
          '',
          `Länken kan användas en gång och gäller i ${expiresInMinutes} minuter.`,
          'Efter bytet behöver du logga in igen på dina enheter.',
          '',
          'Om du inte begärde detta kan du ignorera mejlet. Ditt lösenord ändras först när du väljer ett nytt.',
        ].join('\n'),
      });
    },
  };
}
