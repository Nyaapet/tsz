import { ThemeHost } from "../theme.js";
import RcDialog, { type DialogProps } from "@rc-component/dialog";
import { useTranslation } from "../locale.js";
import { X } from "lucide-react";
import {
  createContext,
  useContext,
  useLayoutEffect,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type ReactNode
} from "react";
import { Button } from "../display/index.js";

export const OverlayLayer = createContext(990);
type ActionButtonProps = ComponentProps<typeof Button>;
type ModalFooter =
  | ReactNode
  | ((
      buttons: ReactNode,
      actions: { OkBtn: ComponentType; CancelBtn: ComponentType }
    ) => ReactNode);
type Mask = boolean | { closable?: boolean };
export interface ModalProps extends Omit<
  DialogProps,
  "visible" | "mask" | "footer" | "onClose"
> {
  open?: boolean;
  onCancel?: DialogProps["onClose"];
  onOk?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  okText?: ReactNode;
  cancelText?: ReactNode;
  okButtonProps?: ActionButtonProps;
  cancelButtonProps?: ActionButtonProps;
  confirmLoading?: boolean;
  centered?: boolean;
  mask?: Mask;
  footer?: ModalFooter;
  /** 异步打开后直接卸载时返回最初的触发器。深链无触发器时传 null。 */
  unmountFocusTarget?: HTMLElement | null;
}

const FooterActions = createContext<{
  ok: ActionButtonProps;
  cancel: ActionButtonProps;
} | null>(null);
function OkBtn() {
  const actions = useContext(FooterActions)!;
  return <Button {...actions.ok} />;
}
function CancelBtn() {
  const actions = useContext(FooterActions)!;
  return <Button {...actions.cancel} />;
}

/** 仅供提交期间需要锁定所有退出方式的确认框使用。 */
export function pendingModalProps(pending: boolean) {
  return {
    confirmLoading: pending,
    cancelButtonProps: { disabled: pending },
    closable: !pending,
    mask: { closable: !pending },
    keyboard: !pending
  } satisfies ModalProps;
}

// 直接卸载的弹层不会走 rc-dialog 的关闭动画和回焦逻辑。
// 父层的焦点管理可能先把焦点落到容器本身。若已落到具体控件，尊重该选择。
function useUnmountFocus(
  open: boolean | undefined,
  enabled: boolean,
  target?: HTMLElement | null
) {
  useLayoutEffect(() => {
    if (!open || !enabled) return;
    const trigger = target === undefined ? document.activeElement : target;
    if (!(trigger instanceof HTMLElement) || trigger === document.body) return;
    return () => {
      queueMicrotask(() => {
        if (!trigger.isConnected) return;
        const doc = trigger.ownerDocument;
        const active = doc.activeElement;
        if (
          active === doc.body ||
          (active && active === trigger.closest('[role="dialog"]'))
        ) {
          trigger.focus({ preventScroll: true });
        }
      });
    };
  }, [open, enabled, target]);
}

// 自定义容器不使用底层组件的 body 滚动锁。每一层独立管理样式，
// 关闭其中一层不会移除外层的锁，也不改写宿主原有的内联样式。
function useThemeScrollLock(
  host: HTMLElement | null | undefined,
  locked: boolean
) {
  useLayoutEffect(() => {
    if (!host || !locked) return;
    const doc = host.ownerDocument;
    const style = doc.createElement("style");
    style.textContent = "html body { overflow-y: hidden }";
    doc.head.appendChild(style);
    return () => style.remove();
  }, [host, locked]);
}

export function Modal({
  open,
  onCancel,
  onOk,
  okText,
  cancelText,
  okButtonProps,
  cancelButtonProps,
  confirmLoading,
  centered,
  mask = true,
  maskClosable,
  closable = true,
  footer,
  children,
  width = 520,
  wrapClassName,
  unmountFocusTarget,
  zIndex,
  ...props
}: ModalProps) {
  const { t } = useTranslation();
  const host = useContext(ThemeHost);
  useUnmountFocus(
    open,
    !!mask && props.focusTriggerAfterClose !== false,
    unmountFocusTarget
  );
  const parent = useContext(OverlayLayer);
  const layer = zIndex ?? parent + 10;
  useThemeScrollLock(
    host,
    !!open &&
      !!mask &&
      props.scrollLock !== false &&
      props.getContainer === undefined
  );
  if (host === null) return null;
  const actions = {
    ok: {
      type: "primary" as const,
      loading: confirmLoading,
      onClick: onOk,
      children: okText === undefined ? t("actions.confirm") : okText,
      ...okButtonProps
    },
    cancel: {
      onClick: onCancel,
      children: cancelText === undefined ? t("actions.cancel") : cancelText,
      ...cancelButtonProps
    }
  };
  const buttons = (
    <>
      <CancelBtn />
      <OkBtn />
    </>
  );
  const resolvedFooter =
    typeof footer === "function"
      ? footer(buttons, { OkBtn, CancelBtn })
      : footer === undefined
        ? buttons
        : footer;
  return (
    <OverlayLayer.Provider value={layer}>
      <RcDialog
        getContainer={host ?? undefined}
        {...props}
        scrollLock={!!mask && props.scrollLock !== false}
        prefixCls="ny-ui-modal"
        width={width}
        zIndex={layer}
        visible={open}
        onClose={onCancel}
        mask={!!mask}
        maskClosable={
          maskClosable ??
          (typeof mask === "object" ? mask.closable !== false : true)
        }
        closable={
          closable === false
            ? false
            : {
                "aria-label": t("actions.close"),
                closeIcon: <X size={16} aria-hidden="true" />,
                ...(typeof closable === "object" ? closable : {})
              }
        }
        closeIcon={<X size={16} aria-hidden="true" />}
        classNames={{
          ...props.classNames,
          wrapper: [
            props.classNames?.wrapper,
            wrapClassName,
            centered && "ny-ui-modal-centered"
          ]
            .filter(Boolean)
            .join(" ")
        }}
        footer={
          resolvedFooter && (
            <FooterActions.Provider value={actions}>
              {resolvedFooter}
            </FooterActions.Provider>
          )
        }
      >
        {children}
      </RcDialog>
    </OverlayLayer.Provider>
  );
}

