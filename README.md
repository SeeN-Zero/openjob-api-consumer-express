# OpenJob API Consumer (RabbitMQ + Email Notification)

Program ini khusus **consumer** untuk memproses message RabbitMQ ketika ada lamaran baru, lalu mengirim notifikasi email ke **pemilik lowongan (job owner)**.

## Requirement

- Node.js 18+
- RabbitMQ
- PostgreSQL
- SMTP server (untuk Nodemailer)

## Setup

1. Install dependency:

```bash
npm install
```

2. Salin `.env.example` menjadi `.env`, lalu isi semua nilainya.
   Konsisten dengan project utama menggunakan:
   - `PGUSER`, `PGPASSWORD`, `PGDATABASE`, `PGHOST`, `PGPORT`
   - `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD`, `AMQP_URL`
   - `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`

3. Jalankan consumer:

```bash
npm start
```

Untuk development (auto-reload):

```bash
npm run dev
```

## Payload Message

Payload yang dibaca consumer:

```json
{
  "application_id": "your-application-id"
}
```

## Kriteria yang Dipenuhi (Sisi Consumer)

- Consume message dari RabbitMQ secara asynchronous.
- Kredensial RabbitMQ memakai environment variables:
  - `RABBITMQ_HOST`
  - `RABBITMQ_PORT`
  - `RABBITMQ_USER`
  - `RABBITMQ_PASSWORD`
  - `AMQP_URL` didukung sebagai opsi.
- Mengirim email menggunakan Nodemailer ke pemilik job (bukan pelamar).
- Data email diambil dari database:
  - email pelamar
  - nama pelamar
  - tanggal lamaran
- Kredensial email memakai environment variables:
  - `MAIL_HOST`
  - `MAIL_PORT`
  - `MAIL_USER`
  - `MAIL_PASSWORD`
