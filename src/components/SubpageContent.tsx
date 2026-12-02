"use client";
import { motion } from "framer-motion";

/** 하위 페이지 본문. 머리(SubpageHeader)가 내려올 때 아래에서 올라온다 (docs/specs/dark-mode Dec-28) */
export default function SubpageContent({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={className}>
      {children}
    </motion.div>
  );
}
