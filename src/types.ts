import { Bot } from 'mineflayer';
import type { CommandManager } from './CommandManager';
import type { Command } from './Command';

/**
 * Identifier of the entity that triggered a command.
 * For console input this is the constant `[CONSOLE]`.
 * For in-game chat this is the player's username.
 */
export type Sender = string;

/**
 * Severity levels used when replying to a sender.
 */
export type ReplyLevel = 'info' | 'warn' | 'error';

/**
 * A single parsed flag value. For boolean flags the value is `true`
 * when the flag is present, otherwise `undefined`. For valued flags
 * this is the array of raw string arguments captured after the flag.
 */
export type FlagValue = true | string[] | undefined;

/**
 * Map of flag names (and their aliases) to their parsed values.
 */
export type FlagMap = Record<string, FlagValue>;

/**
 * The context object passed to every command handler. It exposes the
 * manager, the sender, the raw command line and helper methods so that
 * handlers never need a reference to the bot directly.
 */
export interface CommandContext {
    /** The command manager that owns this command. */
    readonly manager: CommandManager;
    /** Reference to the underlying Mineflayer bot. */
    readonly bot: Bot;
    /** Who triggered the command (username or `[CONSOLE]`). */
    readonly sender: Sender;
    /** The raw command line as it was received. */
    readonly raw: string;
    /** The command that matched. */
    readonly command: Command;
    /** Parsed flags keyed by canonical flag name. */
    readonly flags: FlagMap;
    /** Positional arguments left after flags are removed. */
    readonly args: string[];

    /**
     * Send a reply to the sender. Console senders print to stdout,
     * in-game senders receive the message via chat.
     */
    reply(message: string, level?: ReplyLevel): void;
}

/**
 * A command handler. May be synchronous or asynchronous. Returning a
 * rejected promise (or throwing) will be reported back to the sender.
 */
export type CommandHandler = (ctx: CommandContext) => void | Promise<void>;

/**
 * Function used to log / reply to a sender.
 */
export type Logger = (sender: Sender, message: string, level: ReplyLevel) => void;

/**
 * A permission check. Receives the sender and returns whether the
 * sender is allowed to run the command. Returning a string is treated
 * as "denied" with that message shown to the sender.
 */
export type PermissionCheck = (sender: Sender, bot: Bot) => boolean | string;

/**
 * Suggestion returned by an autocompleter.
 */
export interface Suggestion {
    text: string;
    description?: string;
}

/**
 * A function that produces tab-completion suggestions for the given
 * partial argument.
 */
export type Completer = (partial: string, ctx: CommandContext) => Suggestion[] | Promise<Suggestion[]>;

/**
 * Data type hints used to coerce and validate raw string arguments.
 */
export type ArgType = 'string' | 'number' | 'integer' | 'boolean';

/**
 * Error thrown when argument parsing fails. Carries a friendly message
 * that is safe to show to the command sender.
 */
export class CommandError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CommandError';
    }
}
