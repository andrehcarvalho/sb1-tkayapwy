import type { Context } from "https://edge.netlify.com";

export default async (request: Request, context: Context) => {
  const url = new URL(request.url);
  const pathname = url.pathname;

  const accept = request.headers.get("accept") || "";
  const isHtmlRequest = accept.includes("text/html");

  if (!isHtmlRequest) {
    return context.next();
  }

  if (pathname.startsWith("/pwa-manifest/")) {
    return context.next();
  }

  const response = await context.next();

  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
    return response;
  }

  let html = await response.text();

  const manifestPath = pathname === "/"
    ? "/pwa-manifest/root.webmanifest"
    : `/pwa-manifest${pathname}.webmanifest`;

  const manifestLink = `<link rel="manifest" href="${manifestPath}" />`;

  const headCloseIndex = html.indexOf("</head>");
  if (headCloseIndex !== -1) {
    html = html.slice(0, headCloseIndex) +
           `    ${manifestLink}\n    ` +
           html.slice(headCloseIndex);
  }

  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers: {
      ...Object.fromEntries(response.headers),
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
};
