import type { Context } from "https://edge.netlify.com";

export default async (request: Request, context: Context) => {
  const url = new URL(request.url);
  const manifestPath = url.pathname;

  if (!manifestPath.startsWith("/pwa-manifest/")) {
    return context.next();
  }

  let originalPath: string;

  if (manifestPath === "/pwa-manifest/root.webmanifest") {
    originalPath = "/";
  } else {
    originalPath = manifestPath
      .replace("/pwa-manifest", "")
      .replace(".webmanifest", "");
  }

  const manifest = {
    name: "Kllino",
    short_name: "Kllino",
    version: "2.2.2",
    description: "Sistema de gestão para salões de beleza e profissionais da beleza",
    start_url: originalPath,
    id: originalPath,
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "fullscreen"],
    orientation: "portrait-primary",
    background_color: "#ffffff",
    theme_color: "#7c3aed",
    categories: ["business", "productivity", "lifestyle"],
    lang: "pt-BR",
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

  return new Response(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/manifest+json",
      "cache-control": "no-store, no-cache, must-revalidate",
      "access-control-allow-origin": "*",
    },
  });
};
