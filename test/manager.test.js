/* Integration tests for CommandManager using a minimal fake bot. */
const { CommandManager, CONSOLE_SENDER } = require('../lib/CommandManager');

let passed = 0, failed = 0;
function check(name, cond) {
    if (cond) { passed++; console.log('  ok  -', name); }
    else { failed++; console.log('  FAIL-', name); }
}

// Fake bot that records chat messages.
function makeBot() {
    const sent = [];
    return {
        chat: (m) => sent.push(m),
        _sent: sent,
        on: () => {},
        once: () => {},
        emit: () => {}
    };
}

async function main() {
    const bot = makeBot();
    const mgr = new CommandManager(bot);

    let ran = null;
    mgr.registerCommand({
        name: 'echo',
        aliases: ['e'],
        usage: 'echo <text...>',
        help: 'Echo text back.',
        minArgs: 1,
        handler: (ctx) => { ran = ctx.args.join(' '); ctx.reply('got: ' + ran); }
    }).addFlag('loud', 0, [], 'Shout it.');

    // dispatch by alias
    await mgr.run('alice', 'e hello world');
    check('dispatch by alias', ran === 'hello world');
    check('reply sent to chat', bot._sent.includes('got: hello world'));

    // unknown command -> friendly error to sender
    bot._sent.length = 0;
    await mgr.run('alice', 'nope x');
    check('unknown command reported', bot._sent.some(s => /Unknown command/.test(s)));

    // permission denial
    const sec = new CommandManager(makeBot());
    sec.registerCommand({
        name: 'secret',
        usage: 'secret',
        help: 'secret',
        permission: (sender) => sender === 'boss' ? true : 'No.',
        handler: () => {}
    });
    const secBot = { chat: (m) => (secBot._sent.push(m)), _sent: [], on(){}, once(){}, emit(){} };
    // rebind log to record
    sec.log = (sender, msg) => secBot._sent.push(msg);
    await sec.run('alice', 'secret');
    check('permission denied message', secBot._sent.some(s => /No\./.test(s)));
    await sec.run('boss', 'secret');
    secBot._sent.length = 0;
    check('permission allowed', secBot._sent.length === 0);

    // subcommand dispatch
    const mgr2 = new CommandManager(makeBot());
    let subRan = null;
    const root = mgr2.registerCommand({
        name: 'git', usage: 'git <sub>', help: 'git utils',
        handler: () => {}
    });
    root.addSubcommand(mgr2.registerCommand({
        name: 'push', usage: 'git push', help: 'push',
        handler: (ctx) => { subRan = 'push:' + ctx.args.join(','); }
    }));
    await mgr2.run(CONSOLE_SENDER, 'git push origin');
    check('subcommand dispatch', subRan === 'push:origin');

    // error handling: handler throws, never rejects run()
    const mgr3 = new CommandManager(makeBot());
    const b3 = { chat: (m) => (b3._sent.push(m)), _sent: [], on(){}, once(){}, emit(){} };
    mgr3.log = (s, m) => b3._sent.push(m);
    mgr3.registerCommand({
        name: 'boom', usage: 'boom', help: 'boom',
        handler: () => { throw new Error('kaboom'); }
    });
    let threw = false;
    try { await mgr3.run(CONSOLE_SENDER, 'boom'); } catch (e) { threw = true; }
    check('run does not reject', !threw);
    check('handler error reported', b3._sent.some(s => /kaboom/.test(s)));

    // completion
    const mgr4 = new CommandManager(makeBot());
    mgr4.registerCommand({ name: 'alpha', usage: 'alpha', help: 'a', handler: () => {} });
    mgr4.registerCommand({ name: 'beta', usage: 'beta', help: 'b', handler: () => {} });
    const sug = await mgr4.complete(CONSOLE_SENDER, 'a');
    check('complete suggests command', sug.some(s => s.text === 'alpha'));

    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
