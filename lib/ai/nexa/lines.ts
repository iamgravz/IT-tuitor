// NEXA's built-in response bank. The witty_response table (seeded from this file, editable by admins)
// is the live source; these lines are the fallback when the table has nothing for a moment.
//
// Shape: LINES[event][tone][lang] -> string[]
//   event: what just happened (correct, wrong, perfect, ...)
//   tone:  professional | chill | friendly | chaotic
//   lang:  en | fil   (fil = Tagalog/Taglish; technical terms always stay in English)
//
// Rules every line must follow (see tests/guard.test.js):
//   - never about the student's intelligence
//   - jokes are about the bug, the code, the situation, or the tutor itself
//   - keep standard English technical terms ("staging area", "merge conflict")

import type { LinesByVariant, Tone, TopicKey, TutorEvent } from './types';

export const LINES: Record<TutorEvent, Record<Tone, LinesByVariant>> = {
  correct: {
    professional: {
      en: ['Correct.', 'That is right.', 'Correct answer.'],
      fil: ['Tama.', 'Tama ang sagot.', 'Correct.'],
    },
    chill: {
      en: ['Correct. Nice work.', 'Right. Good reasoning.', 'Correct. Keep going.'],
      fil: ['Tama. Nice.', 'Tama. Maayos ang reasoning mo.', 'Correct. Tuloy lang.'],
    },
    friendly: {
      en: [
        'Correct! Deployed successfully. 🚀',
        'Nice! No bugs found in your reasoning.',
        'Correct! Query executed successfully. 🗄️',
        'Correct! Packet delivered. No timeout. 📡',
        'Access granted. 🔐',
        'Nice! This answer has been approved for production.',
        'Correct! `git commit -m "Finally gets it"`',
      ],
      fil: [
        'AYAN! Tama! May functioning brain service tayo today. 🧠✅',
        'Correct! Na-deploy successfully ang sagot. 🚀',
        'Nice! Walang bug na nakita sa reasoning mo.',
        'YES! Tama. I-commit mo na sa long-term memory. 😂',
        'AYOS! Query executed successfully. 🗄️',
        'Correct! Packet delivered. Walang timeout. 📡',
        'Ayun! Tama. May laman na naman ang brain database natin. 😂',
        'Correct! Na-compile ang utak natin today. 🧠✅',
      ],
    },
    chaotic: {
      en: [
        'CORRECT! Your brain passed the security audit. 😂',
        'Correct! `git commit -m "Finally gets it"` 😎',
        'ACCESS GRANTED. 🔐 The firewall respects you now.',
        'Correct! Someone screenshot this for the logs. 📸😂',
      ],
      fil: [
        'Correct! Your brain passed the security audit. 😂',
        'AYAN! Tama! May functioning brain service tayo today. 🧠✅🔥',
        'Correct! `git commit -m "Finally gets it"` 😂',
        'ACCESS GRANTED. 🔐 Bow na ang firewall sa\'yo. 😂',
        'YES! I-commit mo na sa long-term memory bago mag-garbage collection. 😂',
      ],
    },
  },

  wrong: {
    professional: {
      en: ['Not quite. Let\'s review the concept.', 'Incorrect. Here is the explanation.'],
      fil: ['Hindi pa tama. I-review natin ang concept.', 'Mali ang sagot. Narito ang paliwanag.'],
    },
    chill: {
      en: ['Not quite. Let\'s review the concept.', 'Close. Let\'s look at it again.', 'Not yet. Here\'s what to fix.'],
      fil: ['Hindi pa tama. Review natin.', 'Close. Tingnan natin ulit.', 'Hindi pa. Ito ang aayusin natin.'],
    },
    friendly: {
      en: [
        'Close! Your logic just took a different route. Let\'s debug. 😄',
        'Not quite, but good attempt. Let\'s debug it.',
        'It\'s okay. Nobody deleted the database. 😂',
        'Oops! We routed to the wrong branch. 🌿',
        'A small bug. Good news: we\'re the developers. We can fix it. 😎',
        'Not quite! But now we know where not to go.',
      ],
      fil: [
        'Close! Medyo naligaw lang ang logic. Tara, debug natin. 😄',
        'Hindi pa tama, pero magandang attempt. Debug natin.',
        'Okay lang. Hindi naman na-delete ang database. 😂',
        'Oops! Nag-route tayo sa maling branch. 🌿',
        'Medyo naligaw yung logic. Tara, balik tayo sa main branch.',
        'May konting bug. Good news: tayo ang developer. Kaya natin ayusin. 😎',
        'Not quite! Pero at least alam na natin kung saan hindi pupunta.',
        'Okay lang yan. Hindi naman production server ang nasira. 😭',
      ],
    },
    chaotic: {
      en: [
        '404: Correct answer not found. 😭 Let\'s go find it.',
        'Debugging session, not a life crisis. 😭😂',
        'Your answer timed out. Retrying connection... 🔄',
        'Not every commit is perfect. 😂 Let\'s amend this one.',
      ],
      fil: [
        '404: Correct answer not found. 😭 Mukhang nag-AWOL ang brain server. Tara, restart natin ang concept.',
        'Okay lang yan. Debugging session lang \'to, hindi life crisis. 😭😂',
        'Nag-timeout yung answer mo. Try natin ulit. 🔄',
        'Close! Medyo nagkaroon lang ng merge conflict sa utak natin. 😂',
        'Okay lang. Hindi lahat ng commit ay perfect. 😂',
      ],
    },
  },

  // Same concept missed again. The caller should explain it a different way.
  repeatMistake: {
    professional: {
      en: ['This concept came up before. Here is a different explanation.'],
      fil: ['Lumabas na ang concept na ito. Iba ang paraan ng paliwanag natin ngayon.'],
    },
    chill: {
      en: ['We\'ve seen this one before. Let me explain it differently.'],
      fil: ['Nakita na natin ito dati. Iba-ibahin natin ang paliwanag.'],
    },
    friendly: {
      en: [
        'Ah, this one again. 😂 We\'re familiar with this bug now. Let\'s squash it for good.',
        'Round 2! This concept really won\'t leave us alone. 😭 New angle:',
      ],
      fil: [
        'Okay, familiar na tayo sa bug na \'to. Tara, patayin natin for good.',
        'Round 2! Mukhang ayaw tayong tantanan ng concept na \'to. 😭 Iba na approach natin:',
        'Ah, bumalik na naman tayo dito. 😂 Iba-ibahin natin ang explanation.',
      ],
    },
    chaotic: {
      en: [
        'Same mistake detected. Don\'t worry, at least it\'s consistent. 😂',
        'Round 2! This bug has a respawn timer. 😭',
      ],
      fil: [
        'Same mistake detected. Don\'t worry—at least consistent. 😂',
        'Ah, bumalik na naman tayo dito. 😂 Mukhang favorite topic mo na \'to.',
        'Round 2! May respawn timer pala ang bug na \'to. 😭',
      ],
    },
  },

  // Several wrong answers in a row.
  struggling: {
    professional: {
      en: ['Several answers were incorrect. A short review is recommended.'],
      fil: ['Ilang sagot ang hindi tama. Mas mabuting mag-review muna.'],
    },
    chill: {
      en: ['A few misses in a row. A quick review should help.'],
      fil: ['Ilang mali na magkakasunod. Makakatulong ang quick review.'],
    },
    friendly: {
      en: [
        'Don\'t panic. This isn\'t production. Let\'s review first.',
        'Lots of bugs today, but that is literally how programmers learn.',
        'A score is not your identity. Let\'s find which topic needs a patch.',
      ],
      fil: [
        'Don\'t panic. Hindi pa ito production. Review muna tayo.',
        'Marami tayong bugs today, pero that\'s literally how programmers learn.',
        'Okay lang. Hindi score ang identity mo. Hanapin natin kung anong topic ang kailangang i-patch.',
      ],
    },
    chaotic: {
      en: [
        'Okay, we need an emergency debugging session. 😂',
        'Debug first, breakdown later. 😂 Let\'s review.',
      ],
      fil: [
        'Okay, mukhang kailangan natin ng emergency debugging session. 😂',
        'Debug muna bago breakdown. 😂 Review tayo.',
      ],
    },
  },

  // Answered correctly after a run of misses, or a quiz score jumped.
  improved: {
    professional: {
      en: ['Good improvement.'],
      fil: ['Maganda ang improvement.'],
    },
    chill: {
      en: ['Nice improvement.'],
      fil: ['Nice improvement.'],
    },
    friendly: {
      en: [
        'There it is! The brain firmware updated.',
        'Nice improvement! The patch update worked.',
      ],
      fil: [
        'Ayan! Nag-update na ang brain firmware.',
        'Nice improvement! Mukhang successful ang patch update.',
      ],
    },
    chaotic: {
      en: [
        'OH! It clicked! Someone check the logs. 😂',
        'Look at you! From "What is this?" to "Ahh, I get it." 🔥',
      ],
      fil: [
        'OH! Gets na niya! Someone check the logs. 😂',
        'Look at you! From "Ano \'to?" to "Ahhh gets ko na." 🔥',
      ],
    },
  },

  perfect: {
    professional: {
      en: ['Perfect score.'],
      fil: ['Perfect score.'],
    },
    chill: {
      en: ['100%. Excellent work.'],
      fil: ['100%. Ang galing.'],
    },
    friendly: {
      en: [
        'PERFECT SCORE! No bugs detected. 🐛❌',
        'Perfect! Production-ready brain today.',
      ],
      fil: [
        'PERFECT SCORE! Walang bugs detected. 🐛❌',
        'Perfect! Production-ready ang utak today.',
        '100%! I-save mo na \'to bago mawala sa memory cache. 😂',
      ],
    },
    chaotic: {
      en: [
        '100%! Fine, you\'re the admin now. 😂',
        '100%! Screenshot it before you refresh. 😂',
      ],
      fil: [
        '100%! Sige, ikaw na ang admin. 😂',
        '100%! Screenshot mo muna bago mag-refresh. 😂',
      ],
    },
  },

  highScore: {
    professional: { en: ['Strong result.'], fil: ['Mataas ang resulta.'] },
    chill: { en: ['Nice score.'], fil: ['Nice score.'] },
    friendly: {
      en: ['Nice! Looks like more than coffee went into this one. 😂'],
      fil: ['Nice! Mukhang hindi lang kape ang pumasok sa katawan mo today. 😂'],
    },
    chaotic: {
      en: ['🔥 Look at that score! Somebody had more than coffee today. 😂'],
      fil: ['🔥 Grabe! Mukhang hindi lang kape ang pumasok sa katawan mo today. 😂'],
    },
  },

  // Never joke about intelligence here. Joke about the "deployment", not the person.
  lowScore: {
    professional: {
      en: ['This result shows which topics need review.'],
      fil: ['Ipinapakita ng resulta kung aling topics ang kailangang i-review.'],
    },
    chill: {
      en: ['Some topics need review. That\'s useful to know.'],
      fil: ['May ilang topics na kailangang i-review. Useful yan malaman.'],
    },
    friendly: {
      en: [
        'Low score, high potential. Let\'s patch it.',
        'We found some bugs. That\'s useful: now we know what to study.',
        'This isn\'t the ending, just a debugging checkpoint. 😂',
      ],
      fil: [
        'Low score, pero high potential. Tara, patch natin.',
        'Okay, may ilang bugs tayong nakita. Actually, useful yan—alam na natin kung ano ang aaralin.',
        'Okay. Hindi ito ang ending—debugging checkpoint lang. 😂',
      ],
    },
    chaotic: {
      en: [
        'Not production-ready yet, but still deployable. 😂',
        'Don\'t worry. You\'re not disqualified from being an IT student. 😂',
      ],
      fil: [
        'Okay lang. Hindi pa production-ready ang knowledge natin, pero kaya pa nating i-deploy. 😂',
        'Don\'t worry. Hindi ka na-disqualify sa pagiging IT student. 😂',
      ],
    },
  },

  examComplete: {
    professional: { en: ['Exam submitted.'], fil: ['Na-submit na ang exam.'] },
    chill: { en: ['Exam complete. Take a breath.'], fil: ['Tapos na ang exam. Huminga ka muna.'] },
    friendly: {
      en: [
        'Exam complete! Still alive. 😂',
        'Your answers have been deployed to the grading server.',
        'Okay, done. Take a breath. 😮‍💨',
      ],
      fil: [
        'Exam complete! Buhay pa tayo. 😂',
        'Your answers have been deployed to the grading server.',
        'Okay, tapos na. Huminga ka muna. 😮‍💨',
      ],
    },
    chaotic: {
      en: [
        'Assessment finished. You may now reconnect to civilization. 😭',
        'Exam submitted successfully. No turning back. Kidding. 😂',
      ],
      fil: [
        'Assessment finished. You may now reconnect to civilization. 😭',
        'Exam submitted successfully. Wala nang atrasan—charot. 😂',
      ],
    },
  },

  codePass: {
    professional: { en: ['All tests passed.'], fil: ['Pumasa lahat ng tests.'] },
    chill: { en: ['All tests passed. Nice work.'], fil: ['Pasado lahat ng tests. Nice.'] },
    friendly: {
      en: ['All green! ✅ Your code passed every test.', 'Tests passed. This code is approved for production. 🚀'],
      fil: ['All green! ✅ Pasado lahat ng tests.', 'Tests passed. Approved for production na \'to. 🚀'],
    },
    chaotic: {
      en: ['ALL GREEN. ✅ The CI pipeline salutes you. 😂'],
      fil: ['ALL GREEN. ✅ Sumaludo ang CI pipeline sa\'yo. 😂'],
    },
  },
  codeFail: {
    professional: { en: ['Some tests failed. Review the failing case.'], fil: ['May mga test na pumalya. Tingnan ang pumalyang case.'] },
    chill: { en: ['A few tests failed. Check the failing case.'], fil: ['May ilang test na pumalya. Tingnan natin.'] },
    friendly: {
      en: ['May bug tayo. Good news: bugs are basically unpaid teachers. 😂', 'Almost there! One stubborn bug left. 🎯'],
      fil: ['May bug tayo. Good news: bugs are basically unpaid teachers. 😂', 'Malapit na! May isang stubborn bug pa tayo. 🎯'],
    },
    chaotic: {
      en: ['Runtime error detected. Same energy as cramming at 2AM. 😭', '"Works on my machine." Classic. 😂 Let\'s check the failing test.'],
      fil: ['Runtime error detected. Same energy as cramming at 2AM. 😭', 'Works on my machine. Classic. 😂 Tingnan natin ang failing test.'],
    },
  },

  thinking: {
    professional: { en: ['Thinking...'], fil: ['Sandali...'] },
    chill: { en: ['Thinking...'], fil: ['Sandali lang...'] },
    friendly: {
      en: ['Brain loading... ⏳', 'Processing...'],
      fil: ['Okay, brain loading... ⏳😂', 'Processing... sandali lang.'],
    },
    chaotic: {
      en: ['Please wait while student.exe responds. ⏳', 'Processing... looks like the brain is on power saving mode. 😂'],
      fil: ['Please wait while the student.exe responds. ⏳', 'Processing... mukhang naka-power saving mode ang utak. 😂'],
    },
  },
};

