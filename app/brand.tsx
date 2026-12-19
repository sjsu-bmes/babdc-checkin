import Link from "next/link";

// Same wordmark as the conference website's header.
export function Brand() {
  return (
    <Link href="/" className="brand">
      <img src="/logo.webp" alt="" width={256} height={287} />
      <span>
        BABDC <span>2027</span>
      </span>
    </Link>
  );
}