type DrawerSlot =
  | "root"
  | "body"
  | "header"
  | "footer"
  | "mask"
  | "wrapper"
  | "section"
  | "title"
  | "close"
  | "extra";
export interface DrawerProps {
  open?: boolean;
  onClose?: DialogProps["onClose"];
  afterOpenChange?: (open: boolean) => void;
  placement?: "left" | "right" | "bottom" | "top";
  size?: number | string;
  /** 左右抽屉默认随内容增高。需要内部独立滚动的工作区可占满可用高度。 */
  fillHeight?: boolean;
  destroyOnHidden?: boolean;
  closable?: DialogProps["closable"];
  /** 用文字替代关闭图标，回调仍是 onClose，不隐式提交表单。 */
  closeText?: string;
  mask?: Mask;
  title?: ReactNode;
  titleNote?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  extra?: ReactNode;
  rootClassName?: string;
  className?: string;
  style?: CSSProperties;
  styles?: Partial<Record<DrawerSlot, CSSProperties>>;
  classNames?: Partial<Record<DrawerSlot, string>>;
  "aria-label"?: string;
}
// 关闭后保持表单状态及内容更新，同时允许底层浮层退出键盘事件栈。
type DrawerSlots = Record<"heading" | "footer" | "body", ReactNode>;
const DrawerContent = createContext<DrawerSlots | null>(null);
function DrawerSlotContent({ slot }: { slot: keyof DrawerSlots }) {
  return useContext(DrawerContent)?.[slot];
}

export function Drawer({
  open,
  onClose,
  afterOpenChange,
  placement = "right",
  size = 480,
  fillHeight = false,
  destroyOnHidden,
  closable = true,
  closeText,
  mask = true,
  title,
  titleNote,
  children,
  footer,
  extra,
  rootClassName,
  className,
  style,
  styles,
  classNames,
  "aria-label": label
}: DrawerProps) {
  const { t } = useTranslation();
  const host = useContext(ThemeHost);
  useUnmountFocus(open, !!mask);
  const layer = useContext(OverlayLayer) + 10;
  useThemeScrollLock(host, !!open && !!mask);
  if (host === null) return null;
  const extent = size === "large" ? 800 : size === "default" ? 480 : size;
  const horizontal = placement === "right" || placement === "left";
  const heading = title ?? label;
  const header = (
    <>
      <div className="ny-ui-drawer-heading">
        <div
          className="ny-ui-drawer-heading-main"
          title={typeof heading === "string" ? heading : undefined}
        >
          {heading}
        </div>
        {titleNote != null && (
          <span className="ny-ui-drawer-title-note">{titleNote}</span>
        )}
      </div>
      {extra && (
        <div
          className={"ny-ui-drawer-extra " + (classNames?.extra ?? "")}
          style={styles?.extra}
        >
          {extra}
        </div>
      )}
    </>
  );
  return (
    <DrawerContent.Provider value={{ heading: header, body: children, footer }}>
      <OverlayLayer.Provider value={layer}>
        <RcDialog
          getContainer={host ?? undefined}
          visible={open}
          onClose={onClose}
          afterOpenChange={afterOpenChange}
          prefixCls="ny-ui-drawer"
          zIndex={layer}
          mask={!!mask}
          maskClosable={
            typeof mask === "object" ? mask.closable !== false : !!mask
          }
          scrollLock={!!mask}
          focusTrap={!!mask}
          closable={
            closable === false
              ? false
              : {
                  "aria-label": closeText || t("actions.close"),
                  closeIcon: closeText || <X size={16} aria-hidden="true" />,
                  ...(typeof closable === "object" ? closable : {})
                }
          }
          rootClassName={[
            "ny-ui-drawer-" + placement,
            horizontal && fillHeight && "ny-ui-drawer-fill",
            !mask && "ny-ui-drawer-nonmodal",
            rootClassName,
            classNames?.root
          ]
            .filter(Boolean)
            .join(" ")}
          className={[
            "ny-ui-drawer-content-wrapper",
            className,
            classNames?.wrapper
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ ...styles?.wrapper, ...style }}
          width={horizontal ? extent : "100%"}
          height={horizontal ? undefined : extent}
          destroyOnHidden={destroyOnHidden}
          rootStyle={styles?.root}
          classNames={{
            ...classNames,
            close: [closeText && "ny-ui-drawer-close-text", classNames?.close]
              .filter(Boolean)
              .join(" "),
            container: classNames?.section,
            wrapper: undefined
          }}
          styles={{ ...styles, wrapper: undefined, container: styles?.section }}
          title={<DrawerSlotContent slot="heading" />}
          footer={footer == null ? null : <DrawerSlotContent slot="footer" />}
        >
          <DrawerSlotContent slot="body" />
        </RcDialog>
      </OverlayLayer.Provider>
    </DrawerContent.Provider>
  );
}
