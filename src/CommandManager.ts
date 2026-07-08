import { Bot } from 'mineflayer';
import { Command } from './Command';
import { tokenize } from './Tokenizer';
import { parseArguments, validateArgCount, coerceArgs } from './argparse';
import {
    CommandHandler,
    Logger,
    Sender,
    CommandContext,
    Suggestion,
    CommandError,
    PermissionCheck
} from './types';

export const CONSOLE_SENDER = '[CONSOLE]';

/**
 * Central registry for commands. Supports:
 *  - command aliases and resolution by any name
 *  - permission checks (with friendly denial messages)
 *  - subcommands dispatched on the first positional argument
 *  - argument count + type validation
 *  - robust error reporting back to the sender
 *  - tab-completion / suggestion generation
 */
export class CommandManager {
    /** All registered commands, keyed by their canonical name. */
    readonly commands: Map<string, Command> = new Map();
    /** Reverse lookup from any alias/name to the canonical command. */
    private readonly byName: Map<string, Command> = new Map();
    /** Reference to the owning bot. */
    readonly bot: Bot;
    /** How replies are delivered to the sender. */
    log: Logger;

    constructor(bot: Bot) {
        this.bot = bot;
        this.log = (sender, message, _level) => {
            if (sender === CONSOLE_SENDER) console.log(message);
            else this.bot.chat(message);
        };
    }

    /**
     * Register a command. Accepts either a pre-built `Command` instance
     * or a plain options object for convenience.
     */
    registerCommand(cmd: Command): Command;
    registerCommand(opts: {
        name: string;
        aliases?: string[];
        handler: CommandHandler;
        help?: string;
        usage?: string;
        permission?: PermissionCheck;
        minArgs?: number;
        maxArgs?: number;
        argTypes?: import('./types').ArgType[];
    }): Command;
    registerCommand(input: Command | object): Command {
        const command = input instanceof Command ? input : new Command(input as any);
        if (this.commands.has(command.name))
            throw new Error(`Command '${command.name}' is already registered.`);
        this.commands.set(command.name, command);
        for (const name of command.allNames) this.byName.set(name.toLowerCase(), command);

        if (!command.help || command.usage === command.name)
            console.warn(`[mineflayer-cmd] Command '${command.name}' is missing help/usage text. This is not recommended.`);

        return command;
    }

    /** Remove a command (and its aliases) from the registry. */
    unregisterCommand(name: string): boolean {
        const cmd = this.resolve(name);
        if (!cmd) return false;
        this.commands.delete(cmd.name);
        for (const n of cmd.allNames) this.byName.delete(n.toLowerCase());
        return true;
    }

    /** Register multiple commands at once. */
    registerCommands(...cmds: (Command | object)[]): Command[] {
        return cmds.map(c => this.registerCommand(c as any));
    }

    /** Resolve a command by any of its names (case-insensitive). */
    resolve(name: string): Command | undefined {
        return this.byName.get(name.toLowerCase());
    }

    /**
     * Check whether a sender passes the command's permission check.
     * Returns `true` if allowed, or a denial message string otherwise.
     */
    private checkPermission(command: Command, sender: Sender): true | string {
        if (!command.permission) return true;
        const result = command.permission(sender, this.bot);
        if (typeof result === 'string') return result;
        return result ? true : 'You do not have permission to use this command.';
    }

    /**
     * Dispatch a raw command line to the matching command. Errors are
     * caught and reported to the sender via the logger; the returned
     * promise never rejects so callers do not need to wrap in try/catch.
     */
    async run(sender: Sender, raw: string): Promise<void> {
        const line = raw.trim();
        if (!line) return;

        const tokens = tokenize(line);
        if (tokens.length === 0) return;

        const command = this.resolve(tokens[0]);
        if (!command) {
            this.log(sender, `Unknown command '${tokens[0]}'. Try 'help' for a list.`, 'error');
            return;
        }

        try {
            // Permission check on the top-level command.
            const perm = this.checkPermission(command, sender);
            if (perm !== true) {
                this.log(sender, perm, 'error');
                return;
            }

            // Resolve subcommand, if the first argument matches one.
            let resolved = command;
            let subDispatch = false;
            if (command.subcommands.size > 0 && tokens.length > 1) {
                const sub = command.subcommands.get(tokens[1].toLowerCase());
                if (sub) {
                    resolved = sub;
                    subDispatch = true;
                }
            }

            const parseTokens = subDispatch ? tokens.slice(1) : tokens;
            const { flags, args } = parseArguments(parseTokens, resolved);

            validateArgCount(resolved, args);
            coerceArgs(args, resolved.argTypes); // validates; result not needed here

            const ctx: CommandContext = {
                manager: this,
                bot: this.bot,
                sender,
                raw: line,
                command: resolved,
                flags,
                args,
                reply: (message, level = 'info') => this.log(sender, message, level)
            };

            await resolved.handler(ctx);
        } catch (err) {
            if (err instanceof CommandError) {
                this.log(sender, err.message, 'error');
            } else {
                const msg = err instanceof Error ? err.message : String(err);
                this.log(sender, `Error running '${tokens[0]}': ${msg}`, 'error');
                console.error(`[mineflayer-cmd] Uncaught error in command '${tokens[0]}':`, err);
            }
        }
    }

    /**
     * Generate tab-completion suggestions for a partial command line.
     * Returns an array of suggestions for the last token, or command
     * names when no command has been typed yet.
     */
    async complete(sender: Sender, partial: string): Promise<Suggestion[]> {
        const trimmed = partial.trimStart();
        const tokens = tokenize(trimmed);
        const endsWithSpace = /\s$/.test(partial);

        // No command yet: suggest command names.
        if (tokens.length === 0 || (tokens.length === 1 && !endsWithSpace)) {
            const prefix = tokens[0] ?? '';
            const cmds = [...this.commands.values()];
            return cmds
                .filter(c => this.checkPermission(c, sender) === true)
                .filter(c => c.name.startsWith(prefix.toLowerCase()))
                .map(c => ({ text: c.name, description: c.help }));
        }

        const command = this.resolve(tokens[0]);
        if (!command) return [];

        // Completing a flag name.
        const last = tokens[tokens.length - 1] ?? '';
        if (last.startsWith('--') || (last.startsWith('-') && last.length === 1)) {
            const prefix = last.replace(/^-+/, '');
            return command.flags
                .filter(f => f.allNames.some(n => n.startsWith(prefix.toLowerCase())))
                .map(f => ({ text: `--${f.name}`, description: f.help }));
        }

        // Otherwise delegate to the command's completer, if any.
        if (command.completer) {
            const argPartial = endsWithSpace ? '' : (tokens[tokens.length - 1] ?? '');
            const { flags, args } = parseArguments(tokens, command);
            const ctx: CommandContext = {
                manager: this,
                bot: this.bot,
                sender,
                raw: trimmed,
                command,
                flags,
                args,
                reply: (message, level = 'info') => this.log(sender, message, level)
            };
            return await command.completer(argPartial, ctx);
        }

        return [];
    }

    /** Replace the reply/logger function. */
    setLogger(logger: Logger): void {
        this.log = logger;
    }

    /** List of all canonical command names. */
    get commandNames(): string[] {
        return [...this.commands.keys()];
    }
}
