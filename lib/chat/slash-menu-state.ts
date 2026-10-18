import {
  DESK_SLASH_COMMANDS,
  type DeskSlashCommand,
} from "@/lib/desk/slash-commands";

/**
 * Query the slash menu should filter on, or `null` when the composer content
 * is not a bare command token (no space) — e.g. `/se` -> `"se"`.
 *
 * A trailing whitespace means the user already committed a command with its
 * arguments (`/plan XAUUSD`), or the menu just inserted `/cmd ` into the
 * input, so the picker stays closed.
 */
export function slashMenuQuery(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith("/") || trimmed.includes(" ")) return null;
  if (input !== input.trimEnd()) return null;
  return trimmed.slice(1).toLowerCase();
}

/**
 * Whether the picker is open. `dismissedQuery` holds the raw `trim`med input
 * the user dismissed with Escape, so the menu hides for that exact token and
 * reopens as soon as the query changes.
 */
export function shouldShowSlashMenu(
  input: string,
  dismissedQuery: string | null,
): boolean {
  const query = slashMenuQuery(input);
  if (query === null) return false;
  return dismissedQuery === null || dismissedQuery !== input.trim();
}

/** Commands matching the current query — empty when the input is not a command token. */
export function filterSlashCommands(input: string): readonly DeskSlashCommand[] {
  const query = slashMenuQuery(input);
  if (query === null) return [];
  if (!query) return DESK_SLASH_COMMANDS;

  return DESK_SLASH_COMMANDS.filter((cmd) => {
    const nameMatch = cmd.command.slice(1).toLowerCase().includes(query);
    const aliasMatch = cmd.aliases.some((a) =>
      a.replace("/", "").toLowerCase().includes(query),
    );
    const labelMatch = cmd.label.toLowerCase().includes(query);
    return nameMatch || aliasMatch || labelMatch;
  });
}
