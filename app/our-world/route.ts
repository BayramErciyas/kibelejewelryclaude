// Sayfa siteden kaldırıldı; eski bağlantılar ana sayfaya yönlenir.
export function GET(request: Request) {
  return Response.redirect(new URL("/", request.url), 301);
}
