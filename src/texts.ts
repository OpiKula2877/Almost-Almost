export interface DebtTexts { tight: string; comfy: string; lost: string }

export const INTRO =
  "Hey kid, it's your Uncle Rudy. You owe me money. Don't remember? I do. " +
  "I left you a slot machine. Spin it, pay me on time, keep your knees.";

/** One entry for each of the 12 debts. */
export const RUDY: DebtTexts[] = [
  {
    tight: 'I counted it twice. There was a button in there. I kept the button.',
    comfy: "Look at you, paying like an adult. I almost feel bad about the next one. Almost.",
    lost: "First payment. FIRST. I've seen goldfish with better credit.",
  },
  {
    tight: 'The envelope was warm and damp. I have questions. I will not ask them.',
    comfy: "Money to spare, huh? That's a dangerous thing to let me know.",
    lost: "It was fifty bucks. My barber owes me more and he's dead.",
  },
  {
    tight: 'You paid with coins. My guy Petey had to carry them. He has a bad back now. That is on you.',
    comfy: 'My accountant smiled today. He never smiles. We are all a little scared.',
    lost: 'Petey is on his way. Be nice to Petey. He cries afterwards.',
  },
  {
    tight: 'Cut it close again. You know what else gets cut close? Never mind. Good job.',
    comfy: 'I told your mother you are doing well. She said "who?" Families, right?',
    lost: "I'm not angry. I'm disappointed. Petey is angry.",
  },
  {
    tight: 'I had the van running and everything. Gas is not cheap, kid. It goes on your tab.',
    comfy: 'I bought a boat with your money. I named it after you. "Sucker II".',
    lost: 'Good news: you are getting a free ride in a van. Bad news: the rest.',
  },
  {
    tight: 'Halfway there and sweating already? I can smell it through the phone.',
    comfy: 'Halfway! I got you a cake. Then I ate it. It was about the thought.',
    lost: "Halfway is still zero. That's not math, that's Rudy.",
  },
  {
    tight: 'A neighbour called. Something about screaming and a chainsaw. I said it was jazz.',
    comfy: 'Whatever you are selling over there, do not tell me. Also send me some.',
    lost: 'I am taking the slot machine back. And the fridge. And whatever is in the fridge.',
  },
  {
    tight: 'My lawyer said I should stop texting you threats. So: have a lovely week. While you can.',
    comfy: 'You are my favourite. Do not tell the others. You cannot, they are in a lake.',
    lost: "You know what floats? Not debt. Not you, either.",
  },
  {
    tight: 'I flipped a coin on you. You were tails. It landed on the edge. Lucky.',
    comfy: 'The boys started a betting pool on you. I lost. So your debt went up. Fair is fair.',
    lost: 'So close I could taste it. It tasted like your deposit.',
  },
  {
    tight: "Honestly? I didn't think you had it in you. I was hoping to check.",
    comfy: 'I showed your numbers to the family. Grandma wants to invest. Do not let her in.',
    lost: 'Nine payments in. I had already picked out a birthday card. It says "Get well soon".',
  },
  {
    tight: 'One more, kid. My hand is shaking and it is not the disease this time.',
    comfy: 'One more after this and we are square. I hate square. Good luck.',
    lost: "One short of the last one. That's not almost. That's almost almost.",
  },
  {
    tight: "That's... all of it. You actually did it. I need to sit down.",
    comfy: "Paid in full. I don't know who I am without your debt. Call me sometime?",
    lost: 'The LAST one. Kid. The last one. Even Petey is crying.',
  },
];
export const RUDY_ENDLESS: DebtTexts = {
  tight: "We're square, you know. You can stop. ...You can't stop, can you?",
  comfy: 'You do not even owe me anymore. I just like the envelopes.',
  lost: 'You had won. You HAD WON. And yet here we are. Beautiful.',
};

export const HOW_TO = [
  'Press SPIN. Every symbol in your deck lands somewhere on the board and pays coins.',
  'After each spin choose a new symbol for your deck, or skip. Small decks land what you want more often.',
  'Symbols react to their 8 neighbours. Using a neighbour never destroys it. Only weapons, altars, fire and curses do that.',
  "Pay Uncle Rudy before you run out of spins. Do it 12 times and you're free.",
  'After each debt you get a better symbol, a perk, 1 reroll and 1 removal.',
  'Tap any symbol on the board to see exactly why it paid what it paid.',
];
export const ORDER = 'Order of things: weapons aim, symbols transform, violence happens, bonuses add up, multipliers multiply, everything pays, the Gravedigger cleans up.';
