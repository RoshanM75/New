import type { AnchorHTMLAttributes } from "react";
import { pageHref } from "@/lib/site";

export default function Link({
  href = "",
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const target = pageHref(href);
  return (
    <a
      {...props}
      href={target}
      onClick={(e) => {
        onClick?.(e);
        if (
          e.defaultPrevented ||
          e.button !== 0 ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.altKey ||
          props.target === "_blank" ||
          new URL(target, window.location.href).origin !==
            window.location.origin ||
          !href.startsWith("/")
        )
          return;
        e.preventDefault();
        history.pushState(null, "", target);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }}
    />
  );
}
