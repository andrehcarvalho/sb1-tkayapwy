CREATE OR REPLACE FUNCTION public.add_product_purchase(
    p_user_id uuid,
    p_product_name text DEFAULT NULL,
    p_description text DEFAULT NULL,
    p_unit_of_measure text DEFAULT NULL,
    p_price numeric DEFAULT NULL,
    p_ativo boolean DEFAULT TRUE,
    p_purchase_date date DEFAULT NULL,
    p_quantity_purchased numeric DEFAULT NULL,
    p_unit_cost numeric DEFAULT NULL,
    p_payment_method text DEFAULT NULL,
    p_payment_date date DEFAULT NULL,
    p_payment_status text DEFAULT NULL,
    p_supplier text DEFAULT NULL,
    p_product_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_product_id uuid;
    v_total_value numeric;
BEGIN
    -- If p_product_id is provided, use it. Otherwise, create a new product.
    IF p_product_id IS NOT NULL THEN
        v_product_id := p_product_id;
    ELSE
        -- Insert new product
        INSERT INTO public.products (
            user_id,
            name,
            description,
            unit_of_measure,
            price,
            ativo
        )
        VALUES (
            p_user_id,
            p_product_name,
            p_description,
            p_unit_of_measure,
            p_price,
            p_ativo
        )
        RETURNING id INTO v_product_id;
    END IF;

    -- Calculate total value for the purchase
    v_total_value := p_quantity_purchased * p_unit_cost;

    -- Insert product purchase
    INSERT INTO public.product_purchases (
        user_id,
        product_id,
        purchase_date,
        quantity_purchased,
        unit_cost,
        payment_method,
        payment_date,
        payment_status,
        supplier,
        total_value
    )
    VALUES (
        p_user_id,
        v_product_id,
        p_purchase_date,
        p_quantity_purchased,
        p_unit_cost,
        p_payment_method,
        p_payment_date,
        p_payment_status,
        p_supplier,
        v_total_value
    );

    -- Update product stock
    UPDATE public.products
    SET stock_quantity = stock_quantity + p_quantity_purchased
    WHERE id = v_product_id;

    RETURN v_product_id;
END;
$function$;