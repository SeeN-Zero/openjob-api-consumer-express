import nodemailer from 'nodemailer';

export class MailService {
  constructor(config) {
    this.from = config.from;
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.password,
      },
    });
  }

  async verifyConnection() {
    await this.transporter.verify();
  }

  async sendNotification(to, { subject, text, html }) {
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
      html,
    });
  }
}

