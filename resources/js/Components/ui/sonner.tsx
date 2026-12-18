import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

/** Dark bar at the bottom of the page. It hides after 4 seconds. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    dir="rtl"
    position="bottom-left"
    duration={4000}
    className="toaster group"
    icons={{
      success: <CircleCheck className="h-5 w-5 text-success" />,
      error: <CircleAlert className="h-5 w-5 text-danger" />,
      warning: <TriangleAlert className="h-5 w-5 text-warning" />,
      info: <Info className="h-5 w-5 text-info" />,
    }}
    toastOptions={{
      unstyled: true,
      classNames: {
        toast:
          "flex w-full items-center gap-3 rounded-lg border border-toast-border bg-toast px-4 py-3 font-sans text-sm text-toast-foreground shadow-float sm:w-[356px]",
        description: "text-body-xs text-toast-muted",
        actionButton:
          "ms-auto shrink-0 rounded-md px-2 py-1 text-sm font-medium text-toast-muted hover:text-toast-foreground",
        cancelButton: "shrink-0 text-sm text-toast-muted",
        closeButton: "text-toast-muted",
      },
    }}
    {...props}
  />
)

export { Toaster }
