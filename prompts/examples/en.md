# Style examples (English)

Written by Team Render Nest for this project. Each section shows the quality and format we want. They are about other topics: copy the style, never the facts.

## mnemonics

```json
[
  {
    "phrase": "Please Stop Calling Me A Zebra, I Like Her Calling Smart Goat",
    "expands_to": ["Potassium (K)", "Sodium (Na)", "Calcium (Ca)", "Magnesium (Mg)", "Aluminium (Al)", "Zinc (Zn)", "Iron (Fe)", "Lead (Pb)", "Hydrogen (H)", "Copper (Cu)", "Silver (Ag)", "Gold (Au)"],
    "how_to_use": "Reactivity series, most reactive first. Each word's first letter is one metal. Mercury (between copper and silver) is left out; add it after 'Calling' if you need it."
  },
  {
    "phrase": "Some People Have Curly Brown Hair Through Proper Brushing",
    "expands_to": ["sin θ = Perpendicular / Hypotenuse", "cos θ = Base / Hypotenuse", "tan θ = Perpendicular / Base"],
    "how_to_use": "Read the words in threes: S-P-H, C-B-H, T-P-B."
  },
  {
    "phrase": "Please Organise Some Daily Chores",
    "expands_to": ["Planning", "Organising", "Staffing", "Directing", "Controlling"],
    "how_to_use": "The five functions of management, in order."
  }
]
```

## stories

```json
[
  {
    "title": "The water tank on the roof",
    "body": "A school has a water tank on the roof and taps on the ground floor. The higher the tank, the harder the water pushes. A narrow, rusty pipe lets less water through than a wide one. In a circuit, the cell is like the tank's height, the wires are the pipes, and the flowing water is the current.",
    "why_it_fits": "Shows potential difference (height of the tank), resistance (narrow pipe) and current (flow) from the Electricity chapter. It is an analogy, not a description of electrons."
  },
  {
    "title": "The leaf's kitchen",
    "body": "Every green leaf runs a small kitchen. Sunlight is the stove, chlorophyll is the cook, and carbon dioxide from the air and water from the roots are the ingredients. The dish is glucose, the plant's food, and oxygen goes out of the window as a by-product.",
    "why_it_fits": "Lists the raw materials, the conditions and the products of photosynthesis from Life Processes."
  },
  {
    "title": "Rice for shoes",
    "body": "Ramu grows rice and needs shoes. The shoemaker does not want rice; he wants wheat. Ramu must find a wheat farmer who wants rice, then take the wheat to the shoemaker. With money, Ramu simply sells rice and buys shoes.",
    "why_it_fits": "Illustrates the 'double coincidence of wants' that money removes, from Money and Credit."
  }
]
```

## misconceptions

```json
[
  { "wrong": "Current gets used up as it passes through a bulb.", "correct": "The same current flows through every part of a series circuit. The bulb changes electrical energy into heat and light; the current is not used up.", "research_id": "elec-current-used-up" },
  { "wrong": "Plants get their food from the soil.", "correct": "Plants make their own food (glucose) by photosynthesis from carbon dioxide and water using sunlight. The soil gives water and minerals, not food.", "research_id": "plant-food-from-soil" },
  { "wrong": "In a democracy the majority can decide anything.", "correct": "Democracy also needs power sharing and respect for minorities. Majority rule alone can break a country apart, as the Sri Lanka example shows.", "research_id": "" }
]
```

## exam

```json
{
  "questions": [
    { "marks": 1, "question": "Assertion (A): Curd should not be kept in a copper vessel. Reason (R): Acids react with some metals. (a) Both A and R are true and R explains A (b) Both are true but R does not explain A (c) A is true, R is false (d) A is false, R is true", "level": "understand", "format": "assertion_reason" },
    { "marks": 2, "question": "A student's stomach hurts after a spicy meal. Which kind of substance should the antacid be, and why?", "level": "apply", "format": "short_answer" },
    { "marks": 3, "question": "What is a neutralisation reaction? Give two examples.", "level": "understand", "format": "short_answer" },
    { "marks": 5, "question": "How is baking soda produced? Write the chemical equation, give three uses, and say which use depends on it releasing carbon dioxide.", "level": "analyse", "format": "long_answer" }
  ],
  "model_answer": {
    "question": "What is a neutralisation reaction? Give two examples.",
    "points": ["Definition: an acid reacts with a base to give a salt and water.", "Example 1: HCl + NaOH → NaCl + H₂O.", "Example 2: an antacid such as milk of magnesia neutralises excess stomach acid.", "One mark each for definition, example 1 and example 2."]
  }
}
```

