'use strict';

const ACTIONS = Object.freeze([
    { headline: 'BUILD BEFORE YOU SCROLL', action: 'Give your most important task 60 focused minutes before opening social media.', step: 'Put your phone away. Choose one clear outcome. Start now.', principle: 'FOCUS IS A DAILY DECISION.' },
    { headline: 'KEEP YOUR WORD', action: 'Make one promise to yourself today and complete it before the day ends.', step: 'Write it down. Set a deadline. Do what you said.', principle: 'SELF-RESPECT IS BUILT THROUGH ACTION.' },
    { headline: 'DO THE HARD THING FIRST', action: 'Stop postponing the task that would make the biggest difference.', step: 'Break it into a 20-minute start. Begin before you negotiate with yourself.', principle: 'COURAGE COMES BEFORE CONFIDENCE.' },
    { headline: 'CREATE MORE THAN YOU CONSUME', action: 'Spend the first hour building something useful instead of scrolling.', step: 'Write, design, study, code or practise. Leave evidence of your effort.', principle: 'BE A BUILDER, NOT JUST A VIEWER.' },
    { headline: 'PROTECT YOUR ATTENTION', action: 'Remove one distraction that keeps stealing your best hours.', step: 'Mute it. Move it away. Give your full attention to one task.', principle: 'WHAT YOU FEED GROWS.' },
    { headline: 'LEARN ONE USEFUL THING', action: 'Study one skill that can improve your work, service or future income.', step: 'Learn for 25 minutes, then practise for 25 minutes.', principle: 'KNOWLEDGE BECOMES POWER WHEN USED.' },
    { headline: 'FINISH WHAT YOU START', action: 'Choose one unfinished task and take it across the finish line.', step: 'Stop opening new tasks. Close one important loop today.', principle: 'COMPLETION BUILDS MOMENTUM.' },
    { headline: 'MOVE WITH PURPOSE', action: 'Decide what a successful day looks like before the day decides for you.', step: 'Write your top three priorities. Do the first one now.', principle: 'A CLEAR TARGET BEATS BUSYNESS.' },
    { headline: 'BE HONEST IN EVERY MOVE', action: 'Choose the right action even when nobody is checking on you.', step: 'Tell the truth. Keep the agreement. Own the result.', principle: 'CHARACTER IS YOUR REAL REPUTATION.' },
    { headline: 'INVEST IN YOUR FUTURE', action: 'Do one thing today that your future self will be grateful you started.', step: 'Save a little, study a little or build a useful skill.', principle: 'SMALL INVESTMENTS COMPOUND.' },
    { headline: 'TAKE RESPONSIBILITY', action: 'Stop waiting for perfect conditions. Improve what is already in your control.', step: 'Name one problem. Choose one action. Take the first step.', principle: 'OWN YOUR NEXT MOVE.' },
    { headline: 'MAKE YOUR TIME COUNT', action: 'Give one meaningful task an uninterrupted block of time.', step: 'Set a 45-minute timer. No multitasking. No excuses.', principle: 'TIME IS A NON-REFUNDABLE ASSET.' },
    { headline: 'STAY HUMBLE. KEEP IMPROVING.', action: 'Ask for feedback and use it to make one thing better.', step: 'Listen without defending. Adjust. Try again.', principle: 'GROWTH REQUIRES AN OPEN MIND.' },
    { headline: 'CHOOSE DISCIPLINE', action: 'Do the useful thing you planned, even if motivation is missing.', step: 'Start with five minutes. Let action create momentum.', principle: 'DISCIPLINE OUTLASTS A MOOD.' },
    { headline: 'BUILD YOUR FOUNDATION', action: 'Strengthen one basic habit that supports every other goal.', step: 'Prepare your workspace, plan your day and begin on time.', principle: 'STRONG FOUNDATIONS CREATE LASTING RESULTS.' },
    { headline: 'MAKE ONE BRAVE MOVE', action: 'Take one respectful step toward an opportunity you have been avoiding.', step: 'Send the proposal. Ask the question. Share the work.', principle: 'OPPORTUNITY FAVOURS ACTION.' },
    { headline: 'SPEND WITH INTENTION', action: 'Review one expense and make a smarter choice with your money.', step: 'Separate needs from wants. Plan before you pay.', principle: 'WEALTH STARTS WITH GOOD DECISIONS.' },
    { headline: 'RESPECT THE PROCESS', action: 'Measure progress by the work you complete, not only by quick results.', step: 'Repeat the right practice. Record one improvement.', principle: 'CONSISTENCY MAKES SKILL.' },
    { headline: 'KEEP YOUR STANDARDS HIGH', action: 'Improve one piece of work instead of settling for almost good enough.', step: 'Check the details. Fix the weak part. Deliver with care.', principle: 'QUALITY IS A DAILY HABIT.' },
    { headline: 'MAKE ROOM TO THINK', action: 'Take ten quiet minutes to review your direction and next move.', step: 'Write what is working, what is not and what changes today.', principle: 'THINK CLEARLY. MOVE DECISIVELY.' },
    { headline: 'HELP SOMEONE GROW', action: 'Offer useful help, honest encouragement or knowledge without expecting applause.', step: 'Make one contribution that leaves someone stronger.', principle: 'REAL SUCCESS CREATES VALUE.' },
    { headline: 'TURN IDEAS INTO OUTPUT', action: 'Choose one idea and create a small finished version today.', step: 'Make a draft. Test it. Share or improve it.', principle: 'EXECUTION GIVES IDEAS A FUTURE.' },
    { headline: 'RESET AND RECOMMIT', action: 'If yesterday was difficult, use today to return to the plan.', step: 'No drama. No self-pity. One clean next step.', principle: 'A SETBACK IS NOT YOUR IDENTITY.' },
    { headline: 'PRACTISE PATIENCE', action: 'Work steadily on a goal without demanding instant results.', step: 'Complete today’s input. Let time do its part.', principle: 'LONG-TERM THINKING WINS.' },
    { headline: 'GUARD YOUR REPUTATION', action: 'Be punctual, prepared and dependable in one commitment today.', step: 'Arrive ready. Communicate clearly. Deliver what you promised.', principle: 'TRUST IS EARNED IN DETAILS.' },
    { headline: 'MAKE YOURSELF USEFUL', action: 'Find one problem around you and create a practical solution.', step: 'Ask what is needed. Offer a clear next step.', principle: 'VALUE CREATES OPPORTUNITY.' },
    { headline: 'CHOOSE BETTER INPUTS', action: 'Replace one hour of noise with something that strengthens your mind.', step: 'Read, practise, reflect or learn from a credible source.', principle: 'YOUR INPUTS SHAPE YOUR OUTPUTS.' },
    { headline: 'TAKE CARE OF YOUR ENERGY', action: 'Support your work with movement, water and a proper break.', step: 'Walk for 15 minutes. Reset. Return with intention.', principle: 'SUSTAINABLE WORK NEEDS ENERGY.' },
    { headline: 'BE CONSISTENT IN PRIVATE', action: 'Do one important piece of work even if nobody will notice today.', step: 'Show up without applause. Let the results speak later.', principle: 'PRIVATE DISCIPLINE BUILDS PUBLIC RESULTS.' },
    { headline: 'END THE DAY PROUD', action: 'Choose one meaningful result you want to be able to point to tonight.', step: 'Define done. Protect the time. Complete the work.', principle: 'MAKE TODAY COUNT.' }
]);

