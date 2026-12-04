import Link from "next/link";
import { Wordmark } from "@/components/Brand";

export default function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="wrap topbar">
      <Link href="/" className="logo" aria-label="Realify home">
        <Wordmark />
      </Link>
      <nav className="nav" aria-label="Main">
        {children}
      </nav>
    </header>
  );
}
