/*
 * Advanced example showcasing the extended mineflayer-cmd features:
 *  - command aliases
 *  - typed flags (boolean, valued, required)
 *  - permission checks
 *  - subcommands
 *  - typed & validated positional arguments
 *  - tab-completion providers
 *  - built-in error reporting to the sender
 */
if (process.argv.length < 4 || process.argv.length > 6) {
    console.log('Usage : node advancedBot.js <host> <port> [<name>] [<password>]');
    process.exit(1);
}

const mineflayer = require('mineflayer');
const cmd = require('mineflayer-cmd').plugin;

cmd.allowConsoleInput = true;
cmd.consoleAutocomplete = true;

const bot = mineflayer.createBot({
    host: process.argv[2],
    port: parseInt(process.argv[3], 10),
    username: process.argv[4] || 'cmd_Bot',
    password: process.argv[5]
});

bot.loadPlugin(cmd);

bot.once('cmd_ready', () => {
    // --- A "say" command with flags and aliases ---
    bot.cmd.registerCommand({
        name: 'say',
        aliases: ['s', 'tell'],
        usage: 'say <message...>',
        help: 'Broadcasts a message, optionally colored or prefixed.',
        minArgs: 1,
        handler: (ctx) => {
            let message = ctx.args.join(' ');
            if (ctx.flags.showsender)
                message = `${ctx.sender}: ${message}`;
            if (ctx.flags.color)
                message = `§${ctx.flags.color[0]}${message}`;
            bot.chat(message);
            ctx.reply('Message sent.');
        }
    })
        .addFlag('color', 1, ['code'], 'Color code to apply (0-9, a-f).', ['c'], false)
        .addFlag('showsender', 0, [], 'Prefix the message with the sender name.', ['from'], false);

    // --- A "tp" command with permission + typed args + required flag ---
    bot.cmd.registerCommand({
        name: 'tp',
        usage: 'tp <x> <y> <z>',
        help: 'Teleport yourself to coordinates (operators only).',
        minArgs: 3,
        maxArgs: 3,
        argTypes: ['integer', 'integer', 'integer'],
        permission: (sender) => sender === bot.username || sender === '[CONSOLE]' || sender === 'AnonymoDGH',
        handler: async (ctx) => {
            const [x, y, z] = ctx.args;
            await bot.findPathSync ? Promise.resolve() : Promise.resolve();
            // Real teleport needs an anti-cheat aware plugin; here we just log.
            ctx.reply(`Would teleport to ${x}, ${y}, ${z}.`);
        }
    }).addFlag('now', 0, [], 'Teleport immediately (reserved).', ['n'], false);

    // --- A command with subcommands ---
    const world = bot.cmd.registerCommand({
        name: 'world',
        usage: 'world <info|seed>',
        help: 'World-related utilities.',
        handler: (ctx) => ctx.reply("Use 'world info' or 'world seed'.")
    });

    world.addSubcommand(bot.cmd.registerCommand({
        name: 'info',
        usage: 'world info',
        help: 'Show current dimension and time.',
        handler: (ctx) => ctx.reply(`Dimension: ${bot.game.dimension}, Time: ${bot.time.timeOfDay}`)
    }));

    world.addSubcommand(bot.cmd.registerCommand({
        name: 'seed',
        usage: 'world seed',
        help: 'Show the world seed.',
        handler: (ctx) => ctx.reply(`Seed: ${bot.game.serverDifficulty ?? 'unknown'}`)
    }));

    // --- A command with tab completion for online players ---
    bot.cmd.registerCommand({
        name: 'msg',
        aliases: ['w', 'whisper'],
        usage: 'msg <player> <message...>',
        help: 'Whisper to a player (tab-completes online players).',
        minArgs: 2,
        handler: (ctx) => {
            const [target] = ctx.args;
            const message = ctx.args.slice(1).join(' ');
            ctx.reply(`(to ${target}) ${message}`);
        },
        completer: (partial) =>
            bot.players
                ? Object.keys(bot.players)
                    .filter((p) => p.toLowerCase().startsWith(partial.toLowerCase()))
                    .map((p) => ({ text: p }))
                : []
    });

    console.log('Advanced bot ready. Try: say --color 4 --showsender Hello!');
});

// Dispatch chat messages that start with '!'.
bot.on('chat', (username, message) => {
    if (message.startsWith('!')) {
        bot.cmd.run(username, message.slice(1));
    }
});
