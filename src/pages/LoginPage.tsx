import { type FormEvent, useState } from "react";

const coverImage = "/digitalSignage.jpg";
const unitekLogo = "/unitek_logo.png";

type LoginPageProps = {
  onLogin: (credentials: { email: string; password: string }) => Promise<void>;
};

function EnvelopeIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.75 6.75h14.5v10.5H4.75V6.75Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="m5.25 7.25 6.75 5 6.75-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LockClosedIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7.75 10.25h8.5v7H7.75v-7Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M9.25 10.25V8.5a2.75 2.75 0 0 1 5.5 0v1.75" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 13.25v1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function CurvedDivider() {
  const width = 320;
  const height = 1000;
  const baseX = 235;
  const amplitude = 62;
  const steps = 140;

  let path = `M ${width} 0 L ${baseX} 0 `;

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = t * height;
    const x = baseX - amplitude * Math.sin(Math.PI * t);
    path += `L ${x.toFixed(2)} ${y.toFixed(2)} `;
  }

  path += `L ${width} ${height} Z`;

  return (
    <svg
      className="h-full w-[300px] xl:w-[340px]"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={path} fill="#ffffff" />
    </svg>
  );
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Ingresa tu correo y contrasena para continuar.");
      return;
    }

    setIsSubmitting(true);

    try {
      await onLogin({
        email: email.trim(),
        password,
      });
    } catch (loginError) {
      const fallbackMessage = "No se pudo iniciar sesion. Revisa tus credenciales e intenta nuevamente.";
      const apiMessage =
        loginError instanceof Error && loginError.message
          ? loginError.message
          : fallbackMessage;
      setError(apiMessage || fallbackMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="h-screen overflow-hidden bg-white text-slate-900">
      <div className="grid h-full lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative hidden h-full overflow-hidden lg:block">
          <img
            src={coverImage}
            alt="Portada sistema de gestion"
            className="absolute inset-0 h-full w-full object-cover object-[58%_center] xl:object-[25%_center]"
          />

          <div className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/20" />

          <div className="relative flex h-full items-end px-10 pb-16 xl:px-14 xl:pb-20">
            <div className="max-w-[500px]">
              <h1 className="text-[3.2rem] font-bold leading-[0.95] text-white xl:text-[3.5rem]">
                Controla tu
                <br />
                <span className="text-sky-400">Digital Signage</span>
              </h1>

              <p className="mt-5 text-[1rem] text-white/90 xl:text-[1.05rem]">
                Publica, programa y supervisa contenido en tus pantallas.
              </p>
            </div>
          </div>
        </section>

        <section className="relative flex h-full items-center justify-center bg-white px-8 py-10 sm:px-12 lg:px-14 xl:px-20">
          <div className="pointer-events-none absolute inset-y-0 left-0 hidden -translate-x-[76%] lg:block xl:-translate-x-[79%]">
            <CurvedDivider />
          </div>

          <div className="relative z-10 w-full max-w-[530px]">
            <div className="relative mb-8 overflow-hidden rounded-[2rem] shadow-xl lg:hidden">
              <img
                src={coverImage}
                alt="Portada sistema de gestion"
                className="h-56 w-full object-cover"
              />
              <div className="absolute inset-0 bg-black/35" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <h2 className="text-3xl font-bold leading-tight text-white">
                  Controla tu
                  <br />
                  <span className="text-sky-400">Digital Signage</span>
                </h2>
              </div>
            </div>

            <img
              src={unitekLogo}
              alt="Unitek"
              className="mx-auto mb-10 h-auto w-[300px] max-w-[86%] translate-x-4 object-contain sm:w-[360px] lg:translate-x-0"
            />

            <form className="mt-12 space-y-7" onSubmit={handleSubmit}>
              <div>
                <label
                  htmlFor="email"
                  className="mb-3 block text-[0.95rem] font-semibold text-slate-800"
                >
                  Correo electronico
                </label>

                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-5 text-slate-400">
                    <EnvelopeIcon className="h-5 w-5" />
                  </span>

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@unitek.pe"
                    className="login-text-input h-[58px] w-full cursor-text rounded-[18px] border border-slate-200 bg-white pl-14 pr-5 text-[1rem] text-slate-700 caret-blue-600 outline-none transition placeholder:text-slate-400 selection:bg-blue-100 selection:text-blue-950 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-3 block text-[0.95rem] font-semibold text-slate-800"
                >
                  Contrasena
                </label>

                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-5 text-slate-400">
                    <LockClosedIcon className="h-5 w-5" />
                  </span>

                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="********"
                    className="login-text-input h-[58px] w-full cursor-text rounded-[18px] border border-slate-200 bg-white pl-14 pr-5 text-[1rem] text-slate-700 caret-blue-600 outline-none transition placeholder:text-slate-400 selection:bg-blue-100 selection:text-blue-950 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"
                  />
                </div>
              </div>

              {error ? (
                <div className="rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 h-[56px] w-full rounded-[16px] bg-blue-600 text-[1.05rem] font-semibold text-white shadow-lg shadow-blue-700/15 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? "Ingresando..." : "Iniciar sesion"}
              </button>
            </form>

            <div className="mt-14 mr-15 text-center text-sm text-slate-400">
              Digital signage CMS - Desarrollado por UNITEK INFRAESTRUCTURA Y SOLUCIONES TI S.A.C
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
