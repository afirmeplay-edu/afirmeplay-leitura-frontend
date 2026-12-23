import { Nunito } from "next/font/google";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${nunito.className} min-h-dvh`}>{children}</div>;
}