const PALETTES = [
    { top: [8, 22, 38], bottom: [18, 48, 61], accent: [104, 230, 172] },
    { top: [20, 18, 48], bottom: [52, 35, 82], accent: [255, 194, 92] },
    { top: [12, 29, 48], bottom: [24, 58, 86], accent: [104, 194, 255] },
    { top: [35, 18, 31], bottom: [74, 31, 52], accent: [255, 145, 125] },
    { top: [13, 37, 36], bottom: [22, 70, 62], accent: [191, 231, 112] },
    { top: [25, 25, 33], bottom: [57, 58, 72], accent: [207, 185, 255] }
];

function dateKey(value = new Date()) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error('A valid date is required to create the daily action image.');
    return date.toISOString().slice(0, 10);
}

function getDailyAction(value = new Date()) {
    const key = dateKey(value);
    const [year, month, day] = key.split('-').map(Number);
    const utcDay = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
    const index = ((utcDay % ACTIONS.length) + ACTIONS.length) % ACTIONS.length;
    return { ...ACTIONS[index], date: key, dayNumber: index + 1 };
}

function wrapWords(text, font, maxWidth, measureText) {
    const words = String(text).trim().split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
        const candidate = line ? line + ' ' + word : word;
        if (line && measureText(font, candidate) > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = candidate;
        }
    }
    if (line) lines.push(line);
    return lines;
}

