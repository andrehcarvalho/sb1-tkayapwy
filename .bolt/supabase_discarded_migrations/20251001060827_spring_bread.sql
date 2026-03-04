-- Create stripe_customers table
CREATE TABLE public.stripe_customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    customer_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT stripe_customers_pkey PRIMARY KEY (id),
    CONSTRAINT stripe_customers_customer_id_key UNIQUE (customer_id),
    CONSTRAINT stripe_customers_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.stripe_customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read their own stripe_customers"
ON public.stripe_customers FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Allow authenticated users to insert their own stripe_customers"
ON public.stripe_customers FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Create stripe_subscriptions table
CREATE TABLE public.stripe_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id text NOT NULL,
    subscription_id text,
    price_id text,
    current_period_start integer,
    current_period_end integer,
    cancel_at_period_end boolean,
    payment_method_brand text,
    payment_method_last4 text,
    status text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stripe_subscriptions_pkey PRIMARY KEY (id),
    CONSTRAINT stripe_subscriptions_customer_id_key UNIQUE (customer_id),
    CONSTRAINT stripe_subscriptions_subscription_id_key UNIQUE (subscription_id)
);

ALTER TABLE public.stripe_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read their own stripe_subscriptions"
ON public.stripe_subscriptions FOR SELECT
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stripe_customers WHERE stripe_customers.customer_id = stripe_subscriptions.customer_id AND stripe_customers.user_id = auth.uid()));

-- Create stripe_orders table (for one-time payments)
CREATE TABLE public.stripe_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    checkout_session_id text NOT NULL,
    payment_intent_id text,
    customer_id text NOT NULL,
    amount_subtotal integer,
    amount_total integer,
    currency text,
    payment_status text,
    status text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stripe_orders_pkey PRIMARY KEY (id),
    CONSTRAINT stripe_orders_checkout_session_id_key UNIQUE (checkout_session_id)
);

ALTER TABLE public.stripe_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read their own stripe_orders"
ON public.stripe_orders FOR SELECT
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stripe_customers WHERE stripe_customers.customer_id = stripe_orders.customer_id AND stripe_customers.user_id = auth.uid()));

-- Create a view for easier access to user subscriptions
CREATE VIEW public.stripe_user_subscriptions AS
SELECT
  sc.user_id,
  ss.customer_id,
  ss.subscription_id,
  ss.price_id,
  ss.current_period_start,
  ss.current_period_end,
  ss.cancel_at_period_end,
  ss.payment_method_brand,
  ss.payment_method_last4,
  ss.status AS subscription_status
FROM
  public.stripe_customers sc
JOIN
  public.stripe_subscriptions ss ON sc.customer_id = ss.customer_id;

ALTER VIEW public.stripe_user_subscriptions OWNER TO postgres;
GRANT ALL ON TABLE public.stripe_user_subscriptions TO postgres;
GRANT SELECT ON TABLE public.stripe_user_subscriptions TO authenticated;
GRANT SELECT ON TABLE public.stripe_user_subscriptions TO anon;
