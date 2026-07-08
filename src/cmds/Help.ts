import { Command } from '../Command';
import { CommandManager } from '../CommandManager';
import { CommandContext } from '../types';

/**
 * Register the built-in `help` command. It lists every command (or the
 * details of a single command / subcommand) including aliases, flags,
 * permissions and usage.
 */
export default function registerHelp(cmdManager: CommandManager): void {
    cmdManager.registerCommand({
        name: 'help',
        aliases: ['?', 'h'],
        usage: 'help [command]',
        help: 'Shows help for all commands or a specific one.',
        minArgs: 0,
        maxArgs: 1,
        handler: async (ctx: CommandContext) => {
            const log = (msg: string) => ctx.reply(msg);

            const showCommand = (cmd: Command, prefix = '') => {
                const names = [cmd.name, ...cmd.aliases].map(n => prefix + n).join(', ');
                log(`${names} - ${cmd.help}`);
                log(`  Usage: ${prefix}${cmd.usage}`);
                if (cmd.minArgs > 0 || cmd.maxArgs < Infinity) {
                    const range =
                        cmd.maxArgs === Infinity
                            ? `at least ${cmd.minArgs}`
                            : cmd.minArgs === cmd.maxArgs
                            ? `${cmd.minArgs}`
                            : `${cmd.minArgs}-${cmd.maxArgs}`;
                    log(`  Arguments: ${range}`);
                }
                if (cmd.permission) log('  Permission: required');
                if (cmd.flags.length > 0) {
                    log('  Flags:');
                    for (const flag of cmd.flags) log(`    ${flag.usage}`);
                }
                if (cmd.subcommands.size > 0) {
                    log('  Subcommands:');
                    for (const sub of cmd.subcommands.values())
                        if (sub.name === cmd.subcommands.get(sub.name)!.name)
                            log(`    ${sub.name} - ${sub.help}`);
                }
            };

            if (ctx.args.length === 0) {
                log('Available commands:');
                for (const cmd of cmdManager.commands.values()) showCommand(cmd);
                log("Type 'help <command>' for more details.");
                return;
            }

            const target = cmdManager.resolve(ctx.args[0]);
            if (!target) {
                log(`Command '${ctx.args[0]}' not found.`);
                return;
            }
            showCommand(target);
        }
    });
}
