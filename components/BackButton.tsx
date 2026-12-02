"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { CSSProperties } from "react";

import { useLang } from "@/lib/i18n";

/**
 * 「返回上一页」按钮
 * ==================================================================
 * 位置与层级：
 *   · 固定在视口左上角，落在全局导航（SiteNav，h=60px / z-50）**下方**，
 *     不与品牌 logo 抢位（导航层更高，视觉上仍是「第二层」）
 *   · z-40 < SiteNav 的 z-50 —— 滚动时导航始终盖在上面，按钮只压内容
 *   · left 与正文栏对齐（px-6 / sm:px-10），和首屏标题左边缘对齐
 *
 * 行为：
 *   · 主路径 = router.back()，真正退回浏览器历史里的上一页
 *   · 兜底：直接输入 URL 打开（history.length === 1）时 back() 是死按钮，
 *     改为回首页 —— 宁可跳首页，也不要一个点了没反应的按钮
 *   · **onBack**：给「没有换路由」的场景用（目前是画廊里的 CD 详情弹层）。
 *     弹层打开时历史栈没变，router.back() 会把用户直接带离画廊页 —— 那是错的。
 *     所以弹层里传 onBack = 关掉弹层，语义是「回到刚才那张 CD 列表」。
 *
 * 文案内联在此，不改动受保护的 lib/i18n.tsx（范式同 SiteNav.tsx）。
 */

const COPY = {
  zh: { label: "返回", aria: "返回上一页" },
  en: { label: "BACK", aria: "Go back" },
} as const;

export default function BackButton({
  className = "",
  onBack: onBackOverride,
  style,
}: {
  className?: string;
  onBack?: () => void;
  style?: CSSProperties;
}) {
  const router = useRouter();
  const { lang } = useLang();
  const copy = COPY[lang];

  const handleBack = () => {
    if (onBackOverride) {
      onBackOverride();
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      data-testid="back-button"
      aria-label={copy.aria}
      title={copy.aria}
      style={style}
      className={`group fixed left-6 top-[60px] z-40 inline-flex items-center gap-1.5 rounded-full bg-[#F8F4EC]/90 px-2.5 py-[6px] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1C2329]/45 transition-colors duration-300 hover:text-[#1C2329] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1C2329]/35 sm:left-10 ${className}`}
    >
      <ArrowLeft
        aria-hidden
        className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-0.5"
        strokeWidth={1.6}
      />
      {copy.label}
    </button>
  );
}
