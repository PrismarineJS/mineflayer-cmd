if (process.argv.length < 4 || process.argv.length > 6) {
  console.log('Usage : node speakerBot.js <host> <port> [<name>] [<password>]')
  process.exit(1)
}

// Create your bot
const mineflayer = require('mineflayer')

const bot = mineflayer.createBot({
  host: process.argv[2],
  port: process.argv[3],
  username: process.argv[4] || 'cmd_Bot',
  password: process.argv[5]
})

// Load the cmd plugin
const cmd = require('mineflayer-cmd').plugin

cmd.allowConsoleInput = true // Optional config argument
bot.loadPlugin(cmd)

bot.once('cmd_ready', () => {
  // Register your custom command handlers, if desired (plugins can load them too)
  bot.cmd.registerCommand({
    name: 'say',
    usage: 'say <message...>',
    help: 'make me say something',
    minArgs: 1,
    handler: (ctx) => {
      let message = ctx.args.join(' ')

      if (ctx.flags.showsender) message = `${ctx.sender}: ${message}`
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
