import { useEffect, useId, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import {
  AdaptiveDialogBody,
  AdaptiveDialogContent,
  AdaptiveDialogDescription,
  AdaptiveDialogFooter,
  AdaptiveDialogHeader,
  AdaptiveDialogTitle,
} from "@/components/ui/adaptive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SupportPageLink } from "@/components/SupportPageLink";
import { BRACK_WEB_ORIGIN, isTrustedBrackWebUrl } from "@/services/platform";
import type { Post } from "@/hooks/usePosts";
import "./post-report.css";

function postConcernUrl(post: Pick<Post, "id" | "share_url">) {
  const pathname = `/posts/${encodeURIComponent(post.id)}`;
  if (post.share_url) {
    try {
      const url = new URL(post.share_url);
      if (isTrustedBrackWebUrl(url) && url.pathname === pathname)
        return url.href;
    } catch {
      /* An absent or invalid share URL uses the public post destination. */
    }
  }
  return `${BRACK_WEB_ORIGIN}${pathname}`;
}

/** A concern is sent only through Support; opening/copying never submits a report. */
export function PostReportDialog({
  post,
  onClose,
  returnFocusRef,
}: {
  post: Post;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const fieldId = useId();
  const [url] = useState(() => postConcernUrl(post));
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<{ message: string } | null>(null);
  const alive = useRef(true),
    busy = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const link = useRef<HTMLInputElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (error && alive.current) {
      link.current?.focus();
      link.current?.select();
    }
  }, [error]);
  const copy = async () => {
    if (busy.current || !alive.current) return;
    busy.current = true;
    setPending(true);
    setCopied(false);
    setError(null);
    try {
      if (!navigator.clipboard?.writeText) throw Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      if (alive.current) setCopied(true);
    } catch {
      if (alive.current) {
        setError({
          message:
            "The link couldn't be copied. Select the link and copy it with your device's copy action.",
        });
      }
    } finally {
      busy.current = false;
      if (alive.current) setPending(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AdaptiveDialogContent
        size="compact"
        openHaptic={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (returnFocusRef.current?.isConnected) {
            event.preventDefault();
            returnFocusRef.current.focus();
          }
        }}
      >
        <AdaptiveDialogHeader>
          <AdaptiveDialogTitle ref={title} tabIndex={-1}>
            Report a concern
          </AdaptiveDialogTitle>
          <AdaptiveDialogDescription>
            Use support to send a concern about this post. Opening this screen
            or copying its link doesn't send a report.
          </AdaptiveDialogDescription>
        </AdaptiveDialogHeader>
        <AdaptiveDialogBody className="space-y-4">
          <p className="font-serif break-words">{post.title}</p>
          <p>
            On the support page, choose Privacy &amp; safety and include this
            post link with your concern.
          </p>
          <div className="space-y-2">
            <Label htmlFor={fieldId}>Post link</Label>
            <Input
              ref={link}
              id={fieldId}
              value={url}
              readOnly
              aria-describedby={error ? `${fieldId}-copy-error` : undefined}
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
          {error && (
            <p id={`${fieldId}-copy-error`} role="alert">
              {error.message}
            </p>
          )}
          <p role="status" aria-atomic="true">
            {pending ? "Copying link..." : copied ? "Post link copied." : ""}
          </p>
        </AdaptiveDialogBody>
        <AdaptiveDialogFooter className="post-report-actions">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onClose}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            aria-describedby={error ? `${fieldId}-copy-error` : undefined}
            onClick={() => void copy()}
          >
            {pending ? "Copying..." : "Copy post link"}
          </Button>
          <SupportPageLink
            section="contact"
            target="_blank"
            rel="noopener noreferrer"
            aria-describedby={`${fieldId}-support-hint`}
            className="post-report-support"
          >
            Contact support
          </SupportPageLink>
          <span id={`${fieldId}-support-hint`} className="sr-only">
            Opens the support page; it may open in another tab or app.
          </span>
        </AdaptiveDialogFooter>
      </AdaptiveDialogContent>
    </Dialog>
  );
}