## activity

```json
{
  "title": "Turmeric paper test",
  "minutes": 8,
  "materials": ["Turmeric paste rubbed on paper strips", "Soap solution", "Lemon juice", "Water"],
  "steps": ["Give each group three paper strips.", "Dip one strip in each liquid.", "Ask students to note which strip turns reddish-brown.", "Discuss: soap is basic, lemon juice is acidic, water is neutral."],
  "safety": "Use only household liquids. No tasting. Wash hands afterwards.",
  "check_question": "Why did only one strip change colour?"
}
```

## engagement

```json
{
  "distraction_points": [
    { "at_minute": 6, "moment": "When you start listing indicators (litmus, methyl orange, phenolphthalein) and their colours", "why": "A list of names and colours with nothing to do turns into passive copying, and minds wander the longer students only listen.", "warning_signs": "Heads down copying, no eye contact, side chatter at the back.", "prevent": "Before naming any indicator, ask everyone to predict on their slate what colour red litmus turns in soap water, then show it.", "if_it_happens": "Stop and ask one row to hold up their predictions; reveal the answer only after.", "research_id": "szpunar-quick-tests" },
    { "at_minute": 18, "moment": "Writing the neutralisation equation HCl + NaOH → NaCl + H₂O on the board", "why": "Formula, new words and balancing arrive together; students who feel lost give up.", "warning_signs": "Blank looks, students waiting for you to finish so they can copy.", "prevent": "Say it in words first ('acid plus base gives salt plus water'), then write the symbols one at a time.", "if_it_happens": "Ask a student to explain the equation in Hindi or English words to their partner.", "research_id": "" },
    { "at_minute": 32, "moment": "The last minutes, after the activity, while you summarise", "why": "After a hands-on activity students relax and stop listening to a recap.", "warning_signs": "Packing bags, talking about the next period.", "prevent": "Replace the recap with an exit question every student answers from memory.", "if_it_happens": "Give the cliffhanger now: 'Why does baking soda fizz with lemon? Find out tomorrow.'", "research_id": "" }
  ],
  "hook": {
    "kind": "everyday_mystery",
    "text": "Hold up a glass of water and a spoon of baking soda. Ask: 'Why does your mother add a pinch of this to make pakoras crisp, and why does an antacid tablet make a burning stomach feel better? The same idea answers both. By the end of today you will know it.'",
    "payoff": "Answered in the neutralisation part of the lesson, when baking soda is shown to be a mild base.",
    "source_ids": []
  },
  "why_it_matters": ["You use acids and bases every day: curd, lemon, soap, toothpaste and antacids all work because of them.", "Knowing which is which tells you why a bee sting and an ant bite need different first aid."],
  "teacher_talk": [
    { "text": "Close your eyes and taste a lemon in your mind. That sour taste? That is your tongue detecting an acid.", "source_ids": ["jesc1-ch02-003"] },
    { "text": "Now think of soap on your hands: bitter and slippery. That feeling belongs to bases.", "source_ids": ["jesc1-ch02-003"] },
    { "text": "So here is a question for you: if acids and bases are opposites, what happens when they meet?", "source_ids": [] },
    { "text": "They cancel each other out. Chemists call this neutralisation, and it gives a salt and water.", "source_ids": ["jesc1-ch02-011"] },
    { "text": "That is exactly what the antacid does in your stomach: a mild base cancels the extra acid.", "source_ids": ["jesc1-ch02-011"] }
  ],
  "attention_resets": [
    { "at_minute": 8, "kind": "predict_then_check", "prompt": "Write down: will this solution turn red litmus blue or leave it red? Then we test it." },
    { "at_minute": 18, "kind": "turn_and_explain", "prompt": "Tell your partner, in one sentence, why soap feels slippery." },
    { "at_minute": 28, "kind": "show_me_board", "prompt": "On your slate: acid, base or neutral? I call out a household item, you hold up your answer." }
  ],
  "cliffhanger": "If baking soda is a base, why does it fizz when you add lemon juice? Next class we will catch that gas and find out.",
  "research_ids": ["loewenstein-knowledge-gap", "szpunar-quick-tests", "hulleman-relevance"]
}
```
