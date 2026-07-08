import { Bot } from 'mineflayer';
import * as readline from 'readline';
import { CommandManager, CONSOLE_SENDER } from './CommandManager';

/**
 * Attach an interactive console reader to the bot. Supports error
 * reporting and (optionally) tab-completion of commands and flags.
 */
export function startConsoleInput(bot: Bot, options: { autocomplete?: boolean } = {}): void {
    bot.once('login', () => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
            completer: options.autocomplete
                ? async (line: string): Promise<[string[], string]> => {
                      // @ts-ignore
                      const manager: CommandManager = bot.cmd;
                      const suggestions = await manager.complete(CONSOLE_SENDER, line);
                      if (suggestions.length === 0) return [[], line];
                      const base = line.replace(/\S+$/, '');
                      const completions = suggestions.map(s => base + s.text);
                      return [completions, line];
                  }
                : undefined
        });

        rl.on('line', (input: string) => {
            const command = input.trim();
            if (!command) {
                rl.prompt();
                return;
            }
            // @ts-ignore
            const manager: CommandManager = bot.cmd;
            manager.run(CONSOLE_SENDER, command);
        });

        bot.once('end', () => rl.close());
    });
}
