import { Link } from 'react-router-dom'
import { SharkLogoMark } from '@/components/shared/SharkLogoMark'
import { useAuth } from '@/features/auth/useAuth'

export function NotFoundPage() {
  const { isAuthenticated } = useAuth()

  return (
    <main className="auth-canvas-grid flex min-h-svh items-center justify-center px-4 py-8 text-foreground">
      <section
        aria-labelledby="not-found-heading"
        className="w-full max-w-md rounded-xl border border-border border-t-2 border-t-primary bg-surface p-8 text-center shadow-sm"
      >
        <div className="mx-auto flex size-11 items-center justify-center rounded-lg bg-sidebar text-sidebar-accent">
          <SharkLogoMark className="size-6" />
        </div>
        <p className="mt-4 inline-block rounded border border-border bg-surface-subtle px-2 py-0.5 font-mono text-xs font-semibold tracking-widest text-secondary">
          ERROR 404
        </p>
        <h1
          id="not-found-heading"
          className="mt-3 text-2xl font-bold tracking-tight text-foreground"
        >
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-secondary">
          The page you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {isAuthenticated ? 'Back to dashboard' : 'Go to login'}
          </Link>
          {isAuthenticated && (
            <Link
              to="/products"
              className="inline-flex h-9 items-center justify-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View products
            </Link>
          )}
        </div>
      </section>
    </main>
  )
}
