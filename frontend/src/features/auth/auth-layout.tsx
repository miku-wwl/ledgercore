type AuthLayoutProps = { children: React.ReactNode }

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className='container grid min-h-svh max-w-none place-items-center px-4 py-12'>
      <div className='mx-auto flex w-full max-w-sm flex-col justify-center gap-5 sm:p-4'>
        {children}
      </div>
    </main>
  )
}
