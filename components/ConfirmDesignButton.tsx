"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";

import { useExperience } from "./ExperienceContext";
import { useLang } from "@/lib/i18n";
import { DEFAULT_DIY_SCALARS } from "@/lib/draft/diy-draft";

/**
 * 「确认定制」按钮 —— DIY 设计的最终节点
 * ==================================================================
 * 做什么：
 *   ① 收集当前 DIY 的全部定制数据（盘面色 / 外壳色 / 封面 / 内页 / 脊背 / 腰封 / 背面）
 *   ② 判定「到底做没做过设计」：
 *      一张图没传 + 文字全是出厂值 = 什么都没选 → 只弹 Toast，不打断
 *   ③ 数据完整 → 写进 localStorage → 弹「定制已确认！」占位弹窗
 *      （真正的 /checkout 路由还不存在，先用弹窗占位）
 *   ④ 点击后 1 秒 loading（转圈 + 禁用），防连点
 *
 * 数据从哪来：
 *   DIYStudio 早就用 updateDesign 把定制数据实时同步进全局 design 快照
 *   （ExperienceContext），这里直接读快照 —— 不再额外造一份状态。
 *   只有「外壳色 caseTint」是 DIY 的本地状态（它没进全局快照），从 props 拿。
 *
 * 一个必须说清楚的事实：
 *   盘面图 / 封面图这些是 blob: URL，**刷新页面后即失效**。
 *   所以落盘时同时记两样：
 *     · imageSlots —— 持久句柄（图片本体在草稿的 IndexedDB 里，将来 /checkout 按槽位取回）
 *     · images     —— 当次会话内的 blob URL（只在不刷新时可用）
 *
 * 文案内联在此，不改动受保护的 lib/i18n.tsx（范式同 SiteNav.tsx）。
 */

/** 已确认的定制数据落在 localStorage 的键 */
export const CONFIRM_DESIGN_STORAGE_KEY = "hallocd.confirm.design.v1";

const COPY = {
  zh: {
    label: "确认定制",
    working: "正在确认…",
    empty: "请先完成你的设计哦",
    done: "定制已确认！",
    doneSub: "定制数据已保存到本地，下一步就是结算。",
    close: "知道了",
    images: "张图",
  },
  en: {
    label: "Confirm Design",
    working: "Confirming…",
    empty: "Please finish your design first",
    done: "Design confirmed!",
    doneSub: "Your design has been saved locally. Next up: checkout.",
    close: "Got it",
    images: "images",
  },
} as const;

type ConfirmPayload = {
  version: number;
  savedAt: string;
  complete: boolean;
  /* 标量定制参数（可持久） */
  discColor: string;
  caseTint: string;
  spineText: string;
  spineFont: string;
  spineTheme: string;
  spineTextColor: string;
  showObi: boolean;
  obiText: string;
  obiFont: string;
  obiTheme: string;
  obiTextColor: string;
  /* 图片：会话内的 blob URL + 持久槽位名 */
  images: Record<string, string | null>;
  imageSlots: string[];
};

