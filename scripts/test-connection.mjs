import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.error("FAIL: Missing environment variables.");
  process.exit(1);
}

try {
  const supabase = createClient(url, key);

  const response = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: key }
  });

  if (!response.ok) {
    throw new Error(`Supabase returned HTTP ${response.status}`);
  }

  console.log("PASS: Supabase endpoint reachable.");
  console.log("PASS: API key accepted.");

  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  console.log("Session:", data.session ? "Active" : "Not signed in");
  console.log("Authenticated database tests remain pending.");

} catch (error) {
  console.error("FAIL:", error.message);
  process.exit(1);
}
