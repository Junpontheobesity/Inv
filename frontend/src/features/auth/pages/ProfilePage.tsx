import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { InputField } from '@/components/shared/FormField'
import { PageHeader } from '@/components/shared/PageHeader'
import { RoleBadge } from '@/components/shared/RoleBadge'
import { Spinner } from '@/components/shared/Spinner'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/apiClient'
import { changePassword } from '../api'
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '../schemas'
import { useAuth } from '../useAuth'

function detailMessage(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export function ProfilePage() {
  const { user, role } = useAuth()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      old_password: '',
      new_password: '',
      confirm_password: '',
    },
  })

  async function onSubmit(values: ChangePasswordFormValues) {
    setFormError(null)
    try {
      await changePassword({
        old_password: values.old_password,
        new_password: values.new_password,
      })
      reset()
      toast.success('Password changed.')
    } catch (error) {
      if (error instanceof ApiError) {
        const oldPasswordError = detailMessage(error.details.old_password)
        const newPasswordError = detailMessage(error.details.new_password)
        const detail = detailMessage(error.details.detail)
        if (oldPasswordError) {
          setError('old_password', { type: 'server', message: oldPasswordError })
        }
        if (newPasswordError) {
          setError('new_password', { type: 'server', message: newPasswordError })
        }
        if (detail) {
          setFormError(detail)
        } else if (!oldPasswordError && !newPasswordError) {
          setFormError(error.message)
        }
      } else {
        setFormError('Unable to change password. Please try again.')
      }
    }
  }

  const initials = (user?.full_name || user?.username || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <section className="min-w-0 space-y-4">
      <PageHeader
        title="Profile"
        description="Account details and password security."
      />

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section className="overflow-hidden rounded-lg border border-border bg-surface lg:col-span-5">
          <div className="border-b border-border bg-surface-subtle px-4 py-3">
            <h2 className="text-[0.9375rem] font-semibold text-foreground">
              Account details
            </h2>
          </div>
          <div className="p-4">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-sidebar font-mono text-xs font-bold text-sidebar-accent"
              >
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user?.full_name || '—'}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <RoleBadge role={role} />
                  <StatusBadge
                    status={user?.is_active === false ? 'INACTIVE' : 'ACTIVE'}
                  />
                </div>
              </div>
            </div>
            <dl className="divide-y divide-border text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-xs font-medium text-muted">Username</dt>
                <dd className="min-w-0 break-words rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-foreground">
                  {user?.username || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                <dt className="text-xs font-medium text-muted">Email</dt>
                <dd className="min-w-0 break-words text-right text-secondary">
                  {user?.email || '—'}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-border bg-surface lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-3">
            <h2 className="text-[0.9375rem] font-semibold text-foreground">
              Change password
            </h2>
            <span className="text-xs text-muted">Minimum 10 characters</span>
          </div>
          <form noValidate onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-4 p-4">
              {formError && (
                <div
                  role="alert"
                  className="break-words rounded-md border border-out-of-stock-border bg-out-of-stock-bg px-3 py-2.5 text-sm text-out-of-stock"
                >
                  {formError}
                </div>
              )}

              <InputField
                control={control}
                name="old_password"
                label="Current password"
                type="password"
                autoComplete="current-password"
                required
                disabled={isSubmitting}
              />
              <InputField
                control={control}
                name="new_password"
                label="New password"
                type="password"
                autoComplete="new-password"
                description="Use at least 10 characters and avoid common passwords."
                required
                disabled={isSubmitting}
              />
              <InputField
                control={control}
                name="confirm_password"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="flex justify-end border-t border-border bg-surface-subtle px-4 py-3">
              <Button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting || undefined}
              >
                {isSubmitting ? (
                  <>
                    <Spinner decorative className="size-4 text-white" />
                    <span>Updating...</span>
                  </>
                ) : (
                  'Change password'
                )}
              </Button>
            </div>
          </form>
        </section>
      </div>
    </section>
  )
}
