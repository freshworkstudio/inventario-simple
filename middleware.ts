/**
 * Mounts the sign-in callback, sign-out and health routes the platform expects,
 * and leaves the current path where the page can read it.
 * Leave this file alone unless you know what you are changing.
 */
export { middleware } from '@sube.sh/sdk/middleware'

/*
 * Written out here rather than re-exported from the SDK on purpose: Next reads
 * this object by static analysis at build time and cannot follow it into a
 * package. Re-exporting it looked like it worked and silently ran the
 * middleware on every request, static assets included.
 */
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
