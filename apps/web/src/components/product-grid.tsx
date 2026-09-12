"use client";

import { motion } from "framer-motion";
import { ProductCard, type ProductCardArticle } from "@/components/product-card";

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

export function ProductGrid({ articles }: { articles: ProductCardArticle[] }) {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {articles.map((article) => (
        <ProductCard key={article.id} article={article} />
      ))}
    </motion.div>
  );
}
