import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const url = new URL(req.url);
    const targetPath = url.searchParams.get("target") || "/";

    // Encode target path to base64 for safe URL passing
    const encodedTarget = btoa(targetPath);

    // Build start_url with deep_link parameter
    const startUrl = targetPath === "/"
      ? "/"
      : `/?deep_link=${encodedTarget}`;

    // Generate dynamic manifest
    const manifest = {
      name: "Kllino",
      short_name: "Kllino",
      description: "Sistema de gestão para salões de beleza e barbearias",
      start_url: startUrl,
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#ec4899",
      orientation: "portrait",
      icons: [
        {
          src: "/icons/kllino_logo_192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any"
        },
        {
          src: "/icons/kllino_logo_512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any"
        },
        {
          src: "/icons/kllino_logo_maskable_512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable"
        }
      ]
    };

    return new Response(
      JSON.stringify(manifest, null, 2),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/manifest+json",
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("Error generating manifest:", error);

    return new Response(
      JSON.stringify({
        error: "Failed to generate manifest",
        message: error instanceof Error ? error.message : "Unknown error"
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
