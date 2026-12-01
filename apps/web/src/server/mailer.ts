import { createTransport } from 'nodemailer';

export const MAGIC_LINK_TTL_MINUTES = 15;

export type OutboundMail = {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
};

export function createMailer(options: {
  readonly url: string;
  readonly from: string;
}) {
  const transport = createTransport(options.url);
  return {
    async send(mail: OutboundMail): Promise<void> {
      await transport.sendMail({
        from: options.from,
        to: mail.to,
        subject: mail.subject,
        text: mail.text,
      });
    },
  };
}

export function magicLinkMessage(url: string): Omit<OutboundMail, 'to'> {
  return {
    subject: 'Link de acesso ao AZ News Studio',
    text: [
      'Use o link abaixo para entrar no AZ News Studio.',
      `Ele expira em ${MAGIC_LINK_TTL_MINUTES} minutos e só pode ser usado uma vez.`,
      '',
      url,
    ].join('\n'),
  };
}
