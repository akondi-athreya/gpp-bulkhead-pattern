async function getTierData(pool, tier) {
  const { rows } = await pool.query('SELECT id, tier, payload, created_at FROM tenant_data WHERE tier = $1 ORDER BY created_at DESC', [tier]);
  return rows;
}

module.exports = { getTierData };