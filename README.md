# OpenJob API Consumer (RabbitMQ + Email Notification)

Program ini khusus **consumer** untuk memproses message RabbitMQ ketika ada lamaran baru, lalu mengirim notifikasi email ke **pemilik lowongan (job owner)**.

## Struktur Proyek

Consumer dipisah per concern agar mudah dipelihara:

- `config/`: validasi dan parsing environment variables.
- `services/`: logika layanan seperti database (`DatabaseService`) dan email (`MailService`).
- `templates/`: template konten email notifikasi.
- `consumer/`: logika konsumsi message RabbitMQ.
- `index.js`: bootstrap aplikasi.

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

## Catatan Skema Database

Consumer menggunakan **satu query skema yang konsisten** (`applications`, `users`, `jobs`) untuk mengambil data lamaran.
Jika skema database berubah, update query pada `services/DatabaseService.js` agar tetap konsisten di seluruh environment.
