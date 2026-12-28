'use strict';

const ORIGINAL_QUOTES = [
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

const EXTRA_QUOTES = [
    "YOUR WORDS MEAN LITTLE WITHOUT FOLLOW THROUGH.",
    "SHOW UP EVEN WHEN THE MOOD IS MISSING.",
    "THE STANDARD YOU KEEP BECOMES YOUR LIFE.",
    "DO THE HARD THING BEFORE THE EASY THING.",
    "YOUR ROUTINE REVEALS YOUR REAL PRIORITIES.",
    "WIN THE MORNING BY KEEPING YOUR PROMISES.",
    "FOCUS IS A DECISION YOU MAKE AGAIN DAILY.",
    "STOP NEGOTIATING WITH YOUR OWN POTENTIAL.",
    "MAKE DISCIPLINE YOUR DEFAULT RESPONSE.",
    "THE WORK STILL COUNTS WHEN IT IS QUIET.",
    "KEEP YOUR COMMITMENTS TO YOURSELF.",
    "DO NOT LET COMFORT WRITE YOUR STORY.",
    "SMALL DAILY WINS CREATE STRONG CHARACTER.",
    "BUILD HABITS THAT CARRY YOU ON HARD DAYS.",
    "BE RELIABLE WHEN NOBODY IS CHECKING.",
    "YOUR FUTURE NEEDS YOUR ATTENTION TODAY.",
    "REPEAT THE RIGHT THINGS UNTIL THEY BECOME YOU.",
    "CHOOSE THE LONG GAME OVER QUICK PRAISE.",
    "LET YOUR ROUTINE PROTECT YOUR BIGGEST GOAL.",
    "FINISH WHAT YOU START WITH HONOR.",
    "ONE STRONG DECISION CAN RESET YOUR DAY.",
    "GET BETTER AT KEEPING YOUR OWN WORD.",
    "CONSISTENCY TURNS INTENTION INTO EVIDENCE.",
    "MAKE YOUR EFFORT MATCH YOUR AMBITION.",
    "DO NOT GIVE YOUR DISTRACTIONS THE FIRST VOTE.",
    "PUT YOUR ENERGY WHERE YOUR FUTURE IS.",
    "BE PRESENT FOR THE WORK IN FRONT OF YOU.",
    "THE NEXT RIGHT STEP IS ENOUGH TO BEGIN.",
    "TRAIN YOURSELF TO FOLLOW THROUGH.",
    "YOUR EXCUSES CANNOT BUILD YOUR DREAM.",
    "PROTECT THE HOURS THAT BUILD YOUR LIFE.",
    "LET SELF-CONTROL SPEAK BEFORE IMPULSE.",
    "THE DAILY CHOICE IS THE REAL TEST.",
    "STAY READY BY STAYING CONSISTENT.",
    "YOUR GOAL DESERVES MORE THAN LEFTOVER TIME.",
    "WORK WITH PURPOSE EVEN ON ORDINARY DAYS.",
    "KEEP GOING AFTER THE EXCITEMENT FADES.",
    "MAKE YOUR HABITS STRONGER THAN YOUR MOOD.",
    "DO NOT ABANDON THE PLAN FOR A FEELING.",
    "EVERY PROMISE KEPT BUILDS SELF-TRUST.",
    "GET UP AND GIVE THE DAY YOUR BEST.",
    "LET YOUR ACTIONS OUTLAST YOUR MOTIVATION.",
    "THE QUIET REPETITIONS CREATE THE BIG CHANGE.",
    "BE STRICT WITH DISTRACTIONS, KIND TO GROWTH.",
    "FINISH THE DAY PROUD OF YOUR EFFORT.",
    "BUILD A ROUTINE YOU CAN RESPECT.",
    "MAKE THE BORING WORK YOUR ADVANTAGE.",
    "YOUR ATTENTION IS TOO VALUABLE TO WASTE.",
    "CHOOSE PROGRESS BEFORE ENTERTAINMENT.",
    "THE PERSON YOU BECOME IS BUILT DAILY.",
    "DO THE WORK BEFORE YOU ANNOUNCE THE PLAN.",
    "KEEP YOUR EYES ON THE TASK, NOT THE NOISE.",
    "YOUR STANDARD SHOULD NOT DEPEND ON AN AUDIENCE.",
    "DISCIPLINE GIVES YOUR TALENT A DIRECTION.",
    "START WITH COURAGE, CONTINUE WITH CONSISTENCY.",
    "MAKE EACH HOUR SERVE A CLEAR PURPOSE.",
    "BE THE ONE WHO CAN BE COUNTED ON.",
    "THE FINISH LINE FAVORS THOSE WHO CONTINUE.",
    "DO NOT TRADE A GREAT FUTURE FOR EASY COMFORT.",
    "MAKE YOURSELF PROUD IN PRIVATE FIRST.",
    "TAKE YOUR CRAFT SERIOUSLY.",
    "MASTERY IS BUILT ONE REPETITION AT A TIME.",
    "LEARN THE SKILL, THEN EARN THE RESULT.",
    "LET QUALITY BECOME YOUR SIGNATURE.",
    "IMPROVE THE PROCESS AND THE RESULT WILL FOLLOW.",
    "BUILD SOMETHING THAT CAN STAND ON ITS OWN.",
    "GOOD WORK DOES NOT NEED LOUD ANNOUNCEMENTS.",
    "STUDY THE DETAILS OTHERS CHOOSE TO IGNORE.",
    "MAKE YOUR NEXT ATTEMPT BETTER THAN YOUR LAST.",
    "THE CRAFT REWARDS PATIENT ATTENTION.",
    "BE CURIOUS ENOUGH TO KEEP LEARNING.",
    "YOUR SKILLS GROW WHERE YOUR EGO SHRINKS.",
    "DO NOT RUSH WHAT REQUIRES PRECISION.",
    "CREATE VALUE BEFORE YOU ASK FOR RECOGNITION.",
    "LET YOUR WORK ANSWER THE DOUBTERS.",
    "MAKE EXCELLENCE A PRACTICE, NOT A CLAIM.",
    "THE DETAILS SEPARATE GOOD FROM GREAT.",
    "BUILD WITH CARE EVEN WHEN THE DEADLINE IS CLOSE.",
    "LEARN FROM THE RESULT, NOT JUST THE PRAISE.",
    "BE A STUDENT OF YOUR OWN CRAFT.",
    "MAKE THE NEXT VERSION STRONGER.",
    "YOUR WORK SHOULD REFLECT YOUR VALUES.",
    "KEEP SHARPENING WHAT YOU ALREADY KNOW.",
    "SKILL GROWS WHEN PRACTICE MEETS HONEST FEEDBACK.",
    "DO NOT CONFUSE BUSY WITH PRODUCTIVE.",
    "FINISH THE IMPORTANT WORK FIRST.",
    "MAKE THE SIMPLE THINGS EXCEPTIONALLY WELL.",
    "YOUR OUTPUT IS BUILT BY YOUR PROCESS.",
    "LET PATIENCE IMPROVE YOUR PRECISION.",
    "SHOW YOUR STANDARD THROUGH THE FINISHED WORK.",
    "BUILD SYSTEMS THAT MAKE GOOD WORK REPEATABLE.",
    "NEVER STOP BEING A BEGINNER AT SOMETHING.",
    "THE BEST WORK COMES FROM CLEAR INTENTION.",
    "TAKE PRIDE IN WHAT YOU PUT YOUR NAME ON.",
    "MAKE YOUR CRAFT HARD TO IGNORE.",
    "LEARN MORE THAN YOU SCROLL.",
    "TURN KNOWLEDGE INTO SOMETHING USEFUL.",
    "BE MORE INTERESTED IN IMPROVING THAN IMPRESSING.",
    "THE RIGHT SKILL CAN CHANGE YOUR DIRECTION.",
    "CREATE WITH PURPOSE, REVIEW WITH HONESTY.",
    "YOUR BEST WORK IS STILL AHEAD OF YOU.",
    "KEEP BUILDING UNTIL THE QUALITY SPEAKS.",
    "LET PRACTICE MAKE CONFIDENCE EARNED.",
    "MAKE EVERY PROJECT A LESSON IN GROWTH.",
    "BE PATIENT WITH THE PROCESS, NOT LAZY WITH THE EFFORT.",
    "GOOD TASTE GROWS THROUGH GREAT EXAMPLES.",
    "BUILD THE ABILITY BEFORE CHASING THE SPOTLIGHT.",
    "DO NOT FEAR THE FIRST ROUGH VERSION.",
    "YOUR CRAFT DESERVES YOUR FULL ATTENTION.",
    "TURN YOUR IDEAS INTO FINISHED WORK.",
    "THINK DEEPLY, THEN EXECUTE SIMPLY.",
    "MAKE USEFUL THINGS THAT SOLVE REAL PROBLEMS.",
    "KEEP THE PROMISE OF YOUR POTENTIAL.",
    "START SMALL, BUT THINK WITH PURPOSE.",
    "LET YOUR CURIOSITY OUTGROW YOUR FEAR.",
    "BUILD A FUTURE THAT MATCHES YOUR VISION.",
    "DO NOT WAIT UNTIL YOU FEEL READY.",
    "YOUR NEXT CHAPTER NEEDS A BRAVER DECISION.",
    "MAKE ROOM FOR A BIGGER VERSION OF YOU.",
    "GROW BEYOND THE LIMITS YOU ONCE ACCEPTED.",
    "BE WILLING TO OUTLEARN YOUR OLD SELF.",
    "YOUR DIRECTION MATTERS MORE THAN YOUR SPEED.",
    "TAKE RISKS THAT RESPECT YOUR PURPOSE.",
    "THE FIRST STEP BREAKS THE POWER OF DOUBT.",
    "KEEP YOUR VISION BIG AND YOUR NEXT STEP CLEAR.",
    "DO NOT LET A SMALL START LIMIT A BIG FUTURE.",
    "YOUR AMBITION NEEDS A DAILY PLAN.",
    "BUILD THE LIFE BEHIND THE DREAM.",
    "LET COURAGE MOVE YOU BEFORE CONFIDENCE ARRIVES.",
    "YOU CAN BEGIN AGAIN WITH BETTER WISDOM.",
    "MAKE TODAY A BRIDGE TO TOMORROW.",
    "CHOOSE GROWTH EVEN WHEN IT FEELS UNFAMILIAR.",
    "EXPAND YOUR THINKING, THEN EXPAND YOUR ACTION.",
    "NEVER MAKE YOUR CURRENT POSITION YOUR IDENTITY.",
    "THE FUTURE OPENS FOR THOSE WHO PREPARE.",
    "BE BRAVE ENOUGH TO CHANGE YOUR METHOD.",
    "YOUR POTENTIAL IS NOT A FINISHED STORY.",
    "TAKE THE STEP YOUR FEAR KEEPS DELAYING.",
    "MAKE YOUR NEXT MOVE WITH INTENTION.",
    "DO NOT SETTLE WHERE YOU ARE STILL GROWING.",
    "LET YOUR GOALS PULL YOU FORWARD.",
    "BUILD CONFIDENCE BY DOING WHAT YOU AVOID.",
    "THE LIFE YOU WANT REQUIRES NEW DECISIONS.",
    "GIVE YOUR DREAM A REAL SCHEDULE.",
    "TURN YOUR VISION INTO DAILY PROOF.",
    "KEEP MOVING TOWARD WHAT MATTERS.",
    "MAKE SPACE FOR BETTER OPPORTUNITIES.",
    "BE OPEN TO A PATH YOU HAVE NOT TRIED.",
    "YOUR FUTURE IS WORTH THE LEARNING CURVE.",
    "DO NOT FEAR THE WORK OF STARTING OVER.",
    "RAISE YOUR AIM AND REFINE YOUR PLAN.",
    "CHOOSE PURPOSE OVER THE NEED TO FIT IN.",
    "YOUR NEXT LEVEL BEGINS WITH HONESTY.",
    "BE WILLING TO BECOME UNFAMILIAR TO YOUR OLD SELF.",
    "LET YOUR DECISIONS MATCH YOUR DESTINATION.",
    "BUILD A LIFE THAT REFLECTS YOUR VALUES.",
    "TAKE YOUR TIME, BUT KEEP YOUR DIRECTION.",
    "DO NOT SHRINK YOUR VISION TO MATCH YOUR FEAR.",
    "YOUR STORY CAN CHANGE WITH ONE DECISION.",
    "MAKE ROOM FOR WHAT YOU ARE BECOMING.",
    "KEEP YOUR AMBITION GROUNDED IN ACTION.",
    "THE FUTURE BELONGS TO THOSE WHO PREPARE FOR IT.",
    "LEARN TO THINK BEYOND TODAY'S LIMITS.",
    "LET YOUR PURPOSE OUTLIVE YOUR DOUBTS.",
    "BIG CHANGE BEGINS WITH A CLEAR CHOICE.",
    "YOUR DREAM IS A REASON TO BEGIN, NOT TO WAIT.",
    "BUILD YOUR WAY INTO A NEW REALITY.",
    "YOUR CHARACTER IS YOUR REAL REPUTATION.",
    "NEVER SELL YOUR VALUES FOR QUICK APPROVAL.",
    "RESPECT YOURSELF ENOUGH TO KEEP YOUR STANDARDS.",
    "BE HUMBLE WITHOUT MAKING YOURSELF SMALL.",
    "LET INTEGRITY GUIDE THE CHOICES NOBODY SEES.",
    "YOUR NAME SHOULD MEAN SOMETHING GOOD.",
    "STAY KIND WITHOUT ABANDONING YOUR BOUNDARIES.",
    "CONFIDENCE DOES NOT NEED TO DISRESPECT OTHERS.",
    "KEEP YOUR WORD EVEN WHEN IT COSTS YOU.",
    "NEVER LET SUCCESS MAKE YOU CARELESS.",
    "BE STRONG ENOUGH TO ADMIT WHEN YOU ARE WRONG.",
    "LISTEN MORE, REACT LESS.",
    "LET YOUR CHARACTER ARRIVE BEFORE YOUR TITLE.",
    "PROTECT YOUR PEACE WITHOUT LOSING YOUR HEART.",
    "RESPECT IS BUILT THROUGH CONSISTENT ACTION.",
    "DO NOT LET PRIDE BLOCK YOUR PROGRESS.",
    "OWN YOUR MISTAKES AND IMPROVE YOUR METHOD.",
    "BE A PERSON OF SUBSTANCE, NOT JUST APPEARANCE.",
    "LET YOUR VALUES DECIDE WHAT YOU REFUSE.",
    "STAY GROUNDED WHEN LIFE STARTS TO RISE.",
    "DO GOOD WORK WITHOUT NEEDING EVERYONE TO NOTICE.",
    "BE HONEST ABOUT THE WORK YOU STILL NEED.",
    "YOUR INNER STANDARD IS YOUR TRUE MEASURE.",
    "NEVER CONFUSE ATTENTION WITH RESPECT.",
    "CHOOSE SELF-RESPECT OVER TEMPORARY VALIDATION.",
    "KEEP YOUR HEART CLEAN AND YOUR INTENTIONS CLEAR.",
    "BE FIRM IN PRINCIPLE AND FAIR IN JUDGMENT.",
    "MAKE YOUR ACTIONS MATCH YOUR CHARACTER.",
    "STAY TEACHABLE AS YOU BECOME BETTER.",
    "DO NOT LET ANGER MAKE YOUR DECISIONS.",
    "BE KNOWN FOR RELIABILITY, NOT EXCUSES.",
    "THE WAY YOU TREAT PEOPLE IS PART OF YOUR LEGACY.",
    "PROTECT YOUR CHARACTER WHEN NOBODY IS WATCHING.",
    "LET HUMILITY KEEP YOUR SUCCESS HUMAN.",
    "BE CLEAR, BE FAIR, BE CONSISTENT.",
    "YOUR VALUES ARE NOT FOR SALE.",
    "CHOOSE PEACE OVER POINTLESS PROVING.",
    "TAKE RESPONSIBILITY WITHOUT MAKING EXCUSES.",
    "NEVER USE YOUR STRUGGLE AS AN EXCUSE TO HURT OTHERS.",
    "BE STRONG ENOUGH TO WALK AWAY WITH DIGNITY.",
    "LET YOUR PRESENCE BRING CLARITY, NOT CHAOS.",
    "BE THE SAME PERSON IN PRIVATE AND IN PUBLIC.",
    "KEEP YOUR PRINCIPLES WHEN THE ROOM CHANGES.",
    "YOU DO NOT NEED TO WIN EVERY ARGUMENT.",
    "MAKE YOUR LEGACY BIGGER THAN YOUR EGO.",
    "BE RESPECTFUL, BUT NEVER BEG FOR RESPECT.",
    "THE RIGHT CHOICE STILL MATTERS WHEN IT IS HARD.",
    "LEAD YOURSELF BEFORE YOU LEAD ANYONE ELSE.",
    "CALM THINKING IS A FORM OF STRENGTH.",
    "LET YOUR CONFIDENCE COME FROM PREPARATION.",
    "BE DIRECT WITHOUT BEING CRUEL.",
    "DO NOT LET COMPARISON STEAL YOUR IDENTITY.",
    "PROTECT YOUR TIME LIKE A SERIOUS INVESTMENT.",
    "KEEP YOUR CIRCLE ALIGNED WITH YOUR VALUES.",
    "CHOOSE PEOPLE WHO RESPECT YOUR GROWTH.",
    "YOUR PEACE IS WORTH A CLEAR BOUNDARY.",
    "LET YOUR RESULTS SPEAK WITHOUT ARROGANCE.",
    "REAL STRENGTH KNOWS WHEN TO STAY CALM.",
    "OWN YOUR PATH WITHOUT LOOKING DOWN ON OTHERS.",
    "BE SOMEONE YOUR FUTURE SELF CAN TRUST.",
    "NEVER FORGET THE PEOPLE WHO HELPED YOU RISE.",
    "LEAD WITH EXAMPLE BEFORE YOU GIVE ADVICE.",
    "MAKE YOUR PRESENCE A SOURCE OF GOOD.",
    "BE PATIENT WITH PEOPLE, FIRM WITH YOUR PURPOSE.",
    "YOUR CHARACTER MUST SURVIVE YOUR SUCCESS.",
    "KEEP YOUR STANDARDS HIGH AND YOUR HEART OPEN.",
    "DO NOT LET THE CROWD CHOOSE YOUR DIRECTION.",
    "BE A LEADER IN THE THINGS YOU CONTROL.",
    "LET YOUR ACTIONS CREATE TRUST.",
    "BUILD WEALTH WITH WISDOM, NOT IMPULSE.",
    "SPEND WITH PURPOSE AND SAVE WITH DISCIPLINE.",
    "MAKE YOUR MONEY FOLLOW A PLAN.",
    "DO NOT LOOK RICH AT THE COST OF BEING FREE.",
    "LEARN TO MANAGE WHAT YOU ALREADY HAVE.",
    "BUILD SKILLS THAT CREATE LASTING VALUE.",
    "LET PATIENCE PROTECT YOUR FINANCIAL FUTURE.",
    "DO NOT CHASE EVERY OPPORTUNITY.",
    "INVEST IN KNOWLEDGE BEFORE APPEARANCES.",
    "MAKE YOUR INCOME SERVE YOUR PURPOSE.",
    "WEALTH GROWS BETTER WITH WISDOM.",
    "TRACK YOUR PROGRESS, NOT SOMEONE ELSE'S LIFESTYLE.",
    "CREATE VALUE BEFORE YOU EXPECT REWARD.",
    "STAY FOCUSED ON ASSETS, NOT APPLAUSE.",
    "THE BEST FLEX IS FINANCIAL PEACE.",
    "BE SMARTER WITH MONEY THAN WITH EXCUSES.",
    "BUILD OPTIONS, NOT JUST EXPENSES.",
    "LET YOUR SKILLS OPEN NEW DOORS.",
    "KEEP YOUR BUSINESS ETHICAL AND YOUR WORD SOLID.",
    "THINK LONG TERM BEFORE YOU SPEND SHORT TERM.",
    "MAKE EVERY OPPORTUNITY EARN YOUR ATTENTION.",
    "DO NOT CONFUSE SALES WITH REAL PROFIT.",
    "PROTECT YOUR RESOURCES AND GROW YOUR CAPACITY.",
    "BUILD SOMETHING THAT SERVES PEOPLE WELL.",
    "BE PATIENT WITH RETURNS AND SERIOUS ABOUT RISK.",
    "CREATE MORE VALUE THAN YOU CONSUME.",
    "YOUR FINANCIAL FUTURE NEEDS TODAY'S DISCIPLINE.",
    "LET WISDOM GUIDE EVERY BIG DECISION.",
    "NEVER BORROW A LIFESTYLE YOU CANNOT SUSTAIN.",
    "LEARN THE NUMBERS BEFORE YOU MAKE THE MOVE.",
    "BUILD YOUR BUSINESS ON TRUST.",
    "MAKE PROFIT A RESULT OF REAL VALUE.",
    "KEEP YOUR COSTS HONEST AND YOUR VISION CLEAR.",
    "DO NOT RISK YOUR PEACE FOR QUICK MONEY.",
    "BE CONSISTENT WITH SAVING, LEARNING, AND BUILDING.",
    "TURN YOUR KNOWLEDGE INTO A USEFUL SERVICE.",
    "YOUR FUTURE OPTIONS ARE WORTH THE SACRIFICE.",
    "THINK LIKE AN OWNER, ACT WITH RESPONSIBILITY.",
    "LET YOUR MONEY HAVE A JOB.",
    "BUILD SLOWLY ENOUGH TO BUILD WELL.",
    "STAY PATIENT WHEN PROGRESS LOOKS INVISIBLE.",
    "ONE BAD DAY DOES NOT DEFINE YOUR DIRECTION.",
    "REST, RESET, AND RETURN WITH PURPOSE.",
    "YOUR SETBACK CAN TEACH YOU A BETTER ROUTE.",
    "KEEP YOUR COURAGE WHEN THE RESULTS ARE LATE.",
    "YOU ARE ALLOWED TO BEGIN AGAIN.",
    "DO NOT MAKE A PERMANENT CHOICE FROM A TEMPORARY FEELING.",
    "THE HARD SEASON CAN STILL GROW YOU.",
    "BE PATIENT WITH THE PERSON YOU ARE BECOMING.",
    "LET FAILURE INFORM YOU, NOT IDENTIFY YOU.",
    "TAKE A BREATH AND TAKE THE NEXT STEP.",
    "YOU CAN BE TIRED AND STILL BE DETERMINED.",
    "STAY STEADY WHEN THE ROAD GETS LOUD.",
    "LET TIME REWARD YOUR CONSISTENT EFFORT.",
    "YOUR PACE IS VALID WHEN YOUR DIRECTION IS TRUE.",
    "DO NOT LET ONE DELAY BECOME DEFEAT.",
    "STRENGTH GROWS THROUGH HONEST RECOVERY.",
    "KEEP YOUR FAITH BIGGER THAN TODAY'S FEAR.",
    "BETTER DAYS NEED YOUR COURAGE TODAY.",
    "RISE AGAIN WITH MORE WISDOM.",
    "THE ROAD IS LONG, SO BUILD YOUR ENDURANCE.",
    "DO NOT QUIT IN THE MIDDLE OF LEARNING.",
    "LET PATIENCE DO ITS QUIET WORK.",
    "YOUR NEXT CHAPTER CAN START RIGHT HERE.",
    "WHEN PLANS CHANGE, KEEP YOUR PURPOSE.",
    "BE GENTLE WITH YOURSELF AND FIRM WITH YOUR GOALS.",
    "EVERY SETBACK CAN SHARPEN YOUR JUDGMENT.",
    "STAY THE COURSE WHILE YOU IMPROVE THE METHOD.",
    "COURAGE IS CONTINUING WITH OPEN EYES.",
    "YOU HAVE SURVIVED DAYS YOU ONCE FEARED.",
    "KEEP GOING; YOUR EFFORT IS NOT WASTED.",
    "LET THE LESSON STAY, NOT THE SHAME.",
    "RECOVER WITH INTENTION, NOT WITH REGRET.",
    "YOUR RESILIENCE IS BUILT ONE RESPONSE AT A TIME.",
    "DO NOT RUSH HEALING OR DELAY GROWTH.",
    "THE NEXT STEP STILL BELONGS TO YOU.",
    "STAY HOPEFUL AND STAY PRACTICAL.",
    "MAKE PEACE WITH THE PACE OF REAL GROWTH.",
    "YOUR STORY IS LARGER THAN THIS MOMENT.",
    "BE BRAVE ENOUGH TO TRY ONE MORE TIME.",
    "REST IS PART OF A STRONG STRATEGY.",
    "KEEP YOUR HEART STEADY THROUGH CHANGE.",
    "LET THE CHALLENGE REVEAL YOUR STRENGTH.",
    "FAITH AND EFFORT CAN WALK TOGETHER.",
    "START THE DAY WITH GRATITUDE AND INTENTION.",
    "PRAY WITH FAITH, THEN WORK WITH PURPOSE.",
    "LET GRATITUDE KEEP YOUR AMBITION GROUNDED.",
    "BE THANKFUL AND KEEP BUILDING.",
    "ASK FOR WISDOM BEFORE YOU ASK FOR MORE.",
    "LET YOUR SUCCESS SERVE SOMETHING GREATER.",
    "STAY HUMBLE, WORK HONESTLY, AND TRUST THE PROCESS.",
    "BEGIN WITH A GRATEFUL HEART.",
    "MAKE YOUR GIFTS USEFUL TO OTHERS.",
    "PURPOSE GIVES YOUR EFFORT A DIRECTION.",
    "LET KINDNESS BE PART OF YOUR STRENGTH.",
    "DO YOUR PART AND RELEASE WHAT YOU CANNOT CONTROL.",
    "SEEK WISDOM, NOT JUST AN EASY ANSWER.",
    "BE A BLESSING THROUGH THE WORK YOU DO.",
    "GRATITUDE MAKES ROOM FOR CONTENTMENT.",
    "KEEP YOUR FAITH STEADY AND YOUR HANDS BUSY.",
    "LET YOUR LIGHT SHOW THROUGH YOUR ACTIONS.",
    "CHOOSE HOPE WITHOUT IGNORING REALITY.",
    "BUILD WITH FAITH, PATIENCE, AND INTEGRITY.",
    "BE THANKFUL FOR THE CHANCE TO BEGIN AGAIN.",
    "MAKE YOUR PURPOSE BIGGER THAN YOUR COMFORT.",
    "LET YOUR WORK REFLECT WHAT YOU BELIEVE.",
    "USE YOUR STRENGTH TO LIFT SOMEONE ELSE.",
    "KEEP A GRATEFUL HEART IN EVERY SEASON.",
    "STAY GROUNDED IN WHAT TRULY MATTERS.",
    "DO NOT LET SUCCESS COST YOU YOUR SOUL.",
    "MAKE ROOM FOR SILENCE, PRAYER, AND CLARITY.",
    "CHOOSE A LIFE THAT HAS MEANING, NOT JUST MOTION.",
    "YOUR PURPOSE DESERVES A PLACE ON YOUR CALENDAR.",
    "BUILD A FUTURE THAT HELPS MORE THAN YOURSELF.",
    "KEEP YOUR INNER LIFE STRONG.",
    "LET GRATITUDE SHAPE YOUR RESPONSE TO TODAY.",
    "DO GOOD EVEN WHEN THE CREDIT GOES ELSEWHERE.",
    "MAKE YOUR WORK A REFLECTION OF YOUR VALUES.",
    "INVEST IN PEOPLE, NOT ONLY IN THINGS.",
    "BE PRESENT FOR THE LIFE YOU ARE BUILDING.",
    "LET YOUR SUCCESS CREATE OPPORTUNITY FOR OTHERS.",
    "THE BEST DAYS ARE BUILT WITH INTENTION.",
    "LEARN WHEN TO SPEAK AND WHEN TO LISTEN.",
    "BE CAREFUL WHAT YOU GIVE YOUR ATTENTION TO.",
    "YOUR PEACE NEEDS PROTECTION AND PRACTICE.",
    "DO NOT EXPLAIN YOUR DREAM TO EVERY DOUBTER.",
    "LET RESULTS REPLACE THE NEED TO PROVE YOURSELF.",
    "CHOOSE YOUR BATTLES WITH WISDOM.",
    "NOT EVERY INVITATION DESERVES YOUR YES.",
    "YOUR TIME IS A NONRENEWABLE RESOURCE.",
    "BE SELECTIVE WITH WHAT ENTERS YOUR MIND.",
    "KEEP YOUR PLANS CLEAR AND YOUR MOVES CALM.",
    "DO NOT LET NOISE BECOME YOUR COMPASS.",
    "YOUR ENERGY SHOULD SERVE YOUR PRIORITIES.",
    "BE PRIVATE ABOUT THE PLAN, PUBLIC ABOUT THE VALUE.",
    "LET CLARITY MAKE YOUR DECISIONS LIGHTER.",
    "YOU CAN OUTGROW ROOMS THAT ONCE FIT YOU.",
    "STOP CARRYING WHAT YOU HAVE ALREADY LEARNED FROM.",
    "DO NOT ANSWER EVERY PROVOCATION.",
    "KEEP YOUR FOCUS WHEN OTHERS LOSE THEIRS.",
    "MAKE SPACE FOR THE PEOPLE WHO MAKE YOU BETTER.",
    "PROTECT YOUR MORNING FROM OTHER PEOPLE'S URGENCY.",
    "BE PRESENT, NOT PERFORMATIVE.",
    "CHOOSE DEPTH OVER CONSTANT ATTENTION.",
    "LET YOUR SILENCE BE PEACE, NOT FEAR.",
    "YOU DO NOT NEED EVERYONE TO UNDERSTAND YOUR PATH.",
    "BE CAREFUL WHERE YOU SPEND YOUR TRUST.",
    "YOUR BOUNDARIES TEACH PEOPLE HOW TO TREAT YOU.",
    "MAKE DECISIONS FROM VALUES, NOT PRESSURE.",
    "LET YOUR MIND REST FROM USELESS COMPARISON.",
    "NOTHING GOOD GROWS FROM CONSTANT DISTRACTION.",
    "KEEP YOUR EYES ON YOUR OWN ASSIGNMENT.",
    "YOUR DIRECTION IS MORE IMPORTANT THAN THEIR OPINION.",
    "BE HARD TO DISTRACT AND EASY TO TRUST.",
    "CHOOSE THE RIGHT ROOM, NOT THE LOUDEST ROOM.",
    "LET PEACE BE PART OF YOUR SUCCESS.",
    "DO NOT GIVE EVERY PROBLEM A PLACE IN YOUR MIND.",
    "YOUR ATTENTION BUILDS THE LIFE YOU EXPERIENCE.",
    "STAY FOCUSED ON WHAT YOU CAN CONTROL.",
    "MAKE YOUR DECISIONS BEFORE DISTRACTIONS ARRIVE.",
    "BE INTENTIONAL WITH EVERY YES AND NO.",
    "YOUR FUTURE WILL THANK YOUR PRESENT PRIORITIES.",
    "MAKE COURAGE A HABIT, NOT A MOMENT.",
    "TAKE OWNERSHIP OF THE NEXT MOVE.",
    "NEVER UNDERESTIMATE A CLEAR PLAN.",
    "WORK SMART, THEN WORK CONSISTENTLY.",
    "BE PATIENT ENOUGH TO BUILD IT RIGHT.",
    "LET YOUR PROGRESS BE STRONGER THAN YOUR PROMISES.",
    "MAKE YOURSELF USEFUL IN EVERY ROOM.",
    "BE THE REASON A GOOD IDEA BECOMES REAL.",
    "THINK BEFORE YOU SPEAK, ACT BEFORE YOU DOUBT.",
    "TURN PRESSURE INTO BETTER PREPARATION.",
    "BE READY TO LEARN FROM ANYONE.",
    "KEEP YOUR AMBITION CLEAN AND YOUR METHODS HONEST.",
    "LET YOUR EXPERIENCE MAKE YOU WISER, NOT HARDER.",
    "BUILD TRUST ONE DECISION AT A TIME.",
    "MAKE YOUR NEXT CHOICE YOUR STRONGEST ONE.",
    "DO NOT WAIT FOR PERFECT CONDITIONS.",
    "BE CONSISTENT ENOUGH TO BECOME UNSTOPPABLE.",
    "YOUR DAILY STANDARD BUILDS YOUR LONG TERM STORY.",
    "LET YOUR WORK RATE MATCH YOUR WORDS.",
    "LEARN TO SAY NO WITHOUT GUILT.",
    "MAKE ROOM FOR REST WITHOUT LOSING MOMENTUM.",
    "BE WILLING TO DO WHAT OTHERS KEEP DELAYING.",
    "THE RIGHT DIRECTION MAKES SMALL STEPS POWERFUL.",
    "LET YOUR ACTIONS CARRY YOUR CONFIDENCE.",
    "MAKE YOUR GOALS CLEARER THAN YOUR EXCUSES.",
    "BE DELIBERATE WITH THE LIFE YOU CREATE.",
    "DO NOT WAIT FOR A SIGN TO START.",
    "KEEP BUILDING EVEN WHEN THE NUMBERS ARE QUIET.",
    "YOUR NEXT WIN STARTS WITH TODAY'S WORK.",
    "BE MORE COMMITTED THAN COMFORTABLE.",
    "CHOOSE THE DIFFICULT PATH THAT MAKES YOU BETTER.",
    "MAKE THE MOST OF WHAT IS IN YOUR HANDS.",
    "KEEP YOUR EFFORT HONEST AND YOUR EXPECTATIONS REAL.",
    "LET YOUR PATIENCE PROTECT YOUR VISION.",
    "BUILD YOURSELF INTO SOMEONE YOU ADMIRE.",
    "BE BRAVE ENOUGH TO CHANGE YOUR MIND.",
    "DO NOT LET OLD HABITS OWN NEW GOALS.",
    "MAKE EVERY LESSON COUNT TWICE.",
    "KEEP YOUR STANDARDS WHEN NOBODY CLAPS.",
    "THE WORK YOU AVOID OFTEN HOLDS YOUR GROWTH.",
    "BE PROUD OF THE DISCIPLINE NOBODY SEES.",
    "LET THE PLAN GUIDE YOU, NOT LIMIT YOU.",
    "TURN YOUR FOCUS INTO FINISHED RESULTS.",
    "MAKE YOUR NEXT MOVE WORTH THE WAIT.",
    "BE CONSISTENT IN THE THINGS THAT MATTER.",
    "YOUR LIFE CHANGES WHEN YOUR CHOICES CHANGE.",
    "DO NOT LET FEAR MAKE YOUR WORLD SMALL.",
    "KEEP YOUR PURPOSE CLOSE AND YOUR EGO LOW.",
    "BUILD A REPUTATION YOU DO NOT HAVE TO DEFEND.",
    "LET YOUR ACTIONS BE CLEARER THAN YOUR EXPLANATIONS.",
    "BE READY WHEN YOUR OPPORTUNITY ARRIVES.",
    "YOUR EFFORT IS AN INVESTMENT IN YOURSELF.",
    "MAKE EACH DAY A VOTE FOR YOUR FUTURE.",
    "STAY FOCUSED ON THE PERSON YOU ARE BECOMING.",
    "DO NOT WASTE A LESSON BY REPEATING THE MISTAKE.",
    "BE THE CALM IN YOUR OWN CHAOS.",
    "LET YOUR WORK CREATE YOUR NEXT OPPORTUNITY.",
    "MAKE YOUR CHOICES WITH TOMORROW IN MIND.",
    "KEEP YOUR WORD, ESPECIALLY TO YOURSELF.",
    "BE WILLING TO START BEFORE YOU ARE CERTAIN.",
    "YOUR PURPOSE IS STRONGER THAN A BAD MOOD.",
    "BUILD A LIFE YOU CAN STAND BEHIND.",
    "LET THE RESULTS BE QUIETLY IMPRESSIVE.",
    "DO NOT CONFUSE A PAUSE WITH THE END.",
    "BE PATIENT WITH THE SEED YOU PLANTED.",
    "MAKE YOUR GROWTH VISIBLE IN YOUR DECISIONS.",
    "CHOOSE COURAGE OVER THE COMFORT OF REGRET.",
    "YOUR NEXT CHAPTER NEEDS YOUR PARTICIPATION."
];

const HIGHLIGHT_STOP_WORDS = new Set([
    'ABOUT', 'AFTER', 'AGAIN', 'ALSO', 'BEFORE', 'FROM', 'HAVE', 'INTO', 'KEEP',
    'LIFE', 'MAKE', 'MORE', 'NEVER', 'ONLY', 'OVER', 'THAN', 'THAT', 'THEIR',
    'THEM', 'THEN', 'THERE', 'THESE', 'THEY', 'THIS', 'THOSE', 'THROUGH',
    'TODAY', 'WITH', 'YOUR'
]);

const QUOTES = [
    ...ORIGINAL_QUOTES,
    ...EXTRA_QUOTES.map(quote => {
        const words = quote.match(/[A-Z]{4,}/g) || [];
        const highlights = words.filter(word => !HIGHLIGHT_STOP_WORDS.has(word)).slice(0, 2);
        return [quote, (highlights.length ? highlights : words.slice(0, 2)).join('|')];
    })
];


function createQuoteLayout(quote, highlightWords, regularFont, accentFont, measureText, options = {}) {
    const maxWidth = Math.max(1, Number(options.maxWidth) || 690);
    const requestedGap = Number(options.gap);
    const gap = Math.max(0, Number.isFinite(requestedGap) ? requestedGap : 14);
    const lineSpacing = Math.max(0, Number(options.lineSpacing) || 12);
    const normalize = word => String(word).toUpperCase().replace(/[^A-Z]/g, '');
    const words = String(quote).trim().split(/\s+/).filter(Boolean);
    const preferred = String(highlightWords || '').split('|').map(normalize).filter(Boolean)[0] || '';
    const ignored = new Set([
        'ABOUT', 'AFTER', 'AGAIN', 'BEFORE', 'FROM', 'HAVE', 'INTO', 'MAKE',
        'MORE', 'OVER', 'THAN', 'THAT', 'THEIR', 'THEM', 'THEN', 'THERE',
        'THESE', 'THIS', 'THOSE', 'WITH', 'YOUR'
    ]);

    let highlightIndex = words.findIndex(word => normalize(word) === preferred);
    if (highlightIndex < 0) {
        highlightIndex = words.findIndex(word => {
            const token = normalize(word);
            return token.length >= 5 && !ignored.has(token);
        });
    }

    const parts = [];
    words.forEach((word, wordIndex) => {
        const highlighted = wordIndex === highlightIndex;
        const font = highlighted ? accentFont : regularFont;
        const weight = highlighted ? 2 : 1;
        const widthOf = value => measureText(font, value) + weight * 2;
        let chunk = '';
        let firstChunk = true;

        for (const character of Array.from(word)) {
            const candidate = chunk + character;
            if (chunk && widthOf(candidate) > maxWidth) {
                parts.push({
                    word: chunk,
                    font,
                    weight,
                    width: widthOf(chunk),
                    gapBefore: firstChunk ? (parts.length ? gap : 0) : 0
                });
                firstChunk = false;
                chunk = character;
            } else {
                chunk = candidate;
            }
        }

        if (chunk) {
            parts.push({
                word: chunk,
                font,
                weight,
                width: widthOf(chunk),
                gapBefore: firstChunk ? (parts.length ? gap : 0) : 0
            });
        }
    });

    const lines = [];
    let line = [];
    let lineWidth = 0;
    for (const part of parts) {
        const partGap = line.length ? part.gapBefore : 0;
        const nextWidth = lineWidth + partGap + part.width;
        if (line.length && nextWidth > maxWidth) {
            lines.push(line);
            line = [part];
            lineWidth = part.width;
        } else {
            line.push(part);
            lineWidth = nextWidth;
        }
    }
    if (line.length) lines.push(line);

    const lineMetrics = lines.map(items => ({
        items,
        height: Math.max(...items.map(item => item.font.common.lineHeight)) + 8,
        width: items.reduce((sum, item, index) => sum + item.width + (index ? item.gapBefore : 0), 0)
    }));
    const totalHeight = lineMetrics.reduce((sum, item) => sum + item.height, 0)
        + Math.max(0, lineMetrics.length - 1) * lineSpacing;
    const maxLineWidth = Math.max(0, ...lineMetrics.map(item => item.width));

    return { lineMetrics, lineSpacing, totalHeight, maxLineWidth, gap, maxWidth };
}

function dateKey(value = new Date()) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error('A valid date is required to create the daily quote poster.');
    return date.toISOString().slice(0, 10);
}

