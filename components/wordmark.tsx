import { IS_DEFAULT_SITE, SITE_NAME } from "@/lib/gallery-site.mjs";

export function Wordmark() {
  return (
    <a className="wordmark" href="/">
      {IS_DEFAULT_SITE ? (
        <img src="/brand/logo.svg" alt={SITE_NAME} width={146} height={32} />
      ) : (
        <>
          <span className="dot" aria-hidden="true" />
          <span>{SITE_NAME}</span>
        </>
      )}
    </a>
  );
}
