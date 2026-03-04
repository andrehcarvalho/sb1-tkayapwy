DROP FUNCTION IF EXISTS public.deduct_stock(uuid, numeric, uuid);
DROP FUNCTION IF EXISTS public.log_stock_movement(uuid, uuid, uuid, numeric, text);

CREATE OR REPLACE FUNCTION public.deduct_stock(
    p_product_id uuid,
    p_quantity numeric,
    p_user_id uuid
)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    current_stock numeric;
    product_name text;
BEGIN
    -- Get current stock and product name
    SELECT stock_quantity, name INTO current_stock, product_name
    FROM public.products
    WHERE id = p_product_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'message', 'Product not found or does not belong to user.');
    END IF;

    IF current_stock < p_quantity THEN
        RETURN json_build_object('success', false, 'message', 'Insufficient stock for product ' || product_name || '. Current: ' || current_stock || ', Needed: ' || p_quantity);
    END IF;

    -- Deduct stock
    UPDATE public.products
    SET stock_quantity = stock_quantity - p_quantity
    WHERE id = p_product_id AND user_id = p_user_id;

    RETURN json_build_object('success', true, 'message', 'Stock deducted successfully for product ' || product_name || '.');
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_stock_movement(
    p_user_id uuid,
    p_appointment_id uuid,
    p_product_id uuid,
    p_quantity_changed numeric,
    p_movement_type text
)
RETURNS void
LANGUAGE plpgsql
AS $function$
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
$function$;