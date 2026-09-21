"use client";

import { useEffect } from "react";

/**
 * Kasa SSS §4.5: "Çapa ile gelindiğinde o soru açık başlar."
 * Yalnızca `#soru-...` çapasına bakar; başka öğeye dokunmaz. JavaScript
 * kapalıysa soru yine çapaya kayar, yalnızca kapalı kalır.
 */
export function FaqHashOpener() {
  useEffect(() => {
    function openTarget() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id.startsWith("soru-")) return;
      const el = document.getElementById(id);
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    }
    openTarget();
    window.addEventListener("hashchange", openTarget);
    return () => window.removeEventListener("hashchange", openTarget);
  }, []);

  return null;
}
