"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, MapPin, User } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import axios from "axios";
import { fetchAvailableCities, type AvailableCity } from "@/lib/api/cities";
import { setCityContext } from "@/lib/city-domain";
import { readLastSystem, SYSTEM_HOME } from "@/config/routes";
import { useAuthStore } from "@/stores/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LoginDecorations } from "@/components/auth/login-decorations";
import criancasArt from "@/assets/criancas.png";

const fieldClassName =
  "h-12 rounded-xl border border-slate-200 bg-white pl-10 text-slate-700 shadow-none placeholder:text-slate-400 focus-visible:ring-[#7C3AED]/30";

export function LoginForm() {
  const router = useRouter();
  const [registration, setRegistration] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [cities, setCities] = useState<AvailableCity[]>([]);
  const [loadingCities, setLoadingCities] = useState(true);
  const [citiesError, setCitiesError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const login = useAuthStore((state) => state.login);
  const loading = useAuthStore((state) => state.loading);
  const initialized = useAuthStore((state) => state.initialized);
  const persistUser = useAuthStore((state) => state.persistUser);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Só redireciona se a sessão for válida no backend — não confiar só no user do localStorage.
  useEffect(() => {
    if (!initialized) return;

    let cancelled = false;

    async function resumeSession() {
      const token = useAuthStore.getState().token ?? localStorage.getItem("token");
      if (!token) return;

      const ok = await persistUser();
      if (cancelled || !ok) return;
      router.replace(SYSTEM_HOME[readLastSystem()]);
    }

    void resumeSession();

    return () => {
      cancelled = true;
    };
  }, [initialized, persistUser, router]);

  useEffect(() => {
    let cancelled = false;
    const preselected = localStorage.getItem("selected_slug");
    const rememberedRegistration = localStorage.getItem("remember_registration");

    if (rememberedRegistration) {
      setRegistration(rememberedRegistration);
      setRemember(true);
    }

    async function loadCities() {
      setLoadingCities(true);
      setCitiesError(null);
      try {
        const data = await fetchAvailableCities();
        if (cancelled) return;
        setCities(data);

        if (preselected && data.some((city) => city.slug === preselected)) {
          const city = data.find((item) => item.slug === preselected)!;
          setSelectedSlug(preselected);
          setCityContext({ slug: preselected, cityId: city.id });
        } else if (data.length === 1) {
          const city = data[0];
          setSelectedSlug(city.slug);
          setCityContext({ slug: city.slug, cityId: city.id });
        } else if (data.length === 0) {
          setCitiesError("Nenhum município disponível no momento.");
        }
      } catch (error) {
        if (cancelled) return;
        if (axios.isAxiosError(error) && error.response?.status === 503) {
          setCitiesError("Serviço de municípios indisponível. Inicie o backend local ou tente novamente.");
        } else if (axios.isAxiosError(error) && !error.response) {
          setCitiesError("Backend indisponível. Inicie o afirmeplay_backend (porta 5000).");
        } else {
          setCitiesError("Não foi possível carregar os municípios.");
        }
      } finally {
        if (!cancelled) setLoadingCities(false);
      }
    }

    void loadCities();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedSlug) {
      toast.error("Selecione um município (obrigatório para professor e demais perfis).");
      return;
    }
    if (!registration.trim() || !password.trim()) {
      toast.error("Preencha usuário e senha.");
      return;
    }

    const selectedCity = cities.find((city) => city.slug === selectedSlug);
    setCityContext({
      slug: selectedSlug,
      cityId: selectedCity?.id ?? null,
    });

    const raw = registration.trim();
    const username = raw.includes("@") ? raw.split("@")[0].trim() : raw;
    const emailCompleto = raw.includes("@") ? raw : `${username}@afirmeplay.com.br`;

    try {
      try {
        await login(selectedSlug, emailCompleto, password);
      } catch (firstError: unknown) {
        const status = (firstError as { response?: { status?: number } })?.response?.status;
        if (status === 401 || status === 404) {
          await login(selectedSlug, username, password);
        } else {
          throw firstError;
        }
      }

      if (remember) {
        localStorage.setItem("remember_registration", username);
      } else {
        localStorage.removeItem("remember_registration");
      }
      toast.success("Login realizado com sucesso.");
      router.replace(SYSTEM_HOME[readLastSystem()]);
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      const data = (error as {
        response?: { data?: { erro?: string; error?: string; mensagem?: string; message?: string } };
      })?.response?.data;

      if (status === 403) {
        toast.error(
          data?.error ||
            data?.mensagem ||
            data?.message ||
            "Informe o município (X-City-Slug ou citySlug) no login."
        );
      } else {
        toast.error(
          data?.mensagem ||
            data?.message ||
            data?.erro ||
            data?.error ||
            "Falha no login. Verifique suas credenciais."
        );
      }
      setPassword("");
    }
  }

  function handleSlugChange(slug: string) {
    const city = cities.find((item) => item.slug === slug);
    setSelectedSlug(slug);
    setCityContext({
      slug,
      cityId: city?.id ?? null,
    });
  }

  function handleRegistrationChange(value: string) {
    // Permite e-mail completo (ex.: professor@email.com) ou só o usuario.
    setRegistration(value.trimStart());
  }

  if (!mounted) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-[#EAF3FF] via-[#F4F0FF] to-[#E9E0FF]">
        <Loader2 className="h-8 w-8 animate-spin text-[#1E3A8A]" />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden overflow-y-auto bg-gradient-to-br from-[#EAF3FF] via-[#F4F0FF] to-[#E9E0FF]">
      <LoginDecorations />

      <div className="relative z-10 flex min-h-dvh flex-col">
        <main className="flex flex-1 flex-col lg:flex-row">
          <section className="relative hidden w-[55%] items-center justify-center px-8 py-10 lg:flex xl:px-12">
            <h1 className="sr-only">Ler é descobrir novos mundos.</h1>
            <Image
              src={criancasArt}
              alt="Ler é descobrir novos mundos. Duas crianças lendo um livro."
              className="h-auto max-h-[min(78vh,640px)] w-full max-w-[720px] object-contain"
              priority
            />
          </section>

          <section className="flex w-full min-w-0 flex-1 flex-col items-center px-4 py-6 sm:px-6 lg:w-[45%] lg:px-10 lg:py-8">
            <div className="my-auto w-full max-w-[420px]">
              <div className="rounded-[28px] bg-white px-6 py-7 shadow-[0_18px_50px_rgba(91,70,160,0.12)] sm:px-8 sm:py-8">
                <div className="mb-5 flex justify-center">
                  <Image
                    src="/AFIRME-LER-LOGO.png"
                    alt="Afirme Ler"
                    width={883}
                    height={410}
                    className="h-auto w-[min(100%,11.5rem)] object-contain sm:w-[13rem]"
                    unoptimized
                    priority
                  />
                </div>

                <div className="mb-6 space-y-1 text-center">
                  <h2 className="text-[1.75rem] font-extrabold leading-tight text-[#1E3A8A]">Boas-vindas!</h2>
                  <p className="text-sm text-slate-500">Acesse sua conta para continuar.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-[#1E3A8A]">Município</Label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-3.5 z-10 h-4 w-4 text-slate-400" />
                      <Select
                        value={selectedSlug || undefined}
                        onValueChange={handleSlugChange}
                        disabled={loadingCities || loading || cities.length === 0}
                      >
                        <SelectTrigger className={`${fieldClassName} text-left`}>
                          <SelectValue
                            placeholder={
                              loadingCities
                                ? "Carregando..."
                                : citiesError
                                  ? "Indisponível"
                                  : "Escolha o município"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent className="z-[100]">
                          {cities.map((city) => (
                            <SelectItem key={city.id} value={city.slug}>
                              {city.state ? `${city.name} / ${city.state}` : city.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {citiesError ? <p className="text-xs text-red-600">{citiesError}</p> : null}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-[#1E3A8A]">Usuário ou e-mail</Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-3.5 z-10 h-4 w-4 text-slate-400" />
                      <Input
                        value={registration}
                        onChange={(e) => handleRegistrationChange(e.target.value)}
                        className={fieldClassName}
                        placeholder="Seu usuário ou e-mail"
                        disabled={loading}
                        autoComplete="username"
                      />
                    </div>
                    <p className="text-xs text-slate-400">O final @afirmeplay.com.br é opcional.</p>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-[#1E3A8A]">Senha</Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${fieldClassName} pr-10`}
                        placeholder="Digite sua senha"
                        disabled={loading}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={remember}
                        onCheckedChange={(checked) => setRemember(checked === true)}
                        id="remember"
                        className="border-slate-300 data-[state=checked]:border-[#7C3AED] data-[state=checked]:bg-[#7C3AED]"
                      />
                      <Label htmlFor="remember" className="text-sm font-medium text-slate-600">
                        Lembrar-me
                      </Label>
                    </div>
                    <Link href="/recuperar-senha" className="text-sm font-semibold text-[#7C3AED] hover:underline">
                      Esqueci minha senha
                    </Link>
                  </div>

                  <Button
                    className="h-12 w-full rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#8B5CF6] text-base font-bold text-white hover:opacity-95"
                    disabled={loading || loadingCities}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Entrando...
                      </>
                    ) : (
                      "Entrar"
                    )}
                  </Button>
                </form>
              </div>

              <p className="mt-5 text-center text-sm font-extrabold uppercase tracking-[0.18em] text-[#1E3A8A]">
                JESUS CRISTO É O SENHOR
              </p>
            </div>
          </section>
        </main>

        <footer className="relative z-10 px-4 pb-5 pt-1 text-center text-sm text-slate-500">
          © 2026 Afirme Educacional
        </footer>
      </div>
    </div>
  );
}
