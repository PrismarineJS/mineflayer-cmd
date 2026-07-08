import { Bot } from 'mineflayer';
import { CommandManager } from './CommandManager';
import { startConsoleInput } from './ConsoleInput';
import registerHelp from './cmds/Help';

export interface PluginOptions {
    /** Enable reading commands from stdin. */
    allowConsoleInput?: boolean;
    /** Enable tab-completion in the console reader. */
    consoleAutocomplete?: boolean;
    /** Optional custom reply/logger function. */
    logger?: import('./types').Logger;
}

/**
 * Mineflayer plugin entry point. Load with `bot.loadPlugin(plugin)`.
 *
 * Optional configuration can be passed by setting properties on the
 * `plugin` function before loading it:
 *
 *   const cmd = require('mineflayer-cmd').plugin;
 *   cmd.allowConsoleInput = true;
 *   cmd.consoleAutocomplete = true;
 *   bot.loadPlugin(cmd);
 */
export function plugin(bot: Bot): void {
    const manager = new CommandManager(bot);

    // @ts-ignore
    if (typeof plugin.logger === 'function') manager.setLogger(plugin.logger);

    // @ts-ignore
    if (plugin.allowConsoleInput) {
        // @ts-ignore
        startConsoleInput(bot, { autocomplete: !!plugin.consoleAutocomplete });
    }

    // Expose on the bot instance.
    // @ts-ignore
    bot.cmd = manager;

    // Register built-in commands and announce readiness.
    setImmediate(() => {
        registerHelp(manager);
        // @ts-ignore
        bot.emit('cmd_ready');
    });
}

// Default configuration (overridable before loadPlugin).
// @ts-ignore
plugin.allowConsoleInput = false;
// @ts-ignore
plugin.consoleAutocomplete = false;

export { CommandManager } from './CommandManager';
export { Command, Flag } from './Command';
export * from './types';
