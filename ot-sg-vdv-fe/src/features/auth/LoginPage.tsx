import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import { AuthLayout } from './AuthLayout'
import { renderGoogleButton } from './google'
import { useAuthNotice, useLogin, useMe } from './useMe'

export function LoginPage() {
  const { data: me } = useMe()
  const notice = useAuthNotice()
  const login = useLogin()
  const buttonRef = useRef<HTMLDivElement>(null)
  const [unavailable, setUnavailable] = useState(false)
  const loginRef = useRef(login.mutate)
  useEffect(() => {
    loginRef.current = login.mutate
  }, [login.mutate])

  useEffect(() => {
    if (!buttonRef.current) return undefined
    return renderGoogleButton(
      buttonRef.current,
      (credential) => loginRef.current(credential),
      () => setUnavailable(true),
    )
  }, [])

  if (me?.status === 'ACTIVE') return <Navigate to="/activists" replace />
  if (me?.status === 'PENDING') return <Navigate to="/pending" replace />

  const message = login.isError
    ? errorMessage(login.error)
    : notice === 'ACCOUNT_SUSPENDED'
      ? strings.errors.ACCOUNT_SUSPENDED
      : null

  return (
    <AuthLayout>
      {message && (
        <p role="alert" className="w-full rounded-xl border border-destructive bg-card p-3 text-sm">
          {message}
        </p>
      )}
      <div ref={buttonRef} className="flex min-h-11 w-full justify-center" aria-busy={login.isPending} />
      {unavailable && <p className="text-sm text-muted-foreground">{strings.auth.googleUnavailable}</p>}
    </AuthLayout>
  )
}
