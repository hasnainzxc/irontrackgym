import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  const {
    query: { id },
    method,
  } = req;

  switch (method) {
    case 'PUT':
      try {
        const { monthlyFee, lastPaymentDate, subscriptionExpiry, subscriptionDurationDays, totalPaid, admissionFee, ...rest } = req.body;
        
        const updateData = {
          ...rest,
          monthlyFee: monthlyFee ?? undefined,
          admissionFee: admissionFee ?? undefined,
          lastPaymentDate: lastPaymentDate ?? undefined,
          subscriptionExpiry: subscriptionExpiry ?? undefined,
          subscriptionDurationDays: subscriptionDurationDays ?? undefined,
          totalPaid: totalPaid ?? undefined,
          updated_at: new Date().toISOString(),
        };

        const { data, error } = await supabase
          .from("users")
          .update(updateData)
          .eq("id", id)
          .select();

        if (error) throw error;
        res.json(data[0]);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
      break;
      
    case 'DELETE':
      try {
        const { error } = await supabase
          .from("users")
          .delete()
          .eq("id", id);

        if (error) throw error;
        res.status(204).send();
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
      break;
      
    default:
      res.setHeader('Allow', ['PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}