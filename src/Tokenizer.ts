/**
 * Tokenize a raw command line into discrete tokens, honoring single
 * and double quotes as well as backslash escapes. Quotes are stripped
 * and escaped characters are kept. This allows command arguments to
 * contain whitespace and special characters.
 *
 *   tokenize(`say "hello world" --color red`)
 *     => ['say', 'hello world', '--color', 'red']
 */
export function tokenize(input: string): string[] {
    const tokens: string[] = [];
    let current = '';
    let hasContent = false;
    let quote: '"' | "'" | null = null;

    const flush = () => {
        if (hasContent) tokens.push(current);
        current = '';
        hasContent = false;
    };

    for (let i = 0; i < input.length; i++) {
        const ch = input[i];

        if (quote) {
            if (ch === '\\' && quote === '"' && i + 1 < input.length) {
                // Only double quotes support escaping, like a shell.
                current += input[++i];
                hasContent = true;
            } else if (ch === quote) {
                quote = null;
            } else {
                current += ch;
                hasContent = true;
            }
            continue;
        }

        if (ch === '"' || ch === "'") {
            quote = ch;
            hasContent = true; // opening quote counts as content
            continue;
        }

        if (/\s/.test(ch)) {
            if (hasContent) flush();
            continue;
        }

        current += ch;
        hasContent = true;
    }

    if (quote) {
        // Unterminated quote: keep whatever we have as a literal token.
        hasContent = true;
    }

    flush();
    return tokens;
}

/**
 * Split a command line around the first whitespace boundary, returning
 * the leading word (command / subcommand) and the rest. Useful for
 * lightweight command dispatch without full tokenization.
 */
export function splitFirst(input: string): [string, string] {
    const trimmed = input.trimStart();
    const m = trimmed.match(/^(\S+)\s*([\s\S]*)$/);
    if (!m) return [trimmed, ''];
    return [m[1], m[2]];
}
