import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";

export function SearchHistory({
  terms,
  onSearch
}: {
  terms: string[];
  onSearch: (term: string) => void;
}) {
  const t = useWebText(webDictionary);
  return (
    <div
      className="mt-5 flex flex-wrap items-center gap-2 text-sm text-foreground-muted"
      aria-label={t("webDictionary:search_history")}
    >
      {t("webDictionary:recent")}
      {terms.map((term) => (
        <button
          type="button"
          key={term}
          className="tsz-words min-h-11 max-w-full truncate rounded-full bg-muted px-3 text-foreground hover:bg-primary-muted hover:text-primary"
          onClick={() => onSearch(term)}
        >
          {term}
        </button>
      ))}
    </div>
  );
}
