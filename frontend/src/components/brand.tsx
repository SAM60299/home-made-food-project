import Link from "next/link";
import { Leaf } from "lucide-react";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Nourish home">
      <span className="brand-mark" aria-hidden="true">
        <Leaf size={21} strokeWidth={1.8} />
      </span>
      <span className="brand-copy">
        <span className="brand-name">Nourish</span>
        <span className="brand-tagline">Private health workspace</span>
      </span>
    </Link>
  );
}