function drawCircle(image, cx, cy, radius, color, ringWidth = 0) {
    const data = image.bitmap.data;
    const width = image.bitmap.width;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(image.bitmap.height - 1, Math.ceil(cy + radius));
    const outer = radius * radius;
    const inner = ringWidth ? Math.pow(Math.max(0, radius - ringWidth), 2) : 0;
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
            if (d <= outer && (!ringWidth || d >= inner)) {
                const i = (y * width + x) * 4;
                data[i] = color[0];
                data[i + 1] = color[1];
                data[i + 2] = color[2];
                data[i + 3] = color[3] ?? 255;
            }
        }
    }
}

async function generateDailyActionPoster(value = new Date(), outputPath) {
    const { Jimp, loadFont, measureText } = require('jimp');
    const path = require('node:path');
    const { SANS_64_WHITE, SANS_32_WHITE, SANS_16_WHITE } = require('jimp/fonts');
    const { date, dayNumber } = getDailyAction(value);
    const QUOTES = [
        ['DO IT NOW. SOMETIMES LATER BECOMES NEVER.', 'NOW|NEVER'],
        ['DISCIPLINE IS CHOOSING WHAT YOU WANT MOST OVER WHAT YOU WANT NOW.', 'DISCIPLINE|MOST'],
        ['YOUR FUTURE IS CREATED BY WHAT YOU DO TODAY.', 'FUTURE|TODAY'],
        ['STAY FOCUSED. THE RESULTS WILL SPEAK.', 'FOCUSED|RESULTS'],
        ['DREAMS REQUIRE WORK. NOT EXCUSES.', 'WORK|EXCUSES'],
        ['BE CONSISTENT. EVEN WHEN NOBODY IS WATCHING.', 'CONSISTENT|NOBODY'],
        ['MOVE IN SILENCE. LET SUCCESS MAKE THE NOISE.', 'SILENCE|SUCCESS'],
        ['YOUR ONLY LIMIT IS THE ONE YOU ACCEPT.', 'LIMIT|ACCEPT'],
        ['LESS TALK. MORE ACTION.', 'LESS|ACTION'],
        ['WORK ON YOURSELF. FOR YOURSELF.', 'YOURSELF'],
        ['GREAT THINGS TAKE TIME. KEEP BUILDING.', 'TIME|BUILDING'],
        ['DON\'T LOWER THE GOAL. RAISE THE EFFORT.', 'GOAL|EFFORT'],
        ['BE STRONGER THAN YOUR EXCUSES.', 'STRONGER|EXCUSES'],
        ['PRIVATE DISCIPLINE. PUBLIC RESULTS.', 'DISCIPLINE|RESULTS'],
        ['MAKE YOURSELF PROUD.', 'PROUD'],
        ['FOCUS ON PROGRESS, NOT APPROVAL.', 'PROGRESS|APPROVAL'],
        ['NEVER STOP BECOMING BETTER.', 'NEVER|BETTER'],
        ['SUCCESS STARTS WITH SELF-RESPECT.', 'SUCCESS|SELF-RESPECT'],
        ['DON\'T WAIT FOR OPPORTUNITY. CREATE IT.', 'OPPORTUNITY|CREATE'],
        ['A CLEAR MIND. A STRONG WILL. A BIG PURPOSE.', 'STRONG|PURPOSE'],
        ['BE PATIENT. BUT NEVER BE PASSIVE.', 'PATIENT|PASSIVE'],
        ['YOUR HABITS BUILD YOUR FUTURE.', 'HABITS|FUTURE'],
        ['STAY HUNGRY. STAY HUMBLE.', 'HUNGRY|HUMBLE'],
        ['YOU OWE YOURSELF THE WORK.', 'YOURSELF|WORK'],
        ['SMALL STEPS. UNBREAKABLE CONSISTENCY.', 'SMALL|CONSISTENCY'],
        ['DON\'T QUIT. YOUR BREAKTHROUGH MAY BE CLOSER THAN YOU THINK.', 'DON\'T QUIT|BREAKTHROUGH'],
        ['BE THE PERSON YOUR GOALS REQUIRE.', 'PERSON|GOALS'],
        ['CONTROL YOUR MIND. CONTROL YOUR DIRECTION.', 'MIND|DIRECTION'],
        ['PROVE IT TO YOURSELF.', 'PROVE|YOURSELF'],
        ['BUILD A LIFE YOU DON\'T NEED TO ESCAPE FROM.', 'BUILD|LIFE']
    ];
    const [quote, highlightWords] = QUOTES[(dayNumber - 1) % QUOTES.length];
    const highlights = new Set(highlightWords.split('|'));
    const width = 1080;
    const height = 1920;
    const image = new Jimp({ width, height, color: '#05080d' });
    const pixels = image.bitmap.data;
    const accent = [190, 242, 55];
    const silver = [194, 204, 215];

    // Layered satin-like waves recreate the reference's dark luxury background.
    for (let y = 0; y < height; y++) {
        const base = 5 + Math.round(7 * y / height);
        const waveA = Math.sin(y / 37) * 12;
        const waveB = Math.sin(y / 91 + 1.1) * 8;
        for (let x = 0; x < width; x++) {
            const wave = Math.max(0, 1 - Math.abs(x - (width * 0.5 + waveA * 4)) / 540);
            const shade = Math.max(0, Math.min(34, base + waveA + waveB + wave * 7));
            const i = (y * width + x) * 4;
            pixels[i] = shade;
            pixels[i + 1] = shade + 3;
            pixels[i + 2] = shade + 7;
            pixels[i + 3] = 255;
        }
    }

    // Draw subtle horizontal metallic ridges behind the glass card.
    for (let y = 35; y < height; y += 92) {
        const curve = Math.sin(y / 120) * 24;
        for (let x = 0; x < width; x++) {
            const yy = Math.round(y + Math.sin(x / 170) * curve * 0.22);
            for (let dy = -3; dy <= 3; dy++) {
                const py = yy + dy;
                if (py < 0 || py >= height) continue;
                const i = (py * width + x) * 4;
                const light = dy === 0 ? 28 : Math.abs(dy) === 1 ? 16 : 9;
                pixels[i] = Math.min(255, pixels[i] + light);
                pixels[i + 1] = Math.min(255, pixels[i + 1] + light + 2);
                pixels[i + 2] = Math.min(255, pixels[i + 2] + light + 5);
            }
        }
    }

    const roundedRect = (x1, y1, x2, y2, radius, color, stroke = 0) => {
        const data = image.bitmap.data;
        for (let y = y1; y <= y2; y++) {
            for (let x = x1; x <= x2; x++) {
                const cx = x < x1 + radius ? x1 + radius : x > x2 - radius ? x2 - radius : x;
                const cy = y < y1 + radius ? y1 + radius : y > y2 - radius ? y2 - radius : y;
                const d = Math.hypot(x - cx, y - cy);
                const inside = d <= radius;
                const edge = d >= radius - Math.max(1, stroke);
                if (!inside) continue;
                const i = (y * width + x) * 4;
                const alpha = edge ? 0.82 : color[3] / 255;
                for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * (1 - alpha) + color[c] * alpha);
            }
        }
    };

    // Outer glass frame and softly tinted inner quote panel.
    roundedRect(142, 250, 938, 1660, 62, [160, 174, 190, 80], 3);
    roundedRect(158, 266, 922, 1644, 54, [10, 13, 18, 210], 0);
    roundedRect(208, 360, 872, 1515, 48, [42, 44, 48, 240], 2);
    roundedRect(218, 370, 862, 1505, 42, [28, 30, 34, 235], 0);

    const [labelFont, titleFont, bodyFont] = await Promise.all([
        loadFont(SANS_16_WHITE),
        loadFont(SANS_64_WHITE),
        loadFont(SANS_32_WHITE)
    ]);
    const limeFont = { ...titleFont, pages: titleFont.pages.map(page => page.clone()) };
    const limePixels = limeFont.pages[0].bitmap.data;
    for (let i = 0; i < limePixels.length; i += 4) {
        if (limePixels[i + 3] > 0) {
            limePixels[i] = accent[0];
            limePixels[i + 1] = accent[1];
            limePixels[i + 2] = accent[2];
        }
    }

    const printCentered = (font, text, y, maxWidth) => {
        const lines = wrapWords(text, font, maxWidth, measureText);
        let cursor = y;
        for (const line of lines) {
            const w = measureText(font, line);
            image.print({ font, x: Math.max(32, Math.round((width - w) / 2)), y: cursor, text: line });
            cursor += font.common.lineHeight + 18;
        }
        return cursor;
    };

    const printQuoteLine = (line, y) => {
        const words = line.split(/\s+/);
        const parts = words.map(word => {
            const clean = word.replace(/[^A-Z-]/g, '');
            const highlighted = [...highlights].some(term => clean.includes(term));
            return { word, font: highlighted ? limeFont : titleFont };
        });
        const gap = 13;
        const total = parts.reduce((sum, part) => sum + measureText(part.font, part.word), 0) + gap * (parts.length - 1);
        let x = Math.round((width - total) / 2);
        for (const part of parts) {
            image.print({ font: part.font, x, y, text: part.word });
            x += measureText(part.font, part.word) + gap;
        }
    };

    // Use the supplied MUSHII neon sprout as the primary brand mark.
    const logoPath = path.join(__dirname, '..', 'assets', 'branding', 'mushii-sprout.png');
    const logo = await Jimp.read(logoPath);
    logo.resize({ w: 220, h: 155 });
    image.composite(logo, Math.round((width - logo.bitmap.width) / 2), 405);

    const brand = 'MUSHII';
    image.print({
        font: bodyFont,
        x: Math.round((width - measureText(bodyFont, brand)) / 2),
        y: 585,
        text: brand
    });
    image.print({ font: labelFont, x: 250, y: 650, text: 'OFFICIAL DAILY QUOTE' });
    image.print({ font: labelFont, x: 700, y: 650, text: date });

    // Keep the quote as the hero: no quote glyphs, labels, or extra action copy.
    const lines = wrapWords(quote, titleFont, 760, measureText);
    const lineHeight = titleFont.common.lineHeight + 22;
    const totalHeight = lines.length * lineHeight;
    let quoteY = Math.round(990 - totalHeight / 2);
    for (const line of lines) {
        printQuoteLine(line, quoteY);
        quoteY += lineHeight;
    }

    const footer = 'THINK CLEAR  /  MOVE WITH PURPOSE';
    image.print({
        font: labelFont,
        x: Math.round((width - measureText(labelFont, footer)) / 2),
        y: 1450,
        text: footer
    });

    const buffer = await image.getBuffer('image/png');
    if (outputPath) {
        const fs = require('node:fs');
        const path = require('node:path');
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        const temporary = outputPath + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, buffer);
        fs.renameSync(temporary, outputPath);
    }
    return { buffer, path: outputPath || null, date, headline: quote, dayNumber };
}
module.exports = { ACTIONS, getDailyAction, generateDailyActionPoster };
