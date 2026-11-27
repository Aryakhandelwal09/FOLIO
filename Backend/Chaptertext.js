// Generates placeholder chapter text for the reading screen.
//
// These are demo books (12 of the 18 are invented for this project), so
// there's no real manuscript to serve. Rather than showing an empty reader
// or lorem ipsum, this deterministically generates genre-flavored prose —
// same book always produces the same chapters (seeded by book id + title),
// so progress tracking and page numbers stay stable across sessions.

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

const BANKS = {
  fantasy: {
    subjects: ["the old cartographer", "the border guard", "a nameless apprentice", "the last archivist", "the exiled cousin of the throne"],
    objects: ["a map that redrew itself overnight", "a coin with no face stamped on it", "the citadel's third gate", "a debt owed to no one living", "the empire's only unburned tower"],
    actions: ["had not spoken of it since the winter court", "kept the truth folded like a letter never sent", "knew the price of asking twice", "had already guessed what the silence meant", "understood, too late, what the maps had been hiding"],
    atmosphere: ["Rain moved over the border like something deciding whether to stay.", "The torches along the wall burned lower than they should have.", "Somewhere below the keep, a bell rang for no one.", "The ink on the old treaty had begun, impossibly, to fade."],
  },
  scifi: {
    subjects: ["the systems engineer", "the last technician on the ring", "a junior analyst", "the ship's only remaining navigator", "the woman who wrote the original code"],
    objects: ["a signal repeating from a station that shouldn't exist", "the traffic model's newest and strangest prediction", "an override no one remembered authorizing", "the reactor's second, unlisted core", "a message sent from six days in the future"],
    actions: ["ran the numbers twice before believing them", "flagged it and waited for someone senior to explain", "understood the anomaly wasn't a bug at all", "had seen this pattern once before, and it hadn't ended well", "decided, finally, to stop asking permission"],
    atmosphere: ["The station lights dimmed on a schedule no one had set.", "Somewhere in the hull, something that shouldn't hum was humming.", "The console blinked once, patient, like it was waiting to be believed.", "Outside the viewport, the stars had started arriving late."],
  },
  mystery: {
    subjects: ["the detective", "the forensic accountant", "the quiz-show researcher", "the cold-case volunteer", "the retired archivist"],
    objects: ["a name crossed out in three different ledgers", "a receipt dated after the funeral", "a signature that matched, and shouldn't have", "the missing page from an otherwise ordinary file", "a phone call logged at an hour no one could explain"],
    actions: ["read it a second time, certain there was a mistake", "began to suspect the mistake was the point", "made a list of who benefited from being believed", "realized the alibi was true, and that was the problem", "understood the case had never really been closed"],
    atmosphere: ["The office had gone quiet in the particular way offices do after bad news.", "Somewhere down the hall, a drawer that should have been locked wasn't.", "The coffee had gone cold an hour ago and no one had noticed.", "The rain outside made the old file room feel smaller than it was."],
  },
  classic: {
    subjects: ["she", "the young governess", "our narrator", "the elder daughter", "the gentleman in question"],
    objects: ["a letter that would not be answered", "a fortune considerably smaller than rumor suggested", "an invitation no one quite believed was sincere", "a secret kept out of kindness, and then out of habit", "a promise made in haste and regretted at leisure"],
    actions: ["said nothing, which was itself an answer", "began to understand what her silence had cost her", "resolved, privately, to think no more of it", "found that pride, once wounded, is slow to forgive", "realized that propriety and happiness rarely traveled the same road"],
    atmosphere: ["The drawing room, that evening, felt smaller than usual.", "A light rain kept the household indoors longer than anyone wished.", "The candles had burned low before anyone thought to speak plainly.", "It was, all things considered, an awkward sort of evening."],
  },
  romance: {
    subjects: ["she", "the restorer", "the matchmaker", "he", "the two of them"],
    objects: ["a shared ladder and no good reason to still be holding it", "a letter meant for someone else entirely", "the last quiet hour before the deadline", "an argument that had stopped being about the building", "a silence that had started to feel like agreement"],
    actions: ["pretended not to notice, and failed", "found the distance between them harder to maintain than expected", "said the wrong thing, and meant every word of it", "realized the argument had been an excuse for weeks", "stopped pretending this was only about the work"],
    atmosphere: ["The afternoon light did the building no favors, and them even fewer.", "Somewhere below, the sea kept time better than either of them did.", "The seaside library smelled of dust and, faintly, of decisions being made.", "It was, they both privately agreed, a very inconvenient time to feel this."],
  },
  nonfiction: {
    subjects: ["the researcher", "the author", "one long-term study", "the interview subject", "the data"],
    objects: ["a pattern that repeated across three unrelated cities", "an assumption the field had never seriously questioned", "a room's dimensions and what they quietly implied", "a river that had been rerouted twice in one century", "a habit the subjects themselves hadn't noticed"],
    actions: ["kept surfacing in the data long after it was expected to", "suggested something the literature had mostly overlooked", "was harder to explain away than anyone anticipated", "pointed, again, toward the same uncomfortable conclusion", "changed how the whole project needed to be framed"],
    atmosphere: ["The archive was quieter than the subject deserved.", "Three separate cities, it turned out, told the same story.", "The notes from the first interview already hinted at what was coming.", "It took another full year to be sure it wasn't a coincidence."],
  },
};

function paragraph(rng, bank) {
  const sentenceCount = 3 + Math.floor(rng() * 2);
  const sentences = [];
  for (let i = 0; i < sentenceCount; i++) {
    const subject = pick(rng, bank.subjects);
    const object = pick(rng, bank.objects);
    const action = pick(rng, bank.actions);
    if (i === 0 && rng() > 0.5) {
      sentences.push(pick(rng, bank.atmosphere));
    } else {
      const capSubject = subject.charAt(0).toUpperCase() + subject.slice(1);
      sentences.push(`${capSubject}, faced with ${object}, ${action}.`);
    }
  }
  return sentences.join(" ");
}

const CHAPTER_TITLES = [
  "A Beginning", "What Came After", "The Turn", "Small Consequences",
  "What the Evening Held", "A Difficult Question", "The Longer Way Round",
  "What Wasn't Said", "An Unexpected Arrival", "The Weight of It",
];

function generateBookContent(book, chapterCount = 3) {
  const rng = mulberry32(hashSeed(book.title + "::" + book.id));
  const bank = BANKS[book.genre] || BANKS.classic;
  const chapters = [];

  for (let c = 1; c <= chapterCount; c++) {
    const paragraphCount = 4 + Math.floor(rng() * 3);
    const paragraphs = [];

    // Chapter 1 opens by grounding the reader in the book's actual premise.
    if (c === 1) paragraphs.push(book.synopsis);

    for (let p = 0; p < paragraphCount; p++) {
      paragraphs.push(paragraph(rng, bank));
    }

    chapters.push({
      chapterNumber: c,
      title: `Chapter ${c}: ${pick(rng, CHAPTER_TITLES)}`,
      paragraphs,
    });
  }

  return chapters;
}

module.exports = { generateBookContent };