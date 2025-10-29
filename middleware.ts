import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server"
import { NextResponse } from "next/server"

// Define protected routes that require authentication
const isProtectedRoute = createRouteMatcher([
  '/app(.*)',
  '/projects(.*)',
  '/dashboard(.*)',
])

// Define public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhooks(.*)',
])

export default clerkMiddleware((auth, req) => {
  const { userId, orgId } = auth()

  // If user is not authenticated and trying to access protected route
  if (!userId && isProtectedRoute(req)) {
    const signInUrl = new URL('/sign-in', req.url)
    signInUrl.searchParams.set('redirect_url', req.url)
    return NextResponse.redirect(signInUrl)
  }

  // If user is authenticated but hasn't selected an organization for protected routes
  if (userId && !orgId && isProtectedRoute(req) && !req.url.includes('/select-org')) {
    const selectOrgUrl = new URL('/select-org', req.url)
    selectOrgUrl.searchParams.set('redirect_url', req.url)
    return NextResponse.redirect(selectOrgUrl)
  }

  // If user is trying to access auth pages while already authenticated
  if (userId && (req.url.includes('/sign-in') || req.url.includes('/sign-up'))) {
    // Redirect to dashboard if they have an org, otherwise to org selection
    const redirectUrl = orgId ? '/app' : '/select-org'
    return NextResponse.redirect(new URL(redirectUrl, req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)|api/webhooks).*)",
  ],
}
