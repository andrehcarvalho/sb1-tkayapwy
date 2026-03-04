-- This migration updates the deduct_stock and log_stock_movement RPC functions.

-- Function to deduct stock from products
CREATE OR REPLACE FUNCTION public.deduct_stock(p_product_id uuid, p_quantity numeric, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.products
    SET stock_quantity = stock_quantity - p_quantity
    WHERE id = p_product_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Product with ID % not found or does not belong to the user, or insufficient stock.', p_product_id;
    END IF;
END;
$$;

-- Function to log stock movements
CREATE OR REPLACE FUNCTION public.log_stock_movement(
    p_user_id uuid,
    p_appointment_id uuid DEFAULT NULL,
    p_product_id uuid DEFAULT NULL,
    p_quantity_changed numeric DEFAULT 0,
    p_movement_type text DEFAULT 'deduction'
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO public.stock_movements (
        user_id,
        appointment_id,
        product_id,
        quantity_changed,
        movement_type
    )
    VALUES (
        p_user_id,
        p_appointment_id,
        p_product_id,
        p_quantity_changed,
        p_movement_type
    );
END;
$$;