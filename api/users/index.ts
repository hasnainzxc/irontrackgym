import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  try {
    const { monthlyFee, lastPaymentDate, subscriptionExpiry, subscriptionDurationDays, totalPaid, admissionFee, ...rest } = req.body;
    
    const newUser = {
      id: Date.now().toString(),
      ...rest,
      monthlyFee: monthlyFee || null,
      admissionFee: admissionFee || null,
      lastPaymentDate: lastPaymentDate || null,
      subscriptionExpiry: subscriptionExpiry || null,
      subscriptionDurationDays: subscriptionDurationDays || null,
      totalPaid: totalPaid || null,
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("users")
      .insert([newUser])
      .select();

    if (error) {
      console.error("Supabase Insert Error:", error);
      throw error;
    }
    res.status(201).json(data[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}