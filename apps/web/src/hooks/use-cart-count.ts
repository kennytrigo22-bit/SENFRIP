"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { apiProxy } from "@/lib/api";

export function useCartCount() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    apiProxy("/cart")
      .then((cart: { items: unknown[] }) => setCount(cart.items?.length ?? 0))
      .catch(() => setCount(0));
  }, [pathname]);

  return count;
}
