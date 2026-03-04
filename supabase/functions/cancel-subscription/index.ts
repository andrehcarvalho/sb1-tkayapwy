import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);
const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY')!;
const stripe = new Stripe(stripeSecret, {
  appInfo: {
    name: 'Kllino Integration',
    version: '1.0.0',
  },
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Autorização necessária' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: getUserError,
    } = await supabase.auth.getUser(token);

    if (getUserError || !user) {
      console.error('Error getting user:', getUserError);
      return new Response(
        JSON.stringify({ error: 'Usuário não autenticado' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`Processing cancellation request for user: ${user.id}`);

    // First, get the customer_id for this user
    const { data: customerData, error: getCustomerError } = await supabase
      .from('stripe_customers')
      .select('customer_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (getCustomerError) {
      console.error('Error fetching customer:', getCustomerError);
      return new Response(
        JSON.stringify({ error: 'Erro ao buscar dados do cliente' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!customerData) {
      return new Response(
        JSON.stringify({ error: 'Cliente não encontrado' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Then get the subscription data
    const { data: subscriptionData, error: getSubError } = await supabase
      .from('stripe_subscriptions')
      .select('customer_id, subscription_id, status, cancel_at_period_end, current_period_end')
      .eq('customer_id', customerData.customer_id)
      .maybeSingle();

    if (getSubError) {
      console.error('Error fetching subscription:', getSubError);
      return new Response(
        JSON.stringify({ error: 'Erro ao buscar assinatura' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!subscriptionData || !subscriptionData.subscription_id) {
      return new Response(
        JSON.stringify({ error: 'Nenhuma assinatura ativa encontrada' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (subscriptionData.cancel_at_period_end) {
      return new Response(
        JSON.stringify({ error: 'Assinatura já está marcada para cancelamento' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (subscriptionData.status !== 'active' && subscriptionData.status !== 'trialing') {
      return new Response(
        JSON.stringify({ error: 'Assinatura não está ativa' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`Cancelling subscription ${subscriptionData.subscription_id} at period end`);

    const updatedSubscription = await stripe.subscriptions.update(
      subscriptionData.subscription_id,
      {
        cancel_at_period_end: true,
      }
    );

    const { error: updateError } = await supabase
      .from('stripe_subscriptions')
      .update({
        cancel_at_period_end: true,
      })
      .eq('customer_id', subscriptionData.customer_id);

    if (updateError) {
      console.error('Error updating database:', updateError);
      return new Response(
        JSON.stringify({ error: 'Erro ao atualizar status no banco de dados' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`Successfully cancelled subscription for user ${user.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Assinatura cancelada com sucesso',
        current_period_end: updatedSubscription.current_period_end,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Error cancelling subscription:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Erro ao cancelar assinatura' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
