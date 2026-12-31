// The dashboard's single owner (table app_owner, readable by the service role only).
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- supabase-js client, npm: import
export async function ownerId(admin: any): Promise<string | null> {
  const { data } = await admin.from("app_owner").select("user_id").limit(1).maybeSingle();
  return data?.user_id ?? null;
}
