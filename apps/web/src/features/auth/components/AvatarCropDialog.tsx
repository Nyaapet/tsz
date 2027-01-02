"use client";
import { localText, type WebNotice, webErrorText } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webAuthProfile as webAuth } from "@/i18n/messages/auth/profile";

import { useEffect, useRef, useState } from "react";
import { AVATAR_ACCEPT } from "../avatar";
import { Button } from "@nyaapet/ui/components";
import { modalInDocument, showModal } from "@/lib/show-modal";
import {
  avatarSourceError,
  exportAvatarCrop,
  getAvatarCrop,
  type AvatarPosition
} from "../avatar-crop";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

export function AvatarCropDialog({
  file: initialFile,
  onCancel,
  onConfirm
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (file: File) => void;
}) {
  const uiText = useWebText(webAuth);
  const [file, setFile] = useState(initialFile);
  const picker = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState<AvatarPosition>({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WebNotice>("");
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    position: AvatarPosition;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current!;
    const previousOverflow = document.body.style.overflow;
    void showModal(dialog);
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const url = URL.createObjectURL(file);
    const source = new Image();
    source.onload = () => {
      if (!alive) return;
      if (
        !source.naturalWidth ||
        !source.naturalHeight ||
        source.naturalWidth > 8192 ||
        source.naturalHeight > 8192 ||
        source.naturalWidth * source.naturalHeight > 32_000_000
      ) {
        setError(
          localText(
            webAuth,
            "webAuthProfile:the_image_has_too_many_pixels_resize_it_and_try_again"
          )
        );
        return;
      }
      setImage(source);
    };
    source.onerror = () => {
      if (alive)
        setError(
          localText(
            webAuth,
            "webAuthProfile:cannot_read_this_image_choose_a_valid_jpg_png_or_webp_image"
          )
        );
    };
    source.src = url;
    return () => {
      alive = false;
      source.onload = source.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const crop = image
    ? getAvatarCrop(image.naturalWidth, image.naturalHeight, zoom, position)
    : null;

  async function confirm() {
    if (!image || !crop || busy) return;
    setBusy(true);
    setError("");
    try {
      onConfirm(await exportAvatarCrop(image, crop));
    } catch (cause) {
      setError(
        webErrorText(
          cause,
          localText(
            webAuth,
            "webAuthProfile:could_not_process_the_image_try_again"
          )
        )
      );
      setBusy(false);
    }
  }

  return modalInDocument(
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      data-centered-dialog
      aria-labelledby="avatar-crop-title"
      aria-describedby="avatar-crop-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="mx-auto mt-auto mb-0 rounded-b-none sm:my-auto sm:rounded-b-3xl max-h-[90vh] supports-[height:1dvh]:max-h-[90dvh] w-full sm:w-[calc(100%-2rem)] max-w-none sm:max-w-sm overflow-y-auto rounded-t-3xl border border-border bg-surface p-6 text-foreground shadow-float backdrop:bg-foreground/30 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="avatar-crop-title" className="text-xl font-bold tracking-tight">
          {uiText("webAuthProfile:crop_avatar")}
        </h2>
        <input
          ref={picker}
          className="hidden"
          type="file"
          accept={AVATAR_ACCEPT}
          aria-label={uiText("webAuthProfile:choose_again")}
          disabled={busy}
          onChange={(event) => {
            const next = event.target.files?.[0];
            event.target.value = "";
            if (!next || busy) return;
            const invalid = avatarSourceError(next);
            if (invalid) {
              setError(invalid);
              return;
            }
            drag.current = null;
            setImage(null);
            setError("");
            setZoom(1);
            setPosition({ x: 0, y: 0 });
            setFile(next);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => picker.current?.click()}
          className="min-h-11 text-sm font-medium text-primary hover:underline focus-visible:outline-2 disabled:opacity-50"
        >
          {uiText("webAuthProfile:choose_again")}
        </button>
      </div>
      <p
        id="avatar-crop-description"
        className="mt-2 text-sm leading-6 text-foreground-muted"
      >
        {uiText(
          "webAuthProfile:drag_the_image_or_use_the_arrow_keys_to_position_it_zoom_then_confirm_th"
        )}
      </p>
      {image && crop ? (
        <div className="my-6 flex justify-center">
          <div
            role="group"
            aria-label={uiText("webAuthProfile:adjust_avatar_position")}
            tabIndex={0}
            aria-disabled={busy}
            className="relative aspect-square w-64 max-w-full touch-none overflow-hidden rounded-full bg-white ring-4 ring-primary/15 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary cursor-grab active:cursor-grabbing"
            onPointerDown={(event) => {
              if (busy || event.button !== 0 || drag.current) return;
              event.currentTarget.focus();
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                position
              };
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (busy || !start || event.pointerId !== start.id) return;
              const width = event.currentTarget.getBoundingClientRect().width;
              const extraX = (image.naturalWidth / crop.size - 1) * width;
              const extraY = (image.naturalHeight / crop.size - 1) * width;
              setPosition({
                x: extraX
                  ? clamp(
                      start.position.x +
                        (2 * (event.clientX - start.x)) / extraX
                    )
                  : 0,
                y: extraY
                  ? clamp(
                      start.position.y +
                        (2 * (event.clientY - start.y)) / extraY
                    )
                  : 0
              });
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onKeyDown={(event) => {
              const movement: Record<string, AvatarPosition> = {
                ArrowLeft: { x: -0.1, y: 0 },
                ArrowRight: { x: 0.1, y: 0 },
                ArrowUp: { x: 0, y: -0.1 },
                ArrowDown: { x: 0, y: 0.1 }
              };
              const delta = movement[event.key];
              if (!delta || busy) return;
              event.preventDefault();
              setPosition((value) => ({
                x: clamp(value.x + delta.x),
                y: clamp(value.y + delta.y)
              }));
            }}
          >
            {/* 本地原图与 Canvas 共用浏览器解码结果，保留照片方向。 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt={uiText("webAuthProfile:circular_avatar_preview")}
              draggable={false}
              className="pointer-events-none absolute select-none max-w-none"
              style={{
                width: `${(image.naturalWidth / crop.size) * 100}%`,
                height: `${(image.naturalHeight / crop.size) * 100}%`,
                left: `${(-crop.x / crop.size) * 100}%`,
                top: `${(-crop.y / crop.size) * 100}%`
              }}
            />
          </div>
        </div>
      ) : !error ? (
        <p
          role="status"
          className="my-6 text-center text-sm text-foreground-muted"
        >
          {uiText("webAuthProfile:reading_image")}
        </p>
      ) : null}
      <label
        htmlFor="avatar-crop-zoom"
        className="flex items-center justify-between text-sm font-medium"
      >
        {uiText("webAuthProfile:zoom")}{" "}
        <span className="text-foreground-muted">{Math.round(zoom * 100)}%</span>
      </label>
      <input
        id="avatar-crop-zoom"
        type="range"
        min={1}
        max={3}
        step={0.01}
        value={zoom}
        disabled={!image || busy}
        onChange={(event) => {
          drag.current = null;
          setZoom(Number(event.target.value));
        }}
        className="mt-2 min-h-11 w-full accent-primary"
      />
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {uiText(error)}
        </p>
      )}
      <div className="mt-5 flex gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-12 flex-1"
          disabled={busy}
          onClick={onCancel}
        >
          {uiText("webAuthProfile:cancel")}
        </Button>
        <Button
          type="button"
          className="min-h-12 flex-1"
          disabled={!image || busy}
          onClick={() => void confirm()}
        >
          {busy
            ? uiText("webAuthProfile:processing")
            : uiText("webAuthProfile:confirm_and_upload")}
        </Button>
      </div>
    </dialog>
  );
}
