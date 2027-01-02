"use client";
import { useWebText } from "@/i18n/client";
import { webAuthAccess } from "@/i18n/messages/auth/access";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef } from "react";
import styles from "./AuthShell.module.css";

gsap.registerPlugin(useGSAP);

export function AuthBranding() {
  const uiText = useWebText(webAuthAccess);
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const curvePathRef = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return;
      }
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });
        timeline
          .fromTo(
            titleRef.current,
            { y: 10 },
            {
              y: 0,
              duration: 0.42,
              immediateRender: false,
              clearProps: "transform"
            }
          )
          .fromTo(
            bookRef.current,
            { y: 12, rotation: -6 },
            {
              y: 0,
              rotation: -4,
              duration: 0.58,
              immediateRender: false,
              clearProps: "transform"
            },
            "-=0.24"
          );
        if (curvePathRef.current) {
          gsap.fromTo(
            curvePathRef.current,
            { strokeDashoffset: 920 },
            {
              strokeDashoffset: 0,
              duration: 1.25,
              delay: 0.14,
              ease: "power2.out",
              immediateRender: false
            }
          );
        }
      });
      return () => media.revert();
    },
    { scope: rootRef }
  );

  return (
    <div className={styles.branding} ref={rootRef}>
      <h1 className={styles.brandTitle} ref={titleRef}>
        {uiText("webAuthAccess:remember_what")}
        <br />
        <span>{uiText("webAuthAccess:you_have_learnt")}</span>
      </h1>
      <svg
        className={styles.memoryCurve}
        viewBox="0 0 560 260"
        aria-hidden="true"
      >
        <path
          className={styles.memoryCurveGhost}
          d="M12 48 C92 74 102 158 182 178 S290 200 366 216 S472 232 548 242"
        />
        <path
          ref={curvePathRef}
          className={styles.memoryCurvePath}
          d="M12 48 C44 162 84 168 116 196 L116 72 C150 148 184 164 222 180 L222 94 C262 146 306 154 356 162 L356 112 C410 140 476 146 548 148"
        />
        {[12, 116, 222, 356, 548].map((x, index) => (
          <circle
            className={styles.memoryCurveNode}
            key={x}
            cx={x}
            cy={[48, 72, 94, 112, 148][index]}
            r="6"
          />
        ))}
      </svg>
      <div className={styles.wordCard} ref={bookRef} aria-hidden="true">
        <div className={styles.wordCardTopline}>
          <span>词条记录</span>
        </div>
        <div className={styles.wordCardWord}>
          {uiText("webAuthAccess:memory_word")}
        </div>
        <div className={styles.wordCardPhonetic}>
          {uiText("webAuthAccess:memory_phonetic")}
        </div>
        <div className={styles.wordCardRule} />
        <div className={styles.wordCardDefinition}>
          <strong>{uiText("webAuthAccess:memory_part_of_speech")}</strong>
          <span>{uiText("webAuthAccess:memory_definition")}</span>
        </div>
        <div className={styles.wordCardBookmark} />
      </div>
    </div>
  );
}
