-- This migration updates the add_product_purchase RPC function.
-- It handles both creating a new product with an initial purchase,
-- and registering a new purchase for an existing product.

CREATE OR REPLACE FUNCTION public.add_product_purchase(
    p_user_id uuid,
    p_product_id uuid DEFAULT NULL,
    p_product_name text DEFAULT NULL,
    p_description text DEFAULT NULL,
    p_unit_of_measure text DEFAULT NULL,
    p_price numeric DEFAULT NULL,
    p_ativo boolean DEFAULT TRUE,
    p_purchase_date date DEFAULT CURRENT_DATE,
    p_quantity_purchased numeric DEFAULT 0,
    p_unit_cost numeric DEFAULT 0,
    p_payment_method text DEFAULT NULL,
    p_payment_date date DEFAULT NULL,
    p_payment_status text DEFAULT 'Pendente',
    p_supplier text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
    v_product_id uuid;
    v_total_value numeric;
BEGIN
    -- Check if product_id is provided. If not, create a new product.
    IF p_product_id IS NULL THEN
        IF p_product_name IS NULL OR p_unit_of_measure IS NULL OR p_price IS NULL THEN
            RAISE EXCEPTION 'Product name, unit of measure, and price are required to create a new product.';
        END IF;

        INSERT INTO public.products (user_id, name, description, unit_of_measure, price, ativo, stock_quantity)
        VALUES (p_user_id, p_product_name, p_description, p_unit_of_measure, p_price, p_ativo, 0) -- Initial stock is 0, will be updated by purchase
        RETURNING id INTO v_product_id;
    ELSE
        v_product_id := p_product_id;
        -- Ensure the product belongs to the user
        PERFORM 1 FROM public.products WHERE id = v_product_id AND user_id = p_user_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Product with ID % not found or does not belong to the user.', v_product_id;
        END IF;
    END IF;

    -- Calculate total value for the purchase
    v_total_value := p_quantity_purchased * p_unit_cost;

    -- Insert into product_purchases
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
$$;