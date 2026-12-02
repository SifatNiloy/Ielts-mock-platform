import type { SpeakingContent, TestRecord, WritingContent } from "@/lib/types";

export const SEED_WRITING_1: TestRecord<WritingContent> = {
  id: "seed-writing-1",
  skill: "writing",
  module: "academic",
  title: "Academic Writing Test 1 · Line graph + Discussion essay",
  source: "seed",
  purpose: "mock",
  createdAt: "2026-01-01T00:00:00.000Z",
  content: {
    tasks: [
      {
        number: 1,
        taskType: "Line graph",
        prompt:
          "The graph below shows the number of visitors (in thousands) to three museums in a European city between 2008 and 2023.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.\n\nWrite at least 150 words.",
        minWords: 150,
        minutes: 20,
        visuals: [
          {
            type: "line",
            title: "Annual visitors to three museums, 2008–2023",
            xLabel: "Year",
            yLabel: "Visitors (thousands)",
            unit: "thousand",
            categories: ["2008", "2011", "2014", "2017", "2020", "2023"],
            series: [
              { name: "Science Museum", values: [420, 460, 530, 610, 240, 650] },
              { name: "Art Gallery", values: [580, 560, 520, 500, 190, 470] },
              { name: "History Museum", values: [300, 310, 330, 340, 120, 360] },
            ],
          },
        ],
      },
      {
        number: 2,
        taskType: "Discussion essay",
        prompt:
          "Write about the following topic:\n\nSome people believe that the main purpose of a university education is to develop students' knowledge and thinking skills. Others think that universities should mainly prepare students for employment.\n\nDiscuss both these views and give your own opinion.\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.",
        minWords: 250,
        minutes: 40,
      },
    ],
  },
};

export const SEED_WRITING_2: TestRecord<WritingContent> = {
  id: "seed-writing-2",
  skill: "writing",
  module: "academic",
  title: "Academic Writing Test 2 · Process diagram + Opinion essay",
  source: "seed",
  purpose: "mock",
  createdAt: "2026-01-01T00:00:01.000Z",
  content: {
    tasks: [
      {
        number: 1,
        taskType: "Process diagram",
        prompt:
          "The diagram below shows how used glass bottles are recycled.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.\n\nWrite at least 150 words.",
        minWords: 150,
        minutes: 20,
        visuals: [
          {
            type: "process",
            title: "Recycling glass bottles",
            steps: [
              "Used bottles are left in collection points (bottle banks)",
              "Bottles are transported by truck to a cleaning plant",
              "Bottles are washed with high-pressure water",
              "Glass is sorted by colour: clear, green and brown",
              "Glass is crushed into small pieces called cullet",
              "Cullet is mixed with sand and other raw materials",
              "The mixture is melted in a furnace at 1,500°C",
              "Molten glass is shaped in moulds to make new bottles",
              "New bottles are filled and delivered to shops",
            ],
          },
        ],
      },
      {
        number: 2,
        taskType: "Opinion essay",
        prompt:
          "Write about the following topic:\n\nIn many countries, an increasing number of people are choosing to live alone.\n\nIs this a positive or a negative development?\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.",
        minWords: 250,
        minutes: 40,
      },
    ],
  },
};

export const SEED_SPEAKING_1: TestRecord<SpeakingContent> = {
  id: "seed-speaking-1",
  skill: "speaking",
  module: "academic",
  title: "Speaking Test 1 · A skill you are proud of",
  source: "seed",
  purpose: "mock",
  createdAt: "2026-01-01T00:00:00.000Z",
  content: {
    part1: {
      topics: [
        {
          topic: "Work or studies",
          questions: [
            "Do you work or are you a student?",
            "Why did you choose that job or subject?",
            "What do you like most about it?",
            "Is there anything you would like to change about it?",
          ],
        },
        {
          topic: "Weather",
          questions: [
            "What kind of weather do you like most?",
            "Does the weather affect your mood?",
            "What is the weather usually like in your hometown?",
            "Have you ever experienced extreme weather?",
          ],
        },
        {
          topic: "Reading",
          questions: [
            "Do you enjoy reading?",
            "What kinds of things do you usually read?",
            "Do you prefer reading on paper or on a screen?",
            "Did you read a lot when you were a child?",
          ],
        },
      ],
    },
    part2: {
      topic: "Describe a skill you learned that you are proud of.",
      bullets: ["what the skill is", "when and how you learned it", "how difficult it was to learn"],
      finalPrompt: "and explain why you are proud of learning this skill.",
      roundingOff: ["Do you still use this skill today?", "Would you like to teach this skill to others?"],
    },
    part3: {
      theme: "Learning skills",
      questions: [
        "What skills do you think are most important for young people to learn today?",
        "Is it better to learn a skill from a teacher or to teach yourself, for example online?",
        "Why do some people give up when they are learning something new?",
        "Do you think schools focus too much on academic subjects rather than practical skills?",
        "How has technology changed the way people learn new skills?",
        "Some people say that adults find it harder to learn new skills than children. Why might that be?",
      ],
    },
  },
};

export const SEED_SPEAKING_2: TestRecord<SpeakingContent> = {
  id: "seed-speaking-2",
  skill: "speaking",
  module: "academic",
  title: "Speaking Test 2 · A place you would like to return to",
  source: "seed",
  purpose: "mock",
  createdAt: "2026-01-01T00:00:01.000Z",
  content: {
    part1: {
      topics: [
        {
          topic: "Your hometown",
          questions: [
            "Where is your hometown?",
            "What do you like about living there?",
            "Has your hometown changed much in recent years?",
            "Would you like to live there in the future?",
          ],
        },
        {
          topic: "Music",
          questions: [
            "What kind of music do you enjoy?",
            "When do you usually listen to music?",
            "Have you ever learned to play a musical instrument?",
            "Is music important in your culture?",
          ],
        },
        {
          topic: "Public transport",
          questions: [
            "How do you usually travel around your city?",
            "Do many people use public transport where you live?",
            "What could be done to improve public transport in your area?",
            "Do you prefer travelling by bus or by train?",
          ],
        },
      ],
    },
    part2: {
      topic: "Describe a place you have visited that you would like to go back to.",
      bullets: ["where the place is", "when you went there and who you went with", "what you did there"],
      finalPrompt: "and explain why you would like to return to this place.",
      roundingOff: ["Do you often recommend this place to other people?"],
    },
    part3: {
      theme: "Travel and tourism",
      questions: [
        "Why do you think people enjoy travelling to new places?",
        "What are the advantages and disadvantages of tourism for a local community?",
        "How has the way people choose holiday destinations changed in recent years?",
        "Should governments limit the number of tourists who visit popular places?",
        "Do you think travelling abroad helps people understand other cultures better?",
        "How might tourism change in the future?",
      ],
    },
  },
};
