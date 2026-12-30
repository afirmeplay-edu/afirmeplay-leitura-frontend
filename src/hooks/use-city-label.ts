"use client";

import { useEffect, useState } from "react";
import { fetchAvailableCities } from "@/lib/api/cities";
import { useAuthStore } from "@/stores/auth-store";

export function useCityLabel() {
  const selectedSlug = useAuthStore((state) => state.selectedSlug);
  const userSlug = useAuthStore((state) => state.user?.city_slug);
  const slug = selectedSlug || userSlug || null;
  const [label, setLabel] = useState(slug || "Município");

  useEffect(() => {
    if (!slug) {
      setLabel("Município");
      return;
    }

    let cancelled = false;
    setLabel(slug);

    void fetchAvailableCities()
      .then((cities) => {
        if (cancelled) return;
        const city = cities.find((item) => item.slug === slug);
        if (city) {
          setLabel(city.state ? `${city.name} / ${city.state}` : city.name);
        }
      })
      .catch(() => {
        /* mantém o slug */
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  return label;
}
