// Shared activity identity rules. Numbered activity labels are authoritative; topic
// aliases are only used for older records that do not include an activity number.
export function normalizeActivity(value) {
  const label = String(value || '').trim().toLowerCase();
  const numbered = label.match(/activity[_\s-]*([1-4])(?:\D|$)/i);
  if (numbered) return `activity_${numbered[1]}`;

  if (/qr|quish|social/.test(label)) return 'activity_2';
  if (/phish|email/.test(label)) return 'activity_3';
  if (/privacy|data/.test(label)) return 'activity_4';
  if (/password|\bmfa\b/.test(label)) return 'activity_1';
  return label;
}

// SQL CASE expression equivalent to normalizeActivity. `valueSql` is an internal
// SQL expression (for example `$2` or `activity`), never user-provided SQL.
export function activitySqlExpression(valueSql) {
  const numbered = (number) => `LOWER(BTRIM(${valueSql})) ~* 'activity[_[:space:]-]*${number}([^0-9]|$)'`;
  return `(CASE
    WHEN ${numbered(1)} THEN 'activity_1'
    WHEN ${numbered(2)} THEN 'activity_2'
    WHEN ${numbered(3)} THEN 'activity_3'
    WHEN ${numbered(4)} THEN 'activity_4'
    WHEN LOWER(BTRIM(${valueSql})) ~* '(qr|quish|social)' THEN 'activity_2'
    WHEN LOWER(BTRIM(${valueSql})) ~* '(phish|email)' THEN 'activity_3'
    WHEN LOWER(BTRIM(${valueSql})) ~* '(privacy|data)' THEN 'activity_4'
    WHEN LOWER(BTRIM(${valueSql})) ~* '(password|mfa)' THEN 'activity_1'
    ELSE LOWER(BTRIM(${valueSql}))
  END)`;
}
