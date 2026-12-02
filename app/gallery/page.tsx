import type { Metadata } from "next";
import BackButton from "@/components/BackButton";
import GalleryView from "@/components/GalleryView";

export const metadata: Metadata = {
  title: "Find Your Vibe — Hallo CD",
  description:
    "A curated shelf of moments. Browse birthday, anniversary and holiday CDs.",
};

export default function GalleryPage() {
  return (
    <main>
      {/* 左上角「返回上一页」——固定在全局导航下方 */}
      <BackButton />
      <GalleryView />
    </main>
  );
}
