import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
    return;
  }

  try {
    const { data: users, error } = await supabase.from("users").select("*");
    if (error) throw error;

    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users?.forEach((user) => {
      const fee = parseFloat(user.monthlyFee || user.monthly_fee || 0);
      const lastPaid = new Date(user.lastPaymentDate || user.last_payment_date || "1970-01-01");
      const expiry = new Date(user.subscriptionExpiry || user.subscription_expiry || "1970-01-01");
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || user.total_paid || 0);
      }
    });

    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}