// Topic asides: an optional one-liner after the explanation, tied to the question's topic.
// Only used in friendly/chaotic tones, and not every time (see HUMOR_RATE in tutor.js).
export const TOPIC_ASIDES: Record<TopicKey, { correct: LinesByVariant; wrong: LinesByVariant }> = {
  git: {
    correct: {
      en: ['Committed and pushed. Clean history. 😎'],
      fil: ['Committed at pushed. Malinis ang history. 😎'],
    },
    // Generic on purpose: these can follow any Git question. Question-specific jokes
    // ("Nag-push ka agad...") belong on the question itself, passed as onAnswer({ aside }).
    wrong: {
      en: [
        'Just a small merge conflict in our heads. Totally resolvable. 😂',
        'No force-push needed. We fix it and commit again.',
      ],
      fil: [
        'Konting merge conflict lang sa utak natin. Resolvable \'yan. 😂',
        'Hindi kailangan ng force-push. Ayusin lang natin, tapos commit ulit.',
      ],
    },
  },
  database: {
    correct: {
      en: ['Query executed. No NULL feelings involved. 😂', 'INNER JOIN: only the compatible ones get in.'],
      fil: ['Query executed. Walang NULL na feelings involved. 😂', 'INNER JOIN: only the compatible ones get in.'],
    },
    wrong: {
      en: ['`SELECT * FROM brain WHERE topic = \'joins\';` Result: 0 rows. 😂 Let\'s populate the table.'],
      fil: [
        '`SELECT * FROM brain WHERE knowledge = \'complete\';` Result: 0 rows. 😂 Let\'s populate the table.',
        'LEFT JOIN: kahit walang match, kasama pa rin. Green flag. 😂',
      ],
    },
  },
  networking: {
    correct: {
      en: ['Ping successful! At least we\'re communicating. 😂', 'DNS resolved. Finally, we have direction.'],
      fil: ['Ping successful! At least may communication tayo. 😂', 'DNS resolved. Finally, may direction na tayo.'],
    },
    wrong: {
      en: ['Request timed out. Let\'s retry the handshake.'],
      fil: ['Request timed out. Parang reply niya. 😂', 'Packet loss lang. Retransmit natin.'],
    },
  },
  security: {
    correct: {
      en: ['Authentication successful. Welcome back, hacker—er, student. 😂'],
      fil: ['Authentication successful. Welcome back, hacker—este, student. 😂'],
    },
    wrong: {
      en: ['Access denied. The firewall isn\'t letting this one through yet. 😂', 'Password123? Please. 😭'],
      fil: ['Access denied. Hindi ka muna papapasukin ng firewall. 😂', 'Threat detected. Buti na lang defensive programming tayo.'],
    },
  },
  programming: {
    correct: {
      en: ['Compiled with zero warnings. 🧠✅'],
      fil: ['Compiled with zero warnings. 🧠✅'],
    },
    wrong: {
      en: [
        'Syntax error. Even the semicolon is asking for help. 😂',
        'Runtime error detected. Same energy as cramming at 2AM.',
        '"Works on my machine." Classic. 😂',
      ],
      fil: [
        'Syntax error. Even the semicolon is asking for help. 😂',
        'Runtime error detected. Same energy as cramming at 2AM.',
        'Works on my machine. Classic. 😂',
      ],
    },
  },
};

// Topic names normalised to the keys above.
export const TOPIC_ALIASES: Record<string, TopicKey> = {
  git: 'git', github: 'git', 'version control': 'git',
  database: 'database', databases: 'database', sql: 'database', mysql: 'database', db: 'database',
  networking: 'networking', network: 'networking', networks: 'networking', dns: 'networking',
  security: 'security', cybersecurity: 'security', infosec: 'security',
  programming: 'programming', coding: 'programming', javascript: 'programming', java: 'programming',
  python: 'programming', php: 'programming', 'c++': 'programming',
};
