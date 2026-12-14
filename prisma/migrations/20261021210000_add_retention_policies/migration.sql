-- Retention policies.
--
-- The clinic keeps medical data, and data-retention is a legal and ethical
-- obligation, not a preference. A retention policy is therefore a **row in a
-- table the admin can read and change**, not a constant buried in a module.
--
-- `retention_days` is the age at which the data is swept. A NULL value means
-- "keep forever", which is the correct default for medical records: the
-- decision to delete a patient's medical file is a clinical and legal one,
-- never a silent consequence of a default.
CREATE TABLE "retention_policies" (
    "id" TEXT NOT NULL,
    "data_type" VARCHAR(64) NOT NULL,
    "retention_days" INTEGER,
    "description" VARCHAR(300),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retention_policies_pkey" PRIMARY KEY ("id")
);

-- One policy per data type.
CREATE UNIQUE INDEX "retention_policies_data_type_key" ON "retention_policies"("data_type");

-- The seed rows. `retention_days` is NULL for medical records: they are kept
-- until a human decides otherwise.
INSERT INTO "retention_policies" ("id", "data_type", "retention_days", "description")
VALUES
    ('retention_medical_file_access_log', 'MEDICAL_FILE_ACCESS_LOG', 730,
     'سجل الاطلاع على الملفات الطبية — سنتان'),
    ('retention_audit_log', 'AUDIT_LOG', 1825,
     'سجل التدقيق — خمس سنوات'),
    ('retention_notification_outbox', 'NOTIFICATION_OUTBOX', 90,
     'صندوق الإشعارات — ثلاثة أشهر'),
    ('retention_rate_limit_bucket', 'RATE_LIMIT_BUCKET', 7,
     'سجل حد المعدل — أسبوع واحد'),
    ('retention_auth_token', 'AUTH_TOKEN', 1,
     'رموز المصادقة — يوم واحد بعد الانتهاء'),
    ('retention_medical_file', 'MEDICAL_FILE', NULL,
     'الملفات الطبية — تُحفظ حتى قرار صريح');
