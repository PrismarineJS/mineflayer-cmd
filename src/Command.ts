import { CommandHandler, PermissionCheck, Completer, ArgType } from './types';
import { CommandError } from './types';

/**
 * Definition of a single flag accepted by a command. Flags may be
 * boolean (no value) or valued (capture one or more arguments). They
 * can declare aliases so that `--h` and `--help` are equivalent.
 */
export class Flag {
    /** Canonical flag name (without the leading dashes). */
    readonly name: string;
    /** Alternative names that also map to this flag. */
    readonly aliases: string[];
    /** Number of raw arguments this flag consumes. */
    readonly argCount: number;
    /** Human readable argument placeholders, e.g. `<color>`. */
    readonly argNames: string[];
    /** Whether the flag must be present for the command to run. */
    readonly required: boolean;
    /** Short description shown in help output. */
    readonly help: string;

    constructor(
        name: string,
        argCount: number,
        argNames: string[] = [],
        help: string = '',
        aliases: string[] = [],
        required: boolean = false
    ) {
        this.name = name;
        this.argCount = Math.max(0, argCount);
        this.argNames = argNames.slice();
        while (this.argNames.length < this.argCount)
            this.argNames.push('arg' + this.argNames.length);
        this.help = help;
        this.aliases = aliases.filter(a => a !== name);
        this.required = required;
    }

    /** All names (canonical + aliases) this flag is matched against. */
    get allNames(): string[] {
        return [this.name, ...this.aliases];
    }

    /** The canonical usage fragment, e.g. `--color <color>`. */
    get usage(): string {
        let usage = `--${this.name}`;
        for (const a of this.argNames) usage += ` <${a}>`;
        if (this.aliases.length) usage += ` (aliases: ${this.aliases.map(a => '--' + a).join(', ')})`;
        if (this.required) usage += ' [required]';
        usage += ` - ${this.help}`;
        return usage;
    }
}

/**
 * A registered command. Commands support names, aliases, flags,
 * permission checks, argument count validation, subcommands and
 * tab completion.
 */
export class Command {
    readonly name: string;
    readonly aliases: string[];
    readonly handler: CommandHandler;
    readonly help: string;
    readonly usage: string;
    readonly flags: Flag[] = [];
    readonly permission?: PermissionCheck;
    /** Minimum / maximum number of positional arguments. */
    readonly minArgs: number;
    readonly maxArgs: number;
    /** Optional per-argument type hints used for validation. */
    readonly argTypes: ArgType[];
    /** Optional subcommand map keyed by subcommand name. */
    readonly subcommands: Map<string, Command> = new Map();
    /** Optional tab-completion provider for positional arguments. */
    completer?: Completer;

    constructor(opts: {
        name: string;
        aliases?: string[];
        handler: CommandHandler;
        help?: string;
        usage?: string;
        permission?: PermissionCheck;
        minArgs?: number;
        maxArgs?: number;
        argTypes?: ArgType[];
    }) {
        this.name = opts.name;
        this.aliases = (opts.aliases ?? []).filter(a => a !== opts.name);
        this.handler = opts.handler;
        this.help = opts.help ?? '';
        this.usage = opts.usage ?? opts.name;
        this.permission = opts.permission;
        this.minArgs = opts.minArgs ?? 0;
        this.maxArgs = opts.maxArgs ?? Infinity;
        this.argTypes = opts.argTypes ?? [];
    }

    /** Add a flag, returning `this` for chaining. */
    addFlag(name: string, argCount = 0, argNames: string[] = [], help = '', aliases: string[] = [], required = false): this {
        this.flags.push(new Flag(name, argCount, argNames, help, aliases, required));
        return this;
    }

    /** Register a subcommand. Subcommands take the place of the first arg. */
    addSubcommand(sub: Command): this {
        this.subcommands.set(sub.name, sub);
        for (const alias of sub.aliases) this.subcommands.set(alias, sub);
        return this;
    }

    /** Attach a tab-completion provider. */
    setCompleter(completer: Completer): this {
        this.completer = completer;
        return this;
    }

    /** All names (canonical + aliases) this command is matched against. */
    get allNames(): string[] {
        return [this.name, ...this.aliases];
    }

    /** Look up a flag definition by any of its names. */
    findFlag(token: string): Flag | undefined {
        const n = token.startsWith('--') ? token.slice(2) : token.replace(/^-/, '');
        return this.flags.find(f => f.allNames.includes(n));
    }
}

/**
 * Coerce a single raw string to the requested argument type.
 * Throws a CommandError with a friendly message on failure.
 */
export function coerceArg(raw: string, type: ArgType | undefined, index: number): string | number | boolean {
    if (!type || type === 'string') return raw;
    if (type === 'boolean') {
        if (raw === 'true' || raw === '1' || raw === 'yes' || raw === 'on') return true;
        if (raw === 'false' || raw === '0' || raw === 'no' || raw === 'off') return false;
        throw new CommandError(`Argument ${index + 1} must be a boolean (true/false), got '${raw}'.`);
    }
    if (type === 'integer') {
        if (!/^-?\d+$/.test(raw)) throw new CommandError(`Argument ${index + 1} must be an integer, got '${raw}'.`);
        return parseInt(raw, 10);
    }
    // number
    const n = Number(raw);
    if (Number.isNaN(n)) throw new CommandError(`Argument ${index + 1} must be a number, got '${raw}'.`);
    return n;
}
