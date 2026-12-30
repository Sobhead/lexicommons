// This copy's own version numbers and what each brought, newest first: Settings → About. (The ?v= on its files is the build, not this.)
export const RELEASES = [
  {
    version: "1.6.5",
    name: "Quieter",
    notes: ["No more beep when you get something right. It got higher with every right answer in a row"],
  },
  {
    version: "1.6.4",
    name: "How to remember it",
    notes: [
      "Tap Not yet on a letter and it stays: you see the picture to remember it by, bigger, and hear it again. Got it goes on",
      "Mix letters up in Match and their pictures show at the end",
      "The picture no longer shows when you knew the letter",
    ],
  },
  {
    version: "1.6.3",
    name: "Sound after",
    notes: ["Letter cards stay quiet while you think. The sound plays when you tap Show how it's said, right before I knew it or Not yet"],
  },
  {
    version: "1.6.2",
    name: "Letters first",
    notes: [
      "Hiragana and Katakana are two big buttons at the top of Home and Study. Each one starts what it has for today: letters to review and new ones",
      "Fixed: new letters never came once you had 8 or more to go over. Now every session brings up to 5 new ones until you reach your number for the day",
      "Letters come back after 1 day, then 3, 7, 14 and 30 days, then months. Before, the same ones could be back nearly every day. One wrong answer and it starts again",
      "A new letter is asked twice in the session you meet it, the second time by typing it",
      "The Letters page shows how many come back today, tomorrow and later",
    ],
  },
  {
    version: "1.6.1",
    name: "Letters that come back",
    notes: [
      "Practice all the letters you know, from the Letters page. Every one is asked once, the ones you need most first",
      "Fixed: a letter session could be the same one or two letters every time, while others you'd learned never came up. Now the ones you haven't seen for longest fill it",
      "Letters come back on their day from 4 in the morning, not at the exact minute you learned them",
      "Tap a letter to see how far it is to mastered: right on 3 different days within 30 days. Mastered letters turn gold. One wrong answer and you have to earn it again",
      "It also says when the letter comes back",
    ],
  },
  {
    version: "1.6",
    name: "The mistake book",
    notes: [
      "Mistake book, under Training on Study. Every word, letter and sentence you get wrong lands in it by itself, with the wrong ones from before too",
      "Get one right on two different days and it's out. It counts anywhere in the app",
      "Fix now asks only your mistakes, up to ten at a time",
      "It shows what you answered next to the right answer. Tap one to see it explained",
      "10 coins for each mistake you fix",
      "Fixed: some buttons did nothing when pressed, like Practice letters on the Letters page, and Next and Done after a story",
    ],
  },
  {
    version: "1.5",
    name: "Tiny stories",
    notes: [
      "24 stories, under Training on Study. Each one uses only words from lessons you've finished, and a new one opens every few lessons",
      "Every line is said out loud, and the people in them have different voices",
      "Tap a word for its meaning, or Show English for the whole line",
      "Once in each story you choose what someone says. At the end there are two questions, and you can hear it all again",
      "The first time you finish a story you get 100 coins",
    ],
  },
  {
    version: "1.4",
    name: "Quests and speed",
    notes: [
      "Three daily quests on Home, new ones every day. Each pays 30 coins, and all three give you a chest",
      "Speed round, under Training on Study: 60 seconds of the letters you know. Beat your best for coins, and win medals at 10, 20, 30 and 40",
      "Big prizes for gold letters: all basic hiragana or katakana gold gives 500 coins and an outfit you can't buy, every letter gold gives 1,000",
      "The Letters page says which row is closest to gold",
    ],
  },
  {
    version: "1.3",
    name: "Letters you can see",
    notes: [
      "Every hiragana and katakana letter is a picture now, with a trick for how it's said. You see it when a letter is new and when you miss one",
      "A Letters page, under Training on Study: tap any letter for its picture, its sound and words with it",
      "Letters turn gold once you really know them. A whole row of gold pays 100 coins",
      "Read real words made only of letters you know",
      "Lookalikes: シ or ツ, ぬ or め, る or ろ, side by side until you can tell them apart",
    ],
  },
  {
    version: "1.2.7",
    name: "Clear letters",
    notes: [
      "The basic hiragana and katakana are said by a real person now",
      "The other sounds (が, ぱ, きゃ and so on) have a new, clearer voice",
      "Letters are as loud as the words in lessons",
    ],
  },
  {
    version: "1.2.6",
    name: "Know where you are",
    notes: [
      "Every lesson has a number and a name: on Study, on the path and at the top while you play",
      "Finished lessons get a check, and the end of a lesson says what's next",
      "Start lessons over: Settings → Study. Letters, kanji, XP, coins and streak stay, and you can bring your old lessons back",
      "Short words are recorded again at a normal pace, not dragged out",
    ],
  },
  {
    version: "1.2.5",
    name: "A real voice",
    notes: [
      "Every Japanese word and sentence is recorded again in a natural voice, with the right melody",
      "A few words that were said wrong are fixed: 残る, 残ります, 残っています, 飲まない, 乗った and 見つける",
      "A tiny pause where a sentence has a comma",
    ],
  },
  {
    version: "1.2.4",
    name: "One thing at a time",
    notes: [
      "Japanese lessons are split up: one point each, never more than 4 new words",
      "Lesson 1 is just the drinks. Grammar comes after, a little at a time",
      "New words come by themselves before they're in a sentence, and lessons are shorter",
      "Lessons you finished stay finished",
    ],
  },
  { version: "1.2.3", name: "Stays open", notes: ["The app opens even when Cloudflare's free daily limit is used up", "Updates use far less of that limit"] },
  { version: "1.2.2", name: "Your pace", notes: ["Pick how many new letters, kanji and words you get a day: Study → New per day"] },
  {
    version: "1.2.1",
    name: "Nothing gets away",
    notes: [
      "Hiragana and katakana: letters you miss come back in the same round and the next one, and no new ones until you know them",
      "Kanji you miss come back before the end too, and are first in line after",
    ],
  },
  {
    version: "1.2",
    name: "The training update",
    notes: [
      "Boss fights: once a week Tinta comes back dressed up with every word you missed. Win its outfit",
      "A kanji trainer: the first 100, traced with your finger, each with a trick, coming back before you forget",
      "Prove it: a typing and listening test for each unit, for a gold star",
      "Hands-free: it talks, you answer out loud. For the bus or bed",
      "4 word packs that build up word by word: food, games, anime and travel",
      "Typing and speaking pay double XP, and anything due for review pays extra",
    ],
  },
  {
    version: "1.1",
    name: "The coin update",
    notes: [
      "Coins: every XP you've ever won is a coin too",
      "A shop: streak freezes, mystery chests, double or nothing, outfits for Tinta and 8 new themes",
      "Japanese blackjack against Tinta, with the numbers read out loud",
      "Ranks, from Rookie to Shogun",
      "2 more secret themes in chests",
      "A reminder every hour until your daily goal is done",
    ],
  },
  { version: "1.0", name: "The addictive update", notes: ["XP, combos, levels, the daily goal and chests", "A streak with no mercy", "Recordings for every Japanese word and sentence"] },
];
export const VERSION = RELEASES[0].version;
