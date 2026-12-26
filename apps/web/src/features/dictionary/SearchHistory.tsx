import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useTheme } from "@/features/theme/useTheme";
import { Button as UIAction, Theme } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import type { CSSProperties } from "react";

const historyUiStyle = {
  "--ny-fill": "rgb(var(--ch-primary))",
  "--ny-ink": "rgb(var(--ch-primary))",
  "--ny-text": "rgb(var(--ch-foreground))",
  "--ny-muted": "rgb(var(--ch-foreground-muted))",
  "--ny-surface": "rgb(var(--ch-surface))",
  "--ny-border": "rgb(var(--ch-border))"
} as CSSProperties;

export function SearchHistory({
  terms,
  onSearch
}: {
  terms: string[];
  onSearch: (term: string) => void;
}) {
  const t = useWebText(webDictionary);
  const { resolved } = useTheme();
  return (
    <Theme mode={resolved} style={historyUiStyle} className="contents">
      <div
        className="mt-5 flex flex-wrap items-center gap-2 text-sm text-foreground-muted"
        aria-label={t("webDictionary:search_history")}
      >
        {t("webDictionary:recent")}
        {terms.map((term) => (
          <UIAction
            variant="ghost"
            type="button"
            key={term}
            className="tsz-words min-h-11 max-w-full truncate !rounded-full !border-0 !bg-muted !px-3 !text-foreground !shadow-none hover:!bg-primary-muted hover:!text-primary"
            onClick={() => onSearch(term)}
          >
            {term}
          </UIAction>
        ))}
      </div>
    </Theme>
  );
}
