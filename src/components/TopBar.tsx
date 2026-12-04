import Link from "next/link";

export default function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="wrap topbar">
      <Link href="/" className="logo" aria-label="Realify home">
        REALIFY<span>.</span>
      </Link>
      <nav className="nav" aria-label="Main">
        {children}
      </nav>
    </header>
  );
}
