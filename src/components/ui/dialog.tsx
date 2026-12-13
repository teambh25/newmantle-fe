"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"

const Dialog = DialogPrimitive.Root

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
))
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

// 모바일에서 아래에 붙는 시트. PC는 가운데 창 그대로
const MOBILE_SHEET_CLASS = [
  "max-sm:left-0 max-sm:top-auto max-sm:bottom-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:rounded-t-2xl max-sm:overflow-y-auto",
  "max-sm:data-[state=open]:slide-in-from-bottom-full max-sm:data-[state=closed]:slide-out-to-bottom-full",
  "max-sm:data-[state=open]:slide-in-from-left-0 max-sm:data-[state=closed]:slide-out-to-left-0",
  "max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100",
].join(" ")

// 시트 모양(max-sm)일 때만 바닥 위치를 바꾼다. PC 가운데 창에 bottom을 주면 위치가 틀어진다
function useIsMobileWidth(enabled: boolean) {
  const [mobile, setMobile] = React.useState(false)
  React.useEffect(() => {
    if (!enabled) return
    const mq = window.matchMedia("(max-width: 639.98px)")
    const update = () => setMobile(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [enabled])
  return mobile
}

// 휴대폰 키보드는 화면 위에 덮여 올라와 아래에 붙은 시트를 가린다. 보이는 영역(visualViewport) 바닥에 시트를 붙인다
function useKeyboardSafeBottom(enabled: boolean) {
  const [style, setStyle] = React.useState<React.CSSProperties>()
  React.useEffect(() => {
    const vv = window.visualViewport
    if (!enabled || !vv) return
    const update = () => {
      const hidden = window.innerHeight - vv.height - vv.offsetTop
      setStyle(hidden > 0 ? { bottom: hidden, maxHeight: vv.height } : { maxHeight: vv.height })
    }
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
    }
  }, [enabled])
  return style
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** 키보드로 입력하는 창: 모바일에서 아래 시트로 띄워 키보드에 가리지 않게 한다 */
    mobileSheet?: boolean
  }
>(({ className, children, mobileSheet = false, style, onOpenAutoFocus, ...props }, ref) => {
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )
  const isMobile = useIsMobileWidth(mobileSheet)
  const sheetStyle = useKeyboardSafeBottom(mobileSheet && isMobile)
  return (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={setRefs}
      // 기본은 첫 버튼·입력칸이 아니라 창 자체에 포커스를 둔다. 저절로 뜨는 창에서 버튼에 포커스 링이 바로 보이거나
      // 모바일에서 키보드가 바로 올라오지 않게. 키보드 사용자는 Tab으로 첫 버튼에 간다
      onOpenAutoFocus={(e) => {
        onOpenAutoFocus?.(e)
        if (e.defaultPrevented) return
        e.preventDefault()
        contentRef.current?.focus()
      }}
      className={cn(
        "group/dialog fixed left-[50%] top-[50%] z-50 grid outline-none w-[calc(100%-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 break-keep border bg-background dark:bg-card dark:border-zinc-700 p-6 shadow-lg dark:shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_24px_60px_rgba(0,0,0,0.7)] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] rounded-xl",
        mobileSheet && MOBILE_SHEET_CLASS,
        className
      )}
      data-sheet={mobileSheet || undefined}
      style={sheetStyle ? { ...style, ...sheetStyle } : style}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      // 모바일 가운데 창은 버튼이 꽉 찬 폭으로 쌓여 글도 가운데가 어울린다. 시트는 입력칸과 왼쪽 끝을 맞춘다
      "flex flex-col space-y-1.5 text-center sm:text-left group-data-[sheet]/dialog:text-left",
      className
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end sm:gap-2",
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-snug tracking-tight [text-wrap:balance] px-6 sm:pl-0 group-data-[sheet]/dialog:pl-0",
      className
    )}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground [text-wrap:pretty]", className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
