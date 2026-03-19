import pg from 'pg';

const { Pool } = pg;

const APPLICATION_DETAILS_QUERY = `
  SELECT
    a.id AS application_id,
    a.created_at AS applied_at,
    applicant.full_name AS applicant_name,
    applicant.email AS applicant_email,
    owner.email AS owner_email
  FROM applications a
  JOIN users applicant ON applicant.id = a.user_id
  JOIN jobs j ON j.id = a.job_id
  JOIN users owner ON owner.id = j.created_by
  WHERE a.id = $1
  LIMIT 1
`;

export class DatabaseService {
  constructor(config) {
    this.pool = new Pool(config);
  }

  async findApplicationDetailsById(applicationId) {
    const result = await this.pool.query(APPLICATION_DETAILS_QUERY, [applicationId]);
    return result.rowCount > 0 ? result.rows[0] : null;
  }

  async close() {
    await this.pool.end();
  }
}
