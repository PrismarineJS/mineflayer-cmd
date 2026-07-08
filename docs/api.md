# API

Welcome to the **mineflayer-cmd** API documentation.

## Table of Contents

- [1. Summary](#1-summary)
- [2. Loading the plugin](#2-loading-the-plugin)
- [3. Registering commands](#3-registering-commands)
- [4. The command handler context](#4-the-command-handler-context)
- [5. Flags](#5-flags)
- [6. Permissions](#6-permissions)
- [7. Subcommands](#7-subcommands)
- [8. Argument validation](#8-argument-validation)
- [9. Tab completion](#9-tab-completion)
- [10. Running & errors](#10-running--errors)
- [11. Console input](#11-console-input)

## 1. Summary

`mineflayer-cmd` lets you register chat/console commands on a Mineflayer
bot. Commands support aliases, typed flags, permissions, subcommands,
argument validation, tab completion and safe error reporting.

## 2. Loading the plugin

```js
const cmd = require('mineflayer-cmd').plugin
cmd.allowConsoleInput = true      // read commands from stdin
cmd.consoleAutocomplete = true    // tab-completion in the console
bot.loadPlugin(cmd)
```

Optional configuration is set on the `plugin` function **before**
`loadPlugin`. After loading, the manager is available as `bot.cmd`.

## 3. Registering commands

Two forms are supported:

```js
// Object form (recommended)
bot.cmd.registerCommand({
  name: 'say',
  aliases: ['s'],
  usage: 'say <message...>',
  help: 'Broadcast a message.',
  minArgs: 1, maxArgs: Infinity,        // optional
  argTypes: ['string'],                 // optional
  permission: (sender, bot) => true,    // optional
  completer: (partial, ctx) => [],      // optional
  handler: (ctx) => { /* ... */ }
})

// Instance form (chainable, with flags)
const c = new require('mineflayer-cmd').Command({ name: 'say', handler, help, usage })
c.addFlag('color', 1, ['code'], 'Color code.')
bot.cmd.registerCommand(c)
```

`registerCommands(...cmds)` registers several at once. `unregisterCommand(name)`
removes one. `resolve(name)` looks up a command by any of its names.

## 4. The command handler context

Every handler receives a `CommandContext`:

| Field | Type | Description |
|-------|------|-------------|
| `ctx.manager` | `CommandManager` | The owning manager. |
| `ctx.bot` | `Bot` | The Mineflayer bot. |
| `ctx.sender` | `string` | Username or `[CONSOLE]`. |
| `ctx.raw` | `string` | Raw command line. |
| `ctx.command` | `Command` | The matched command. |
| `ctx.flags` | `Record<string, FlagValue>` | Parsed flags by canonical name. Boolean flags are `true` when present; valued flags are `string[]`; absent flags are `undefined`. |
| `ctx.args` | `string[]` | Positional arguments. |
| `ctx.reply(msg, level?)` | `void` | Send a message back to the sender. `level` is `'info' \| 'warn' \| 'error'`. |

Handers may be `async`. Rejections are reported to the sender.

## 5. Flags

```js
command
  .addFlag('color', 1, ['code'], 'Color code.', ['c'], /* required */ false)
  .addFlag('showsender', 0, [], 'Prefix sender.', ['from'], false)
```

- **boolean** flag: `argCount = 0` → present values are `true`.
- **valued** flag: `argCount > 0` → values are `string[]`.
- `--flag=value` syntax is supported for single-value flags.
- Short aliases: `-c` is equivalent to `--color`.
- `required` flags throw a `CommandError` if missing.

## 6. Permissions

```js
permission: (sender, bot) => sender === bot.username || sender === '[CONSOLE]'
// or return a denial string:
permission: (sender) => sender === 'admin' ? true : 'Admins only.'
```

If the check returns `false`, the sender sees a default denial message. If
it returns a string, that string is shown.

## 7. Subcommands

```js
const world = bot.cmd.registerCommand({ name: 'world', handler: ... })
world.addSubcommand(bot.cmd.registerCommand({ name: 'info', handler: ... }))
world.addSubcommand(bot.cmd.registerCommand({ name: 'seed', handler: ... }))
```

When the first argument matches a subcommand name, dispatch routes to it
automatically (its own flags/permissions/args apply).

## 8. Argument validation

- `minArgs` / `maxArgs` restrict positional argument counts.
- `argTypes` (`'string'`, `'number'`, `'integer'`, `'boolean'`) coerce and
  validate each positional argument, throwing a friendly `CommandError`
  on mismatch.

## 9. Tab completion

```js
const suggestions = await bot.cmd.complete(sender, partialLine)
// -> Suggestion[] where Suggestion = { text, description? }
```

With `consoleAutocomplete = true`, the console reader uses this for
tab-completion. Commands may also provide a `completer(partial, ctx)` that
returns suggestions for the current positional argument.

## 10. Running & errors

```js
bot.cmd.run(sender, 'say --color 4 Hello world')
```

`run` never rejects: parsing/validation/permission errors and handler
rejections are caught and delivered to the sender via the logger. Unknown
commands and missing required flags produce friendly messages.

## 11. Console input

`startConsoleInput` (enabled by `allowConsoleInput`) reads lines from
stdin and runs them as `[CONSOLE]`. It closes the readline interface on
`bot` `end`. With `consoleAutocomplete` it also wires up tab completion.
