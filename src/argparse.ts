import { Command } from './Command';
import { CommandError, FlagMap, ArgType } from './types';

export interface ParsedCommand {
    flags: FlagMap;
    args: string[];
}

/**
 * Parse the token list (already split, including the command name at
 * index 0) into structured flags and positional arguments according to
 * the command's flag definitions.
 *
 * Flags may be written as:
 *   --flag value        (value-style, consumes `argCount` tokens)
 *   --flag=value        (equals syntax for single-argument flags)
 *   -f value            (short alias form)
 *   --boolflag          (boolean flag, consumes nothing)
 *
 * Unknown flags throw a CommandError so the sender gets a clear
 * message instead of a confusing stack trace.
 */
export function parseArguments(tokens: string[], command: Command): ParsedCommand {
    const flags: FlagMap = {};
    const args: string[] = [];
    const seen = new Set<string>();

    for (const flag of command.flags) flags[flag.name] = flag.argCount === 0 ? undefined : undefined;

    let i = 1; // skip the command name
    while (i < tokens.length) {
        const token = tokens[i];

        if (token.startsWith('--') && token.length > 2) {
            const eq = token.indexOf('=');
            const rawName = eq === -1 ? token.slice(2) : token.slice(2, eq);
            const def = command.findFlag(rawName);
            if (!def) throw new CommandError(`Unknown flag '--${rawName}'.`);

            if (def.argCount === 0) {
                flags[def.name] = true;
                seen.add(def.name);
                i++;
                continue;
            }

            const values: string[] = [];
            if (eq !== -1) {
                // --flag=value : only valid for single-arg flags.
                if (def.argCount > 1) throw new CommandError(`Flag '--${def.name}' expects ${def.argCount} values; use space-separated form.`);
                values.push(token.slice(eq + 1));
            } else {
                const remaining = tokens.length - (i + 1);
                if (remaining < def.argCount)
                    throw new CommandError(`Flag '--${def.name}' expects ${def.argCount} value(s), but only ${remaining} provided.`);
                for (let j = 1; j <= def.argCount; j++) values.push(tokens[i + j]);
            }

            flags[def.name] = values;
            seen.add(def.name);
            i += def.argCount + (eq === -1 ? 1 : 0);
            continue;
        }

        if (token.startsWith('-') && token.length > 1 && command.flags.some(f => f.aliases.includes(token.slice(1)))) {
            const def = command.findFlag(token)!;
            if (def.argCount === 0) {
                flags[def.name] = true;
                seen.add(def.name);
            } else {
                const remaining = tokens.length - (i + 1);
                if (remaining < def.argCount)
                    throw new CommandError(`Flag '-${token.slice(1)}' expects ${def.argCount} value(s), but only ${remaining} provided.`);
                const values: string[] = [];
                for (let j = 1; j <= def.argCount; j++) values.push(tokens[i + j]);
                flags[def.name] = values;
                seen.add(def.name);
                i += def.argCount;
            }
            i++;
            continue;
        }

        args.push(token);
        i++;
    }

    // Enforce required flags.
    for (const flag of command.flags) {
        if (flag.required && !seen.has(flag.name))
            throw new CommandError(`Missing required flag '--${flag.name}'.`);
    }

    return { flags, args };
}

/**
 * Validate that a command has been given an acceptable number of
 * positional arguments. Throws a CommandError otherwise.
 */
export function validateArgCount(command: Command, args: string[]): void {
    const n = args.length;
    if (n < command.minArgs || n > command.maxArgs) {
        const expected =
            command.maxArgs === Infinity
                ? `at least ${command.minArgs}`
                : command.minArgs === command.maxArgs
                ? `${command.minArgs}`
                : `between ${command.minArgs} and ${command.maxArgs}`;
        throw new CommandError(`Command '${command.name}' expects ${expected} argument(s), but got ${n}.`);
    }
}

/**
 * Coerce positional arguments to their declared types. `coercibleType`
 * is imported lazily to avoid a circular import at module load time.
 */
export function coerceArgs(rawArgs: string[], types: ArgType[]): (string | number | boolean)[] {
    return rawArgs.map((raw, idx) => {
        const t = types[idx];
        if (!t || t === 'string') return raw;
        if (t === 'boolean') {
            if (raw === 'true' || raw === '1' || raw === 'yes' || raw === 'on') return true;
            if (raw === 'false' || raw === '0' || raw === 'no' || raw === 'off') return false;
            throw new CommandError(`Argument ${idx + 1} must be a boolean (true/false), got '${raw}'.`);
        }
        if (t === 'integer') {
            if (!/^-?\d+$/.test(raw)) throw new CommandError(`Argument ${idx + 1} must be an integer, got '${raw}'.`);
            return parseInt(raw, 10);
        }
        const n = Number(raw);
        if (Number.isNaN(n)) throw new CommandError(`Argument ${idx + 1} must be a number, got '${raw}'.`);
        return n;
    });
}