export default function ConfirmDesignButton({
  visible,
  caseTint,
}: {
  /** DIY 区段是否还在视口里 —— 滚到下面的录音 / 结账区就撤掉，别盖住结账按钮 */
  visible: boolean;
  caseTint: string;
}) {
  const { lang } = useLang();
  const copy = COPY[lang];
  const design = useExperience();

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  /* Toast 自动消失 */
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* 确认弹层：锁背景滚动 + Esc 关闭 */
  useEffect(() => {
    if (!done) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDone(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [done]);

  const onConfirm = () => {
    if (busy) return;

    const spineText = (design.spineText ?? "").trim();
    const obiText = (design.obiText ?? "").trim();

    const images: Record<string, string | null> = {
      discArt: design.discArtUrl,
      caseCover: design.caseCoverUrl,
      innerLeft: design.innerLeftUrl,
      innerRight: design.innerRightUrl,
      backCover: design.backCoverUrl,
      spineImage: design.spineImageUrl,
      obiImage: design.obiImageUrl,
    };
    const imageSlots = Object.entries(images)
      .filter(([, v]) => !!v)
      .map(([k]) => k);

    /* 「什么都没选」的判据：一张图没传，且文字全是出厂值 */
    const hasImage = imageSlots.length > 0;
    const hasCustomText =
      (!!spineText && spineText !== DEFAULT_DIY_SCALARS.spineText) ||
      (!!obiText && obiText !== DEFAULT_DIY_SCALARS.obiText);
    const complete = hasImage || hasCustomText;

    if (!complete) {
      setToast(copy.empty);
      return;
    }

    const payload: ConfirmPayload = {
      version: 1,
      savedAt: new Date().toISOString(),
      complete,
      discColor: design.discColor,
      caseTint,
      spineText,
      spineFont: design.spineFont,
      spineTheme: design.spineTheme,
      spineTextColor: design.spineTextColor,
      showObi: design.showObi,
      obiText,
      obiFont: design.obiFont,
      obiTheme: design.obiTheme,
      obiTextColor: design.obiTextColor,
      images,
      imageSlots,
    };

    /* 1 秒 loading：转圈 + 禁用，防连点 */
    setBusy(true);
    window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          CONFIRM_DESIGN_STORAGE_KEY,
          JSON.stringify(payload),
        );
      } catch {
        /* 隐私模式 / 配额满：确认流程不该因为存不下去而崩掉 */
      }
      setBusy(false);
      setDone(true);
    }, 1000);
  };

  const imageCount = Object.values(design).filter(
    (v) => typeof v === "string" && v.startsWith("blob:"),
  ).length;

  return (
    <>
      {/* ---- 悬浮确认按钮（fixed 居中底） ----
          定位用外层普通 div 做：framer-motion 的 y 会写 transform，
          会把 Tailwind 的 -translate-x-1/2 覆盖掉。 */}
      <div className="fixed bottom-7 left-1/2 z-[60] -translate-x-1/2">
        <AnimatePresence>
          {visible && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
            >
              <button
                type="button"
                onClick={onConfirm}
                disabled={busy}
                data-testid="confirm-design"
                className="flex h-[52px] items-center gap-2.5 rounded-full bg-[#E65100] pl-6 pr-7 text-[12px] font-bold uppercase tracking-[0.16em] text-white shadow-[0_18px_38px_-14px_rgba(230,81,0,0.65)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_22px_46px_-14px_rgba(230,81,0,0.72)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                ) : (
                  <Check className="h-4 w-4" strokeWidth={2.2} />
                )}
                {busy ? copy.working : copy.label}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---- Toast：还没做完就点 ---- */}
      <div className="fixed left-1/2 top-[88px] z-[80] -translate-x-1/2">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              data-testid="confirm-toast"
              className="rounded-full bg-[#1C2329] px-5 py-2.5 text-xs tracking-wide text-[#FDFBF7] shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---- 确认弹层（占位：真正的 /checkout 路由还不存在） ---- */}
      <AnimatePresence>
        {done && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-6"
          >
            <div
              className="absolute inset-0 bg-[#F8F4EC]/80 backdrop-blur-md"
              onClick={() => setDone(false)}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              data-testid="confirm-dialog"
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              transition={{ type: "spring", stiffness: 220, damping: 24 }}
              className="relative w-full max-w-sm rounded-2xl border border-[#1C2329]/10 bg-[#FDFBF7] p-8 text-center shadow-[0_30px_70px_-30px_rgba(28,35,41,0.5)]"
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E65100] text-white">
                <Check className="h-6 w-6" strokeWidth={2.4} />
              </span>
              <h3 className="mt-5 font-serif text-2xl italic text-[#1C2329]">
                {copy.done}
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-[#1C2329]/55">
                {copy.doneSub}
              </p>
              <p className="mt-4 rounded-lg bg-black/[0.03] px-3 py-2 font-mono text-[10px] text-[#1C2329]/45">
                {imageCount} {copy.images} · {CONFIRM_DESIGN_STORAGE_KEY}
              </p>
              <button
                type="button"
                onClick={() => setDone(false)}
                className="mt-5 w-full rounded-full bg-[#1C2329] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F8F4EC] transition hover:bg-[#0d1116]"
              >
                {copy.close}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
