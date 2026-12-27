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
    const { SANS_64_WHITE, SANS_32_WHITE, SANS_16_WHITE } = require('jimp/fonts');
    const { headline, action, step, principle, date, dayNumber } = getDailyAction(value);
    const paletteIndex = dayNumber % PALETTES.length;
    const palette = PALETTES[paletteIndex];
    const width = 1080;
    const height = 1920;
    const image = new Jimp({ width, height, color: '#101b2e' });
    const pixels = image.bitmap.data;

    for (let y = 0; y < height; y++) {
        const t = y / (height - 1);
        for (let x = 0; x < width; x++) {
            const offset = (y * width + x) * 4;
            const glow = Math.max(0, 1 - Math.abs(x - width * 0.78) / (width * 0.9)) * 0.10;
            pixels[offset] = Math.round(palette.top[0] * (1 - t) + palette.bottom[0] * t + palette.accent[0] * glow);
            pixels[offset + 1] = Math.round(palette.top[1] * (1 - t) + palette.bottom[1] * t + palette.accent[1] * glow);
            pixels[offset + 2] = Math.round(palette.top[2] * (1 - t) + palette.bottom[2] * t + palette.accent[2] * glow);
            pixels[offset + 3] = 255;
        }
    }

    const accent = [...palette.accent, 255];
    drawCircle(image, 960, 170, 190, [...palette.accent, 42], 0);
    drawCircle(image, 960, 170, 190, accent, 5);
    drawCircle(image, 90, 1710, 115, [...palette.accent, 35], 0);
    drawCircle(image, 90, 1710, 115, accent, 4);

    const [labelFont, titleFont, bodyFont] = await Promise.all([
        loadFont(SANS_16_WHITE),
        loadFont(SANS_64_WHITE),
        loadFont(SANS_32_WHITE)
    ]);

    const printCentered = (font, text, y, maxWidth, measureTextFn = measureText) => {
        const lines = wrapWords(text, font, maxWidth, measureTextFn);
        let cursor = y;
        for (const line of lines) {
            const lineWidth = measureTextFn(font, line);
            image.print({ font, x: Math.max(40, (width - lineWidth) / 2), y: cursor, text: line });
            cursor += font.common.lineHeight + 14;
        }
        return cursor;
    };

    image.print({ font: labelFont, x: 82, y: 105, text: 'M U S H I I   /   DAILY FIELD NOTES' });
    image.print({ font: labelFont, x: 82, y: 158, text: date + '   |   DAY ' + String(dayNumber).padStart(2, '0') });
    image.print({ font: labelFont, x: 82, y: 330, text: 'YOUR DAILY ACTION' });

    // A bold accent rail and a central panel make the composition feel like a designed 2D poster.
    for (let y = 455; y < 1455; y++) {
        for (let x = 76; x < 1004; x++) {
            const offset = (y * width + x) * 4;
            const edge = x < 84 || x > 995 || y < 463 || y > 1446;
            if (edge) {
                pixels[offset] = Math.min(255, palette.accent[0]);
                pixels[offset + 1] = Math.min(255, palette.accent[1]);
                pixels[offset + 2] = Math.min(255, palette.accent[2]);
                pixels[offset + 3] = 255;
            } else {
                pixels[offset] = 10;
                pixels[offset + 1] = 20;
                pixels[offset + 2] = 34;
                pixels[offset + 3] = 225;
            }
        }
    }

    let cursor = printCentered(titleFont, headline, 555, 850);
    cursor += 55;
    cursor = printCentered(bodyFont, action, cursor, 820);
    cursor += 55;
    cursor = printCentered(bodyFont, 'TODAY: ' + step, cursor, 820);

    // Bottom line is intentionally separate so the key principle stays readable.
    image.print({ font: labelFont, x: 82, y: 1530, text: 'THE STANDARD' });
    printCentered(bodyFont, principle, 1600, 900);
    image.print({ font: labelFont, x: 82, y: 1790, text: 'SHOW UP  /  DO THE WORK  /  REPEAT' });

    const buffer = await image.getBuffer('image/png');
    if (outputPath) {
        const fs = require('node:fs');
        const path = require('node:path');
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        const temporary = outputPath + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, buffer);
        fs.renameSync(temporary, outputPath);
    }
    return { buffer, path: outputPath || null, date, headline, dayNumber };
}

module.exports = { ACTIONS, getDailyAction, generateDailyActionPoster };
