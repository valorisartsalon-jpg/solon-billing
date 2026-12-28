import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { signIn } from '../supabaseClient';
import valorisLogo from '../assets/Valoris.png';

const AuthPage = ({ onAuthenticated }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = await signIn(email.trim(), password);
      onAuthenticated(data.session);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090a0d] px-5 py-10 text-white sm:px-8">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(255,255,255,0.038), transparent 25%), radial-gradient(circle at 14% 18%, rgba(255,255,255,0.018), transparent 18%), linear-gradient(145deg, rgba(255,255,255,0.012), transparent 38%)'
        }}
      />
      <svg
        className="pointer-events-none absolute left-[6%] top-[12%] hidden h-36 w-36 -rotate-12 text-white/[0.028] md:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="25" cy="72" r="12" stroke="currentColor" strokeWidth="3" />
        <circle cx="47" cy="72" r="12" stroke="currentColor" strokeWidth="3" />
        <path d="M35 63L74 24M35 63L86 13M35 63L74 76" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <svg
        className="pointer-events-none absolute bottom-[10%] right-[8%] hidden h-40 w-40 rotate-12 text-white/[0.028] md:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M22 78L78 22M28 84L84 28" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <circle cx="20" cy="82" r="8" stroke="currentColor" strokeWidth="3" />
        <circle cx="82" cy="18" r="8" stroke="currentColor" strokeWidth="3" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[14%] top-[68%] hidden h-24 w-24 rotate-[24deg] text-white/[0.022] md:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="24" y="12" width="52" height="76" rx="5" stroke="currentColor" strokeWidth="3" />
        {Array.from({ length: 6 }).map((_, index) => (
          <path
            key={index}
            d={`M${32 + index * 7} 24V76`}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
      </svg>
      <svg
        className="pointer-events-none absolute right-[18%] top-[13%] hidden h-28 w-28 -rotate-[18deg] text-white/[0.022] md:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M18 58C34 36 66 36 82 58M18 58C36 70 64 70 82 58" stroke="currentColor" strokeWidth="3" />
        <path d="M28 74C38 82 62 82 72 74M40 54V78M60 54V78" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute bottom-[15%] left-[48%] hidden h-20 w-20 rotate-[8deg] text-white/[0.018] md:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="28" y="18" width="44" height="64" rx="22" stroke="currentColor" strokeWidth="3" />
        <path d="M50 30V70M38 50H62" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[3%] top-[42%] hidden h-24 w-24 rotate-[28deg] text-white/[0.019] lg:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M26 72C38 54 62 54 74 72M34 72V84M66 72V84" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <circle cx="50" cy="38" r="18" stroke="currentColor" strokeWidth="3" />
        <path d="M50 20V56M32 38H68" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg
        className="pointer-events-none absolute right-[5%] top-[42%] hidden h-24 w-24 -rotate-[22deg] text-white/[0.018] lg:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="18" y="36" width="64" height="28" rx="14" stroke="currentColor" strokeWidth="3" />
        <path d="M28 50H72M38 38V64M50 38V64M62 38V64" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute right-[31%] bottom-[7%] hidden h-20 w-20 rotate-[14deg] text-white/[0.017] lg:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="28" y="14" width="44" height="72" rx="22" stroke="currentColor" strokeWidth="3" />
        <path d="M40 28H56M40 40H56M40 52H56M40 64H56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[31%] top-[8%] hidden h-20 w-20 -rotate-[10deg] text-white/[0.016] lg:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M22 50H78M28 38L50 62L72 38" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="22" cy="50" r="7" stroke="currentColor" strokeWidth="3" />
        <circle cx="78" cy="50" r="7" stroke="currentColor" strokeWidth="3" />
      </svg>
      <svg
        className="pointer-events-none absolute right-[2%] bottom-[25%] hidden h-20 w-20 rotate-[38deg] text-white/[0.015] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M28 18V82M72 18V82M28 28H72M28 72H72" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        {Array.from({ length: 5 }).map((_, index) => (
          <path
            key={index}
            d={`M${35 + index * 7} 28V72`}
            stroke="currentColor"
            strokeWidth="2"
          />
        ))}
      </svg>
      <svg
        className="pointer-events-none absolute right-[34%] top-[10%] hidden h-24 w-24 rotate-[12deg] text-white/[0.018] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="30" y="20" width="40" height="62" rx="8" stroke="currentColor" strokeWidth="3" />
        <rect x="38" y="10" width="24" height="12" rx="4" stroke="currentColor" strokeWidth="3" />
        <path d="M38 38H62M38 48H62M38 58H62" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="50" cy="72" r="4" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[3%] bottom-[28%] hidden h-28 w-28 -rotate-[18deg] text-white/[0.018] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <ellipse cx="50" cy="58" rx="27" ry="27" stroke="currentColor" strokeWidth="3" />
        <rect x="43" y="20" width="14" height="22" rx="4" stroke="currentColor" strokeWidth="3" />
        <path d="M50 42V84M36 58H64" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute right-[12%] top-[68%] hidden h-24 w-24 rotate-[28deg] text-white/[0.016] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M24 78C32 58 68 58 76 78M34 78V88M66 78V88" stroke="currentColor" strokeWidth="3" />
        <rect x="38" y="18" width="24" height="42" rx="12" stroke="currentColor" strokeWidth="3" />
        <path d="M50 18V10M38 32H62" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[21%] bottom-[8%] hidden h-28 w-28 rotate-[14deg] text-white/[0.016] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="24" y="30" width="52" height="48" rx="8" stroke="currentColor" strokeWidth="3" />
        <path d="M34 30V18H66V30M34 46H66M34 58H66M34 70H66" stroke="currentColor" strokeWidth="2" />
        <path d="M50 18V78" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[12%] top-[5%] hidden h-24 w-24 rotate-[24deg] text-white/[0.018] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="34" y="12" width="32" height="56" rx="16" stroke="currentColor" strokeWidth="3" />
        <path d="M50 68V88M40 78H60M38 28H62M38 40H62" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg
        className="pointer-events-none absolute right-[8%] top-[8%] hidden h-28 w-28 -rotate-[18deg] text-white/[0.018] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <ellipse cx="50" cy="24" rx="22" ry="9" stroke="currentColor" strokeWidth="3" />
        <path d="M28 24L42 76M72 24L58 76M42 76H58" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <path d="M34 58H66" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute left-[8%] top-[58%] hidden h-22 w-22 rotate-[8deg] text-white/[0.017] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <rect x="38" y="34" width="24" height="46" rx="5" stroke="currentColor" strokeWidth="3" />
        <rect x="43" y="20" width="14" height="16" rx="3" stroke="currentColor" strokeWidth="3" />
        <path d="M38 48H62" stroke="currentColor" strokeWidth="2" />
      </svg>
      <svg
        className="pointer-events-none absolute right-[24%] bottom-[7%] hidden h-24 w-24 -rotate-[8deg] text-white/[0.017] xl:block"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M22 50C22 32 78 32 78 50C78 68 22 68 22 50Z" stroke="currentColor" strokeWidth="3" />
        <path d="M22 50H78M28 38C36 44 64 44 72 38M28 62C36 56 64 56 72 62" stroke="currentColor" strokeWidth="2" />
      </svg>
      {[
        ['left-[27%] top-[5%] h-16 w-16 -rotate-12', 'mirror'],
        ['left-[40%] bottom-[5%] h-16 w-16 rotate-12', 'bottle'],
        ['right-[2%] top-[28%] h-20 w-20 rotate-6', 'comb'],
        ['left-[2%] bottom-[8%] h-20 w-20 -rotate-12', 'dryer'],
        ['right-[20%] top-[5%] h-16 w-16 rotate-18', 'scissors'],
        ['left-[22%] top-[30%] h-16 w-16 rotate-8', 'brush'],
        ['right-[36%] top-[28%] h-14 w-14 -rotate-6', 'nail'],
        ['left-[44%] top-[8%] h-14 w-14 rotate-18', 'perfume'],
        ['right-[14%] bottom-[5%] h-18 w-18 -rotate-12', 'comb']
      ].map(([position, type], index) => (
        <svg
          key={`${type}-${index}`}
          className={`pointer-events-none absolute hidden xl:block ${position} text-white/[0.012]`}
          viewBox="0 0 100 100"
          fill="none"
          aria-hidden="true"
        >
          {type === 'mirror' && (
            <>
              <ellipse cx="50" cy="45" rx="24" ry="28" stroke="currentColor" strokeWidth="3" />
              <path d="M50 73V90M36 90H64" stroke="currentColor" strokeWidth="3" />
            </>
          )}
          {type === 'bottle' && (
            <>
              <rect x="34" y="26" width="32" height="58" rx="8" stroke="currentColor" strokeWidth="3" />
              <rect x="42" y="12" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="3" />
            </>
          )}
          {type === 'comb' && (
            <>
              <rect x="18" y="38" width="64" height="24" rx="12" stroke="currentColor" strokeWidth="3" />
              {Array.from({ length: 8 }).map((_, tooth) => (
                <path
                  key={tooth}
                  d={`M${28 + tooth * 6} 62V72`}
                  stroke="currentColor"
                  strokeWidth="2"
                />
              ))}
            </>
          )}
          {type === 'dryer' && (
            <>
              <path d="M20 48H54L74 24V76L54 52H20Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
              <circle cx="74" cy="50" r="12" stroke="currentColor" strokeWidth="3" />
            </>
          )}
          {type === 'scissors' && (
            <>
              <circle cx="24" cy="72" r="10" stroke="currentColor" strokeWidth="3" />
              <circle cx="42" cy="72" r="10" stroke="currentColor" strokeWidth="3" />
              <path d="M33 64L78 20M33 64L78 84" stroke="currentColor" strokeWidth="3" />
            </>
          )}
          {type === 'brush' && (
            <>
              <ellipse cx="50" cy="30" rx="22" ry="10" stroke="currentColor" strokeWidth="3" />
              <path d="M28 30L42 86M72 30L58 86M42 86H58" stroke="currentColor" strokeWidth="3" />
            </>
          )}
          {type === 'nail' && (
            <>
              <rect x="38" y="34" width="24" height="48" rx="5" stroke="currentColor" strokeWidth="3" />
              <rect x="43" y="18" width="14" height="18" rx="3" stroke="currentColor" strokeWidth="3" />
            </>
          )}
          {type === 'perfume' && (
            <>
              <rect x="32" y="28" width="36" height="58" rx="10" stroke="currentColor" strokeWidth="3" />
              <rect x="42" y="14" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="3" />
              <path d="M40 54H60" stroke="currentColor" strokeWidth="2" />
            </>
          )}
        </svg>
      ))}

      <div className="relative z-10 w-full max-w-[390px]">
        <div className="mb-10 text-center">
          <h1 className="text-[3.25rem] font-bold leading-none tracking-[0.16em] text-white sm:text-[4.25rem]">
            VALORIS
          </h1>
          <div className="mt-5 flex items-center justify-center gap-3">
            <span className="h-px w-9 bg-white/20" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.42em] text-white/55">
              Art Salon
            </p>
            <span className="h-px w-9 bg-white/20" />
          </div>
        </div>

        <form onSubmit={handleSignIn} className="space-y-3">
          <label className="block">
            <span className="sr-only">Email address</span>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35" />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
                placeholder="Email address"
                className="w-full rounded-xl border border-white/[0.09] bg-white/[0.055] py-4 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-white/32 hover:border-white/15 focus:border-white/30 focus:bg-white/[0.075]"
              />
            </div>
          </label>

          <label className="block">
            <span className="sr-only">Password</span>
            <div className="relative">
              <LockKeyhole className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
                placeholder="Password"
                className="w-full rounded-xl border border-white/[0.09] bg-white/[0.055] py-4 pl-12 pr-12 text-sm text-white outline-none transition placeholder:text-white/32 hover:border-white/15 focus:border-white/30 focus:bg-white/[0.075]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/35 transition hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </label>

          {error && (
            <p role="alert" className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-4 text-sm font-bold text-[#111217] shadow-[0_16px_50px_rgba(0,0,0,0.28)] transition hover:-translate-y-0.5 hover:bg-[#f4f4f4] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </main>
  );
};

export default AuthPage;
