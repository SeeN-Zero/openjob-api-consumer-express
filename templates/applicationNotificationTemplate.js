export const buildApplicationNotificationTemplate = ({
  applicant_email,
  applicant_name,
  applied_at,
}) => {
  const appliedAtValue = applied_at ? new Date(applied_at) : new Date();
  const appliedAt = Number.isNaN(appliedAtValue.valueOf())
    ? String(applied_at)
    : appliedAtValue.toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      });

  return {
    subject: 'Kandidat baru melamar pekerjaan Anda',
    text: [
      'Ada kandidat baru yang melamar pekerjaan Anda.',
      '',
      `Nama pelamar: ${applicant_name}`,
      `Email pelamar: ${applicant_email}`,
      `Tanggal lamaran: ${appliedAt}`,
    ].join('\n'),
    html: `
      <p>Ada kandidat baru yang melamar pekerjaan Anda.</p>
      <ul>
        <li><strong>Nama pelamar:</strong> ${applicant_name}</li>
        <li><strong>Email pelamar:</strong> ${applicant_email}</li>
        <li><strong>Tanggal lamaran:</strong> ${appliedAt}</li>
      </ul>
    `,
  };
};

