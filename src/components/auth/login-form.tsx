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
import logoAfirmeAlfa from "@/assets/logo-afirme-alfa.png";

const fieldClassName = `login-field placeholder:text-slate-400 focus-visible:ring-[#7C3AED]/30`;
const labelClassName = "text-sm font-semibold leading-tight text-[#1E3A8A]";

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
      <div className="flex h-dvh items-center justify-center overflow-hidden bg-gradient-to-br from-[#EAF3FF] via-[#F4F0FF] to-[#E9E0FF]">
        <Loader2 className="h-8 w-8 animate-spin text-[#1E3A8A]" />
      </div>
    );
  }

  return (
    <div className={`login-shell bg-gradient-to-br from-[#EAF3FF] via-[#F4F0FF] to-[#E9E0FF]`}>
      <LoginDecorations />

      <div className="login-frame">
        <main className="login-main">
          <section className={`relative login-art`}>
            <h1 className="sr-only">Ler é descobrir novos mundos.</h1>
            <Image
              src={criancasArt}
              alt="Ler é descobrir novos mundos. Duas crianças lendo um livro."
              className="login-art-image"
              priority
            />
          </section>

          <section className="login-panel">
            <div className="login-panel-inner">
              <div className="login-card">
                <div className="login-logo-wrap">
                  <Image
                    src={logoAfirmeAlfa}
                    alt="Afirme Alfabetização"
                    className="login-logo"
                    priority
                  />
                </div>

                <div className="login-heading">
                  <h2 className="login-title">Boas-vindas!</h2>
                  <p className="login-subtitle">Acesse sua conta para continuar.</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                  <div className="login-field-group">
                    <Label className={labelClassName}>Município</Label>
                    <div className="relative">
                      <MapPin className="login-field-icon" />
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
                    {citiesError ? <p className="text-xs leading-tight text-red-600">{citiesError}</p> : null}
                  </div>

                  <div className="login-field-group">
                    <Label className={labelClassName}>Usuário ou e-mail</Label>
                    <div className="relative">
                      <User className="login-field-icon" />
                      <Input
                        value={registration}
                        onChange={(e) => handleRegistrationChange(e.target.value)}
                        className={fieldClassName}
                        placeholder="Seu usuário ou e-mail"
                        disabled={loading}
                        autoComplete="username"
                      />
                    </div>
                    <p className={`login-hint text-xs leading-tight text-slate-400`}>
                      O final @afirmeplay.com.br é opcional.
                    </p>
                  </div>

                  <div className={`login-field-group login-span-full`}>
                    <Label className={labelClassName}>Senha</Label>
                    <div className="relative">
                      <Lock className="login-field-icon" />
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
                        className={`login-eye hover:text-slate-600`}
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  <div className={`login-span-full flex flex-wrap items-center justify-between gap-x-2 gap-y-1`}>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={remember}
                        onCheckedChange={(checked) => setRemember(checked === true)}
                        id="remember"
                        className="h-3.5 w-3.5 border-slate-300 data-[state=checked]:border-[#7C3AED] data-[state=checked]:bg-[#7C3AED] [&_svg]:h-2.5 [&_svg]:w-2.5"
                      />
                      <Label htmlFor="remember" className="text-xs font-medium text-slate-600">
                        Lembrar-me
                      </Label>
                    </div>
                    <Link href="/recuperar-senha" className="text-xs font-semibold text-[#7C3AED] hover:underline">
                      Esqueci minha senha
                    </Link>
                  </div>

                  <Button
                    className={`login-submit login-span-full w-full rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#8B5CF6] text-base font-bold text-white hover:opacity-95`}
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
            </div>
          </section>
        </main>

        <footer className="login-footer">
          <p className="login-verse">JESUS CRISTO É O SENHOR</p>
          <p className="login-credit">© 2026 Afirme Educacional</p>
        </footer>
      </div>
    </div>
  );
}
