"use client";
import Image from "next/image";
import { useState } from "react";
export function Avatar({
  item
}: {
  item: { avatar_url: string; student_name: string };
}) {
  const [broken, fail] = useState(false);
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-muted font-semibold text-primary"
    >
      {item.avatar_url && !broken ? (
        <Image
          src={item.avatar_url}
          unoptimized
          width={40}
          height={40}
          alt=""
          onError={() => fail(true)}
        />
      ) : (
        Array.from(item.student_name)[0]
      )}
    </span>
  );
}
