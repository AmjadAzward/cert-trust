import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createCertificateShare,
  createTemplate,
  getDefaultInstitute,
  issueCertificateRecord,
  revokeCertificate,
} from '../src/lib/certificates';
import { closeDb, execSchemaSql, query } from '../src/lib/db';

async function main() {
  try {
    const schemaPath = path.resolve(process.cwd(), 'db/schema.sql');
    const schemaSql = await fs.readFile(schemaPath, 'utf8');
    await execSchemaSql(schemaSql);

    const existingCerts = await query<{ count: string }>('SELECT COUNT(*)::text AS count FROM certificates');
    if (Number(existingCerts.rows[0]?.count ?? '0') > 0) {
      console.log('[certtrust] Database already contains certificates; skipping seed.');
      return;
    }

    const institute = await getDefaultInstitute();

    const courseTemplate = await createTemplate({
      instituteId: institute.id,
      name: 'Data Science Bootcamp Completion',
      category: 'course_completion',
      description: 'Awarded to students completing intensive applied Data Science & ML coursework.',
      createdBy: 'seed-issuer-01',
      fieldsSchema: [
        { key: 'course', label: 'Course / Program', type: 'text', required: true, defaultSensitive: false },
        { key: 'cohort', label: 'Cohort', type: 'text', required: true, defaultSensitive: false },
        { key: 'grade', label: 'Final Grade', type: 'text', required: true, defaultSensitive: true },
        { key: 'credits', label: 'Credit Hours', type: 'number', required: false, defaultSensitive: false },
      ],
    });

    const resultsTemplate = await createTemplate({
      instituteId: institute.id,
      name: 'Semester Examination Transcript',
      category: 'results',
      description: 'Official semester examination GPA and honors standing.',
      createdBy: 'seed-issuer-01',
      fieldsSchema: [
        { key: 'semester', label: 'Semester', type: 'text', required: true, defaultSensitive: false },
        { key: 'gpa', label: 'GPA', type: 'text', required: true, defaultSensitive: true },
        { key: 'standing', label: 'Academic Standing', type: 'text', required: true, defaultSensitive: false },
      ],
    });

    const clubTemplate = await createTemplate({
      instituteId: institute.id,
      name: 'Student Society Leadership',
      category: 'club_role',
      description: 'Recognition for elected executive committee service.',
      createdBy: 'seed-issuer-01',
      fieldsSchema: [
        { key: 'organization', label: 'Club / Society', type: 'text', required: true, defaultSensitive: false },
        { key: 'role', label: 'Executive Role', type: 'text', required: true, defaultSensitive: false },
        { key: 'term', label: 'Term', type: 'text', required: true, defaultSensitive: false },
      ],
    });

    const cert1 = await issueCertificateRecord({
      institute,
      templateId: courseTemplate.id,
      certificateCode: 'CT-2026-DS101',
      title: 'Applied Machine Learning & Statistical Inference',
      category: 'course_completion',
      summary:
        'Successfully completed 120 hours of supervised machine learning, Bayesian inference, and production deployment.',
      issuerUserId: 'seed-issuer-01',
      issuerName: 'Dr. Kavinda Perera (Academic Registrar)',
      issuerEmail: 'registrar@lidt.lk',
      recipientEmail: 'nimali.silva@student.lidt.lk',
      recipientName: 'Nimali Silva',
      fields: {
        course: 'BSc Data Science — Applied ML Module',
        cohort: '2026-Batch-A',
        grade: 'A+ (94%)',
        credits: 4,
      },
    });

    const cert2 = await issueCertificateRecord({
      institute,
      templateId: clubTemplate.id,
      certificateCode: 'CT-2026-CL204',
      title: 'IEEE & Data Science Circle — Technical Lead',
      category: 'club_role',
      summary:
        'Led national inter-university datathon workshops and mentored 60+ undergraduate participants.',
      issuerUserId: 'seed-issuer-01',
      issuerName: 'Dr. Kavinda Perera (Academic Registrar)',
      issuerEmail: 'registrar@lidt.lk',
      recipientEmail: 'nimali.silva@student.lidt.lk',
      recipientName: 'Nimali Silva',
      fields: {
        organization: 'LIDT Data Science & AI Society',
        role: 'Technical Workshop Lead',
        term: '2025/2026',
      },
    });

    const cert3 = await issueCertificateRecord({
      institute,
      templateId: resultsTemplate.id,
      certificateCode: 'CT-2026-RS309',
      title: 'Year 3 Semester 1 Examination Results',
      category: 'results',
      summary: 'Provisional semester examination transcript issued for internship verification.',
      issuerUserId: 'seed-issuer-01',
      issuerName: 'Dr. Kavinda Perera (Academic Registrar)',
      issuerEmail: 'registrar@lidt.lk',
      recipientEmail: 'kasun.jayawardena@student.lidt.lk',
      recipientName: 'Kasun Jayawardena',
      fields: {
        semester: '2026 Semester 1',
        gpa: '3.82 / 4.00',
        standing: "Dean's List",
      },
    });

    await revokeCertificate({
      certificateId: cert3.id,
      reason: 'Superseded by re-graded final transcript (CT-2026-RS310).',
      actorId: 'seed-issuer-01',
      actorEmail: 'registrar@lidt.lk',
    });

    const share1 = await createCertificateShare({
      certificateId: cert1.id,
      holderUserId: 'seed-student-nimali',
      holderEmail: 'nimali.silva@student.lidt.lk',
      label: 'Employer Share (Grade Hidden)',
      disclosedFields: ['course', 'cohort', 'credits'],
      shareToken: 'demo-nimali-ml-selective',
    });

    const share2 = await createCertificateShare({
      certificateId: cert2.id,
      holderUserId: 'seed-student-nimali',
      holderEmail: 'nimali.silva@student.lidt.lk',
      label: 'LinkedIn & Portfolio Verification',
      disclosedFields: ['organization', 'role', 'term'],
      shareToken: 'demo-nimali-club-full',
    });

    const share3 = await createCertificateShare({
      certificateId: cert3.id,
      holderUserId: 'seed-student-kasun',
      holderEmail: 'kasun.jayawardena@student.lidt.lk',
      label: 'Internship Application (Revoked Cert)',
      disclosedFields: ['semester', 'standing'],
      shareToken: 'demo-kasun-revoked',
    });

    console.log('[certtrust] Seed complete:');
    console.log(`  Institute: ${institute.name}`);
    console.log(
      `  Certificates: ${cert1.certificate_code}, ${cert2.certificate_code}, ${cert3.certificate_code} (revoked)`,
    );
    console.log('  Demo share URLs:');
    console.log(`    /verify/${share1?.share_token} (Valid, selective disclosure — grade hidden)`);
    console.log(`    /verify/${share2?.share_token} (Valid, full fields)`);
    console.log(`    /verify/${share3?.share_token} (Revoked — red state)`);
  } finally {
    await closeDb();
  }
}

main().catch((err) => {
  console.error('[certtrust] Seed failed:', err);
  process.exit(1);
});
