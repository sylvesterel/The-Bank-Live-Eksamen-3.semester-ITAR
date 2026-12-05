// Transaction-scoped and shared by every import, since both artist and show imports can create
// setups: they run one after the other and each plans on the other's result
export async function lock(client) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('import'))");
}
