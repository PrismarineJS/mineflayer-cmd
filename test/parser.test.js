/* Minimal sanity tests that run without a Minecraft server. */
const { tokenize } = require('../lib/Tokenizer');
const { parseArguments, validateArgCount, coerceArgs } = require('../lib/argparse');
const { Command } = require('../lib/Command');

let passed = 0, failed = 0;
function check(name, cond) {
    if (cond) { passed++; console.log('  ok  -', name); }
    else { failed++; console.log('  FAIL-', name); }
}

// --- Tokenizer ---
check('quoted token', JSON.stringify(tokenize('say "hello world"')) === JSON.stringify(['say', 'hello world']));
check('single quoted', JSON.stringify(tokenize("a 'b c' d")) === JSON.stringify(['a', 'b c', 'd']));
check('escaped quote', JSON.stringify(tokenize('a "he said \\"hi\\""')) === JSON.stringify(['a', 'he said "hi"']));
check('equals flag', JSON.stringify(tokenize('tp --x=5')) === JSON.stringify(['tp', '--x=5']));

// --- Flag parsing ---
const cmd = new Command({ name: 'say', handler: () => {}, help: 'h', usage: 'say' });
cmd.addFlag('color', 1, ['code'], 'c', ['c'], false);
cmd.addFlag('showsender', 0, [], 's', ['from'], false);
cmd.addFlag('target', 2, ['who', 'where'], 't', [], false);

// separate command to test required flags
const reqCmd = new Command({ name: 'req', handler: () => {}, help: 'h', usage: 'req' });
reqCmd.addFlag('target', 1, ['who'], 't', [], true);

let r = parseArguments(tokenize('say --target a b --color 4 --showsender hello'), cmd);
check('bool flag true', r.flags.showsender === true);
check('valued flag array', Array.isArray(r.flags.color) && r.flags.color[0] === '4');
check('multi-arg flag', Array.isArray(r.flags.target) && r.flags.target.join(',') === 'a,b');
check('positional args', r.args.length === 1 && r.args[0] === 'hello');

// alias + equals
r = parseArguments(tokenize('say -c 9 world'), cmd);
check('short alias', r.flags.color[0] === '9');

r = parseArguments(tokenize('say --color=2 yo'), cmd);
check('equals syntax', r.flags.color[0] === '2');

// required flag enforced
try {
    parseArguments(tokenize('req hi'), reqCmd);
    check('required flag throws', false);
} catch (e) {
    check('required flag throws', /required/i.test(e.message));
}

// unknown flag
try {
    parseArguments(tokenize('say --nope 1'), cmd);
    check('unknown flag throws', false);
} catch (e) {
    check('unknown flag throws', /Unknown flag/.test(e.message));
}

// arg count
const tp = new Command({ name: 'tp', handler: () => {}, minArgs: 3, maxArgs: 3, argTypes: ['integer','integer','integer'] });
try {
    const rr = parseArguments(tokenize('tp 1 2'), tp);
    validateArgCount(tp, rr.args);
    check('arg count throws', false);
} catch (e) {
    check('arg count throws', /expects/.test(e.message));
}
const rr = parseArguments(tokenize('tp 1 2 3'), tp);
check('arg count ok', rr.args.length === 3);
const coerced = coerceArgs(rr.args, tp.argTypes);
check('coerce ints', coerced.every(n => typeof n === 'number'));

// bad number
try {
    coerceArgs(['abc'], ['integer']);
    check('bad int throws', false);
} catch (e) {
    check('bad int throws', /integer/.test(e.message));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
