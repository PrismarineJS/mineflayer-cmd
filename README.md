<h1 align="center">mineflayer-cmd</h1>
<p align="center"><i>An advanced command manager and handler for Mineflayer plugins.</i></p>

<p align="center">
  <img src="https://github.com/TheDudeFromCI/mineflayer-cmd/workflows/Build/badge.svg" />
  <img src="https://img.shields.io/npm/v/mineflayer-cmd" />
  <img src="https://img.shields.io/github/repo-size/TheDudeFromCI/mineflayer-cmd" />
  <img src="https://img.shields.io/npm/dm/mineflayer-cmd" />
  <img src="https://img.shields.io/github/contributors/TheDudeFromCI/mineflayer-cmd" />
  <img src="https://img.shields.io/github/license/TheDudeFromCI/mineflayer-cmd" />
</p>

---

### Getting Started

This plugin is built using Node and can be installed using:
```bash
npm install --save mineflayer-cmd
```

### Simple Bot

Loading the plugin can be done the same as any other plugin. Commands can also be loaded at any time.

```js
// Create your bot
const mineflayer = require("mineflayer");
const bot = mineflayer.createBot({ username: "Player" });

// Load the cmd plugin
const cmd = require('mineflayer-cmd').plugin

cmd.allowConsoleInput = true // Optional config argument
bot.loadPlugin(cmd)

// Register your custom command handlers, if desired (plugins can load them too)
bot.once('cmd_ready', () => {
  bot.cmd.registerCommand({
    name: 'say',
    usage: 'say <message...>',
    help: 'make me say something',
    minArgs: 1,
    handler: (ctx) => {
      let message = ctx.args.join(' ')

      if (ctx.flags.showsender) message = ctx.sender + ": " + message
      if (ctx.flags.color) message = '&' + ctx.flags.color[0] + message

      bot.chat(message)
    }
  })
    // Add a flag called 'color' that expects 1 input
    .addFlag('color', 1, ['color code'], 'Changes the chat color')

    // Add a flag called 'showsender' that expects 0 inputs
    .addFlag('showsender', 0, [], 'If present, displays the sender who sent this message')
})

// And listen for command inputs from any source
// Let's listen for chat events that start with "!"
bot.on('chat', (username, message) => {
  if (message.startsWith('!')) {
    const command = message.substring(1)
    bot.cmd.run(username, command) // Run with the sender and the command itself
  }
})
```

### Advanced Features

The plugin goes well beyond the basics. Every command supports:

- **Aliases** — register multiple names for one command.
- **Typed flags** — boolean flags, single/multi value flags, aliases and `required` flags.
- **Permissions** — per-command `permission` checks with friendly denial messages.
- **Subcommands** — `world info`, `world seed`, etc. dispatched automatically.
- **Argument validation** — `minArgs`/`maxArgs` and `argTypes` (`string`, `number`, `integer`, `boolean`).
- **Tab completion** — `complete()` plus per-command `completer` providers.
- **Safe error handling** — parse/validation errors are reported to the sender, never thrown at the caller.

```js
bot.cmd.registerCommand({
  name: 'tp',
  usage: 'tp <x> <y> <z>',
  help: 'Teleport to coordinates (ops only).',
  minArgs: 3, maxArgs: 3,
  argTypes: ['integer', 'integer', 'integer'],
  permission: (sender) => sender === bot.username || sender === '[CONSOLE]',
  handler: (ctx) => {
    const [x, y, z] = ctx.args
    ctx.reply(`Would teleport to ${x}, ${y}, ${z}.`)
  }
}).addFlag('now', 0, [], 'Teleport immediately.', ['n'], false)

// Subcommands
const world = bot.cmd.registerCommand({
  name: 'world', usage: 'world <info|seed>',
  help: 'World utilities.', handler: (ctx) => ctx.reply("Use 'world info' or 'world seed'.")
})
world.addSubcommand(bot.cmd.registerCommand({
  name: 'info', usage: 'world info',
  help: 'Show dimension and time.',
  handler: (ctx) => ctx.reply(`Dim: ${bot.game.dimension}, Time: ${bot.time.timeOfDay}`)
}))

// Tab completion for online players
bot.cmd.registerCommand({
  name: 'msg', usage: 'msg <player> <message...>',
  help: 'Whisper to a player.', minArgs: 2,
  completer: (partial) =>
    Object.keys(bot.players)
      .filter(p => p.toLowerCase().startsWith(partial.toLowerCase()))
      .map(p => ({ text: p })),
  handler: (ctx) => ctx.reply(`(to ${ctx.args[0]}) ${ctx.args.slice(1).join(' ')}`)
})
```

See [`examples/advancedBot.js`](./examples/advancedBot.js) for a complete runnable bot.

### Documentation

[API](https://github.com/TheDudeFromCI/mineflayer-cmd/blob/master/docs/api.md)

[Examples](https://github.com/TheDudeFromCI/mineflayer-cmd/tree/master/examples)

### License

This project uses the [MIT](https://github.com/TheDudeFromCI/mineflayer-cmd/blob/master/LICENSE) license.

### Contributions

This project is accepting PRs and Issues. See something you think can be improved? Go for it! Any and all help is highly appreciated!
