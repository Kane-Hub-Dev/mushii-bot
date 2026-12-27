'use strict';

const SAFE_COMMANDS_BY_FILE = Object.freeze({
    'menu.js': ['menu', 'help', 'commands'],
    'ping.js': ['ping'],
    'time.js': ['time', 'clock', 'timezone'],
    'calc.js': ['calc', 'calculate', 'math'],
    'define.js': ['define', 'dict', 'meaning', 'definition'],
    'translate.js': ['translate', 'tr'],
    'joke.js': ['joke', 'jokes'],
    'currency.js': ['currency', 'convert', 'rate'],
    'entertainment.js': [
        'pickup', 'pickupline', 'rizz', 'joke2', 'dadjoke', 'darkjoke', 'dark',
        'tongue', 'tonguetwister', 'twister', 'poem', 'poetry', 'meme', 'memequote',
        'horoscope2', 'dailyhoroscope', 'personality', 'mbti', 'shipping', 'lovematch',
        'rate', 'rateme', 'hack', 'fakehack', 'confess', 'confession', 'simp',
        'simpmeter', 'sus', 'susmeter', 'iq', 'iqtest', 'gaytest', 'gay'
    ],
    'math-tools.js': [
        'add', 'sum', 'plus', 'subtract', 'minus', 'sub', 'multiply', 'mul', 'times',
        'divide', 'div', 'percentage', 'percent', 'pct', 'sqrt', 'squareroot',
        'power', 'pow', 'exponent', 'factorial', 'prime', 'isprime', 'fibonacci', 'fib',
        'random', 'rand', 'rng', 'average', 'avg', 'mean', 'median', 'gcd', 'hcf', 'lcm',
        'celsius', 'tocelsius', 'ftoc', 'fahrenheit', 'tofahrenheit', 'ctof', 'bmi',
        'bodymass', 'tip', 'tipcalc', 'roman', 'toroman', 'age', 'agecalc', 'compound',
        'interest', 'unitconvert', 'hex2dec', 'hextodec', 'dec2hex', 'dectohex', 'oct',
        'octal', 'log', 'logarithm', 'pi', 'abs', 'absolute', 'round'
    ],
    'text-tools.js': [
        'reverse', 'rev', 'upper', 'uppercase', 'caps', 'lower', 'lowercase', 'count',
        'charcount', 'wordcount', 'repeat', 'rep', 'mock', 'spongebob', 'tiny', 'smallcaps',
        'flip', 'upsidedown', 'bold', 'b', 'italic', 'i', 'strike', 'strikethrough',
        'bubble', 'circled', 'space', 'spaced', 'encode64', 'base64', 'decode64', 'unbase64',
        'binary', 'bin', 'unbinary', 'frombin', 'hex', 'tohex', 'unhex', 'fromhex',
        'morse', 'unmorse', 'demorse', 'rot13', 'caesar', 'vowels', 'novowels', 'shuffle',
        'scramble', 'emojify', 'textemoji', 'clap', 'clapback', 'aesthetic', 'vaporwave',
        'zalgo', 'creepy', 'leetspeak', 'leet', '1337', 'title', 'titlecase', 'snake',
        'snakecase', 'camel', 'camelcase', 'pig', 'piglatin'
    ],
    'language-tools.js': [
        'greet', 'greeting', 'hi', 'iloveyou', 'ily', 'love2', 'thankyou', 'thanks2',
        'goodbye', 'bye2', 'proverb', 'africanproverb', 'wisdom2', 'slang', 'genslang',
        'genz', 'idiom', 'englishidiom', 'rhyme', 'rhymes', 'synonym', 'syn', 'antonym',
        'ant', 'opposite', 'palindrome', 'ispalindrome', 'anagram', 'isanagram'
    ],
    'agent-v2.js': ['mushii', 'agent', 'assistant', 'ask', 'autopilot', 'agent2', 'copilot']
});

function isManagedAccountPluginAllowed(plugin, command) {
    if (!plugin || typeof plugin !== 'object' || typeof command !== 'string') return false;
    const commands = SAFE_COMMANDS_BY_FILE[plugin.__mushiiSourceFile];
    return Boolean(commands && commands.includes(command.toLowerCase()));
}

module.exports = { SAFE_COMMANDS_BY_FILE, isManagedAccountPluginAllowed };
