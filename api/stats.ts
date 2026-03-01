import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

// Stats endpoint
export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  try {
    const { data: users, error } = await supabase.from("users").select("*");
    if (error) throw error;

    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users?.forEach((user: any) => {
      const fee = parseFloat(user.monthlyFee || 0);
      const lastPaid = new Date(user.lastPaymentDate || "1970-01-01");
      const expiry = new Date(user.subscriptionExpiry || "1970-01-01");
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || 0);
      }
    });

    res.json({ monthlyRevenue, yearlyRevenue, outstanding, usersCount: users?.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