function getDailyQuote(value = new Date()) {
    const key = dateKey(value);
    const [year, month, day] = key.split('-').map(Number);
    const utcDay = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
    const index = ((utcDay % QUOTES.length) + QUOTES.length) % QUOTES.length;
    const [quote, highlightWords] = QUOTES[index];
    return { quote, highlightWords, date: key, dayNumber: index + 1 };
}

function getQuoteByIndex(index, value = new Date()) {
    if (!Number.isInteger(index)) throw new Error('A whole-number quote index is required.');
    const key = dateKey(value);
    const normalizedIndex = ((index % QUOTES.length) + QUOTES.length) % QUOTES.length;
    const [quote, highlightWords] = QUOTES[normalizedIndex];
    return {
        quote,
        highlightWords,
        date: key,
        dayNumber: normalizedIndex + 1,
        quoteIndex: normalizedIndex,
    };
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

async function generateDailyActionPoster(value = new Date(), outputPath, options = {}) {
    const { Jimp, loadFont, measureText } = require('jimp');
    const path = require('node:path');
    const { SANS_128_WHITE, SANS_64_WHITE, SANS_32_WHITE } = require('jimp/fonts');
    const selectedQuote = Number.isInteger(options.quoteIndex)
        ? getQuoteByIndex(options.quoteIndex, value)
        : getDailyQuote(value);
    const { date, dayNumber, quote, highlightWords } = selectedQuote;
    const quoteIndex = Number.isInteger(selectedQuote.quoteIndex)
        ? selectedQuote.quoteIndex
        : dayNumber - 1;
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
    roundedRect(82, 250, 998, 1660, 68, [160, 174, 190, 80], 3);
    roundedRect(98, 266, 982, 1644, 60, [10, 13, 18, 210], 0);
    roundedRect(132, 360, 948, 1515, 56, [42, 44, 48, 240], 2);
    roundedRect(146, 374, 934, 1501, 48, [28, 30, 34, 235], 0);

    // Premium editorial typography with a separate hero accent word.
    const [baseQuoteFont, brandBaseFont, labelBaseFont] = await Promise.all([
        loadFont(SANS_128_WHITE),
        loadFont(SANS_64_WHITE),
        loadFont(SANS_32_WHITE)
    ]);

    const scaleFont = (font, factor) => {
        const scaleCoordinate = value => Math.round(value * factor);
        const scaleDimension = value => value === 0 ? 0 : Math.max(1, scaleCoordinate(value));
        const pages = font.pages.map(page => {
            const source = page.bitmap;
            const targetWidth = scaleDimension(source.width);
            const targetHeight = scaleDimension(source.height);
            const scaledPage = new Jimp({
                width: targetWidth,
                height: targetHeight,
                color: 0x00000000
            });
            const sourcePixels = source.data;
            const targetPixels = scaledPage.bitmap.data;
            for (let y = 0; y < targetHeight; y++) {
                const sourceY = Math.min(source.height - 1, Math.floor(y / factor));
                for (let x = 0; x < targetWidth; x++) {
                    const sourceX = Math.min(source.width - 1, Math.floor(x / factor));
                    const sourceOffset = (sourceY * source.width + sourceX) * 4;
                    const targetOffset = (y * targetWidth + x) * 4;
                    targetPixels[targetOffset] = sourcePixels[sourceOffset];
                    targetPixels[targetOffset + 1] = sourcePixels[sourceOffset + 1];
                    targetPixels[targetOffset + 2] = sourcePixels[sourceOffset + 2];
                    targetPixels[targetOffset + 3] = sourcePixels[sourceOffset + 3];
                }
            }
            return scaledPage;
        });
        const coordinateKeys = new Set(['x', 'y', 'xoffset', 'yoffset']);
        const dimensionKeys = new Set(['width', 'height', 'xadvance']);
        const chars = Object.fromEntries(Object.entries(font.chars).map(([key, glyph]) => [
            key,
            Object.fromEntries(Object.entries(glyph).map(([name, value]) => [
                name,
                typeof value === 'number' && coordinateKeys.has(name)
                    ? scaleCoordinate(value)
                    : typeof value === 'number' && dimensionKeys.has(name)
                        ? scaleDimension(value)
                        : value
            ]))
        ]));
        const kernings = Object.fromEntries(Object.entries(font.kernings || {}).map(([key, value]) => [
            key,
            { ...value, amount: typeof value.amount === 'number' ? scaleCoordinate(value.amount) : value.amount }
        ]));
        return {
            ...font,
            info: { ...font.info, size: Math.round((font.info?.size || 128) * factor) },
            common: {
                ...font.common,
                lineHeight: scaleDimension(font.common.lineHeight),
                base: scaleCoordinate(font.common.base),
                scaleW: pages[0].bitmap.width,
                scaleH: pages[0].bitmap.height
            },
            chars,
            kernings,
            pages
        };
    };

    const tintFont = (font, color) => ({
        ...font,
        pages: font.pages.map(page => {
            const tintedPage = page.clone();
            const data = tintedPage.bitmap.data;
            for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] > 0) {
                    data[i] = color[0];
                    data[i + 1] = color[1];
                    data[i + 2] = color[2];
                }
            }
            return tintedPage;
        })
    });

    const printHeavy = (target, font, text, x, y, weight = 1) => {
        for (let dy = 0; dy <= weight; dy++) {
            for (let dx = 0; dx <= weight; dx++) {
                target.print({ font, x: x + dx, y: y + dy, text });
            }
        }
    };

    // The text canvas sits fully inside the expanded inner card. Text is laid
    // out against its padded interior, then composited so glyphs cannot escape.
    const quoteCanvasWidth = 780;
    const quoteCanvasHeight = 640;
    const quoteAreaLeft = Math.round((width - quoteCanvasWidth) / 2);
    const quoteAreaTop = 735;
    const maxQuoteWidth = 690;
    const maxQuoteHeight = quoteCanvasHeight - 48;
    let fontScale = 0.96;
    let quoteLayout = null;
    let quoteRegularFont = null;
    let quoteAccentFont = null;

    while (fontScale >= 0.30) {
        quoteRegularFont = scaleFont(baseQuoteFont, fontScale);
        quoteAccentFont = tintFont(
            scaleFont(baseQuoteFont, Math.min(1.04, fontScale * 1.10)),
            accent
        );
        quoteLayout = createQuoteLayout(
            quote,
            highlightWords,
            quoteRegularFont,
            quoteAccentFont,
            measureText,
            {
                maxWidth: maxQuoteWidth,
                gap: Math.max(8, Math.round(14 * fontScale)),
                lineSpacing: Math.max(8, Math.round(13 * fontScale))
            }
        );

        if (quoteLayout.maxLineWidth <= maxQuoteWidth && quoteLayout.totalHeight <= maxQuoteHeight) break;
        fontScale = Math.round((fontScale - 0.035) * 1000) / 1000;
    }

    if (!quoteLayout
        || quoteLayout.maxLineWidth > maxQuoteWidth
        || quoteLayout.totalHeight > maxQuoteHeight) {
        throw new Error('The daily quote could not be fitted safely inside the MUSHII frame.');
    }

    const silverBrandFont = tintFont(scaleFont(brandBaseFont, 0.92), silver);
    const silverLabelFont = tintFont(labelBaseFont, silver);
    const quoteCanvas = new Jimp({
        width: quoteCanvasWidth,
        height: quoteCanvasHeight,
        color: 0x00000000
    });
    let cursorY = Math.round((quoteCanvasHeight - quoteLayout.totalHeight) / 2);

    for (const metric of quoteLayout.lineMetrics) {
        const lineWidth = metric.width;
        let cursorX = Math.round((quoteCanvasWidth - lineWidth) / 2);
        metric.items.forEach((item, index) => {
            if (index > 0) cursorX += item.gapBefore;
            const fontHeight = item.font.common.lineHeight;
            const textY = cursorY + Math.round((metric.height - fontHeight) / 2) - 4;
            printHeavy(quoteCanvas, item.font, item.word, cursorX, textY, item.weight);
            cursorX += item.width;
        });
        cursorY += metric.height + quoteLayout.lineSpacing;
    }

    // Composite through a fixed-size viewport: even unexpected glyph offsets
    // are clipped at the panel boundary rather than bleeding beyond the frame.
    image.composite(quoteCanvas, quoteAreaLeft, quoteAreaTop);

    // Fine lime corner ticks add a restrained editorial signature.
    roundedRect(160, 770, 168, 824, 4, [190, 242, 55, 170], 0);
    roundedRect(912, 1285, 920, 1339, 4, [190, 242, 55, 170], 0);

        // Use the supplied MUSHII neon sprout as the primary brand mark.
    const logoPath = path.join(__dirname, '..', 'assets', 'branding', 'mushii-sprout.png');
    const logo = await Jimp.read(logoPath);
    logo.resize({ w: 260, h: 180 });
    image.composite(logo, Math.round((width - logo.bitmap.width) / 2), 385);

    const brand = 'MUSHII';
    const brandWidth = measureText(silverBrandFont, brand) + 3;
    printHeavy(image, silverBrandFont, brand, Math.round((width - brandWidth) / 2), 575, 1);

    // Metadata is quiet silver; the quote remains the unmistakable hero.
    image.print({ font: silverLabelFont, x: 250, y: 665, text: 'OFFICIAL DAILY QUOTE' });
    image.print({ font: silverLabelFont, x: 700, y: 665, text: date });

    // A vivid short divider reinforces the premium MUSHII accent color.
    roundedRect(450, 715, 630, 724, 5, [190, 242, 55, 255], 0);

    const footer = 'THINK CLEAR  /  MOVE WITH PURPOSE';
    const footerWidth = measureText(silverLabelFont, footer);
    image.print({
        font: silverLabelFont,
        x: Math.round((width - footerWidth) / 2),
        y: 1460,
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
    return { buffer, path: outputPath || null, date, headline: quote, dayNumber, quoteIndex };
}
module.exports = { QUOTES, getDailyQuote, getQuoteByIndex, createQuoteLayout, generateDailyActionPoster };
