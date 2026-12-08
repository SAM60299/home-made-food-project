import Link from "next/link";

export function Brand({ href = "/home" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Home Made Food home">
      <span className="brand-mark brand-mark-solid" aria-hidden="true">
        H
      </span>
      <span className="brand-copy">
        <span className="brand-name">Home Made Food</span>
        <span className="brand-tagline">Health &amp; meal workspace</span>
      </span>
    </Link>
  );
}
