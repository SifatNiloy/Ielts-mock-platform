import type { ReadingContent, TestRecord } from "@/lib/types";

const content: ReadingContent = {
  sections: [
    // ───────────── PASSAGE 1 ─────────────
    {
      number: 1,
      passage: {
        title: "The Pencil: A Short History",
        paragraphs: [
          { text: "Few objects are as familiar, or as overlooked, as the pencil. It is cheap, reliable and requires no power source, and for centuries it has been the tool of choice for artists, engineers, carpenters and schoolchildren alike. Yet the story of how a stick of wood with a dark core became one of the most widely used writing instruments in the world involves geology, war, industrial rivalry and a long-standing misunderstanding about what the core is actually made of." },
          { text: "That story begins in the sixteenth century in Borrowdale, a valley in the north-west of England, where an unusually large and pure deposit of graphite was discovered. According to local tradition, the find was made after a storm uprooted a tree, exposing a black substance beneath its roots. Local shepherds quickly found a practical use for it: the material left a clear dark mark, and they began using lumps of it to identify their sheep. Because graphite resembled lead in its colour and the way it marked surfaces, it was assumed to be a form of that metal and was given the name 'plumbago', from the Latin word for lead. The confusion has never quite gone away: even today, people speak of pencil 'lead', although pencils have never contained the metal." },
          { text: "The Borrowdale graphite was so pure that it could be sawn into thin sticks and used directly. These sticks were soft and brittle, however, and they blackened the hands of anyone who held them. At first, users wrapped them in string or sheepskin; later, craftsmen began inserting them into hollowed-out wooden holders, creating something recognisably like the modern pencil. As demand grew across Europe, the mine became extremely valuable. The graphite was also used to line the moulds in which cannonballs were cast, which gave it military importance, and the English Crown eventually took control of the supply. Guards were posted at the mine entrance, and the theft of graphite was made a serious criminal offence." },
          { text: "England's near-monopoly on high-quality graphite created a problem for other nations, particularly when relations broke down. In the 1790s, France was at war with Britain and could no longer obtain supplies. The French minister of war turned to Nicolas-Jacques Conté, an inventor and army officer, to find an alternative. Conté's solution, patented in 1795, was to grind lower-grade graphite into a powder, mix it with clay and water, and fire the resulting rods in a kiln. The process had a remarkable advantage that pure graphite lacked: by changing the proportion of clay, manufacturers could control how hard or soft the pencil was. More clay produced a harder, lighter line; more graphite produced a softer, darker one. The grading systems printed on pencils today, such as the familiar HB, are descended from this discovery." },
          { text: "Meanwhile, in Germany, the town of Nuremberg had already become a centre of pencil manufacturing. In 1761 a cabinet-maker named Kaspar Faber began producing pencils there, founding a business that his descendants would expand into one of the largest pencil companies in the world. By the nineteenth century, German manufacturers had a reputation for precision and quality, and their products were exported across Europe and beyond." },
          { text: "In the United States, pencil-making developed more slowly. American manufacturers struggled to match the quality of imported pencils, and for many years buyers assumed that anything made locally was inferior. One of the early producers was a family business in Massachusetts run by the father of the writer Henry David Thoreau. Thoreau himself worked in the business for several years and is credited with improving the way the graphite mixture was prepared, producing pencils that some customers considered as good as those from Europe. Ironically, he later lost interest in the trade and became far better known for his writing than for anything he manufactured." },
          { text: "The addition of an eraser to the end of the pencil is often presented as an obvious improvement, but it proved surprisingly controversial. In 1858 an American, Hymen Lipman, received a patent for a pencil with an eraser attached. The patent was later sold for a considerable sum, but in 1875 the US Supreme Court declared it invalid, ruling that simply combining two existing objects did not count as a genuine invention. Interestingly, in many parts of Europe pencils are still commonly sold without erasers, and some teachers argue that their absence encourages students to think more carefully before they write." },
          { text: "The pencil's appearance also has an unexpected history. In the 1890s, an Austro-Hungarian company launched a high-quality pencil painted bright yellow. At that time, the best graphite was thought to come from China, and yellow was associated with Chinese royalty, so the colour was intended to signal luxury and quality. The idea was quickly copied by competitors, and in North America yellow remains by far the most common colour for pencils to this day. Elsewhere, preferences differ: in parts of Europe, green and red pencils are more typical." },
          { text: "Despite the arrival of the ballpoint pen and, later, digital devices, billions of pencils are still made every year. Their survival is not simply a matter of tradition. A pencil can write upside down, in extreme cold and even underwater, and its marks can be easily corrected. For architects, designers and artists, its ability to produce a wide range of tones remains difficult to replace." },
        ],
      },
      groups: [
        {
          id: "r1-g1",
          type: "tfng",
          instructions:
            "Do the following statements agree with the information given in Reading Passage 1? Write TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, NOT GIVEN if there is no information on this.",
          questions: [
            { number: 1, text: "Shepherds in Borrowdale used graphite to mark their animals.", answer: ["TRUE"], explanation: "Paraphrase of 'they began using lumps of it to identify their sheep'.", evidence: "Local shepherds quickly found a practical use for it: the material left a clear dark mark, and they began using lumps of it to identify their sheep." },
            { number: 2, text: "People in the sixteenth century understood that graphite was different from lead.", answer: ["FALSE"], explanation: "They assumed it was a form of lead.", evidence: "it was assumed to be a form of that metal and was given the name 'plumbago'" },
            { number: 3, text: "The first graphite sticks could be held comfortably without any covering.", answer: ["FALSE"], explanation: "They blackened the hands, so people wrapped them in string or sheepskin.", evidence: "they blackened the hands of anyone who held them. At first, users wrapped them in string or sheepskin" },
            { number: 4, text: "Graphite from Borrowdale was exported to China.", answer: ["NOT GIVEN"], explanation: "China is only mentioned in relation to the 1890s belief about the best graphite — nothing about exports from Borrowdale.", evidence: "" },
            { number: 5, text: "Conté's process made it possible to produce pencils of different hardness.", answer: ["TRUE"], explanation: "Changing the proportion of clay controlled hardness.", evidence: "by changing the proportion of clay, manufacturers could control how hard or soft the pencil was." },
            { number: 6, text: "Kaspar Faber's business was the first pencil manufacturer in Nuremberg.", answer: ["FALSE"], explanation: "Nuremberg had ALREADY become a centre of pencil manufacturing when Faber started.", evidence: "the town of Nuremberg had already become a centre of pencil manufacturing. In 1761 a cabinet-maker named Kaspar Faber began producing pencils there" },
            { number: 7, text: "Pencils made by the Thoreau family business were sold in Europe.", answer: ["NOT GIVEN"], explanation: "They were compared to European pencils, but the passage says nothing about selling them in Europe.", evidence: "producing pencils that some customers considered as good as those from Europe" },
          ],
        },
        {
          id: "r1-g2",
          type: "note_completion",
          instructions: "Complete the notes below. Choose ONE WORD AND/OR A NUMBER from the passage for each answer.",
          maxWords: 1,
          allowNumber: true,
          contentTitle: "Later developments in pencil design",
          content: [
            "# The eraser",
            "- 1858: Lipman patented a pencil with an attached [[8]]",
            "- the patent was cancelled because it only combined two existing [[9]]",
            "# Colour",
            "- yellow pencils first appeared in the [[10]]",
            "- yellow suggested quality because of its link with [[11]] royalty",
            "# Why pencils survive today",
            "- they work upside down, in extreme cold and even [[12]]",
            "- artists value the wide range of [[13]] they can produce",
          ].join("\n"),
          questions: [
            { number: 8, answer: ["eraser"], explanation: "A pencil with an eraser attached.", evidence: "received a patent for a pencil with an eraser attached." },
            { number: 9, answer: ["objects"], explanation: "Combining two existing objects was not an invention.", evidence: "simply combining two existing objects did not count as a genuine invention." },
            { number: 10, answer: ["1890s"], explanation: "Launched in the 1890s.", evidence: "In the 1890s, an Austro-Hungarian company launched a high-quality pencil painted bright yellow." },
            { number: 11, answer: ["Chinese"], explanation: "Yellow was associated with Chinese royalty.", evidence: "yellow was associated with Chinese royalty" },
            { number: 12, answer: ["underwater"], explanation: "Pencils can even write underwater.", evidence: "A pencil can write upside down, in extreme cold and even underwater" },
            { number: 13, answer: ["tones"], explanation: "Ability to produce a wide range of tones.", evidence: "its ability to produce a wide range of tones remains difficult to replace." },
          ],
        },
      ],
    },

    // ───────────── PASSAGE 2 ─────────────
    {
      number: 2,
      passage: {
        title: "Cooling the City",
        subtitle: "As summers grow hotter, urban planners are rethinking how cities are built",
        paragraphs: [
          { label: "A", text: "On a still summer evening, the centre of a large city can be several degrees warmer than the countryside just a few kilometres away. The phenomenon, known as the urban heat island, was first described in the early nineteenth century by Luke Howard, an amateur meteorologist who recorded temperatures in and around London and noticed that the city was consistently warmer, especially at night. Two centuries later, the effect has become a pressing concern. More than half of the world's population now lives in urban areas, and as global temperatures rise, the extra heat generated by cities is turning uncomfortable summers into dangerous ones." },
          { label: "B", text: "The causes of the heat island are well understood. Natural landscapes are covered in vegetation and moist soil, which use much of the sun's energy to evaporate water rather than to heat the air. Cities, by contrast, are dominated by asphalt, concrete and brick, which absorb solar energy during the day and release it slowly after sunset. Tall buildings make matters worse by trapping heat between them and blocking the winds that would otherwise carry it away. On top of this, cities produce heat of their own: vehicles, factories and, increasingly, the air-conditioning units that people install to escape the heat all pump warm air into the streets." },
          { label: "C", text: "The consequences go well beyond discomfort. During heatwaves, death rates rise sharply, particularly among elderly people and those with heart or breathing conditions, and the fact that cities cool down so little at night gives the body no chance to recover. Higher temperatures also speed up the chemical reactions that form ground-level ozone, worsening air quality. There is an economic cost too: demand for electricity soars as air-conditioning is switched on, placing strain on power networks and, in some cases, causing blackouts at precisely the moment people most need cooling." },
          { label: "D", text: "Not everyone in a city experiences the heat equally. Studies in several cities have found that poorer neighbourhoods are often significantly hotter than wealthier ones. Part of the explanation is historical: districts that were neglected by planners in the past tend to have fewer parks and street trees and more densely packed housing. Residents of these areas are also less likely to own air-conditioning or to be able to afford the electricity to run it. As a result, researchers increasingly argue that tackling urban heat is as much a question of social fairness as of engineering." },
          { label: "E", text: "One of the simplest responses is to change the colour of the city. Dark roofs and roads can reach temperatures far above that of the surrounding air, whereas surfaces painted white or treated with special reflective coatings send much of the sunlight back into the sky. Several cities have launched programmes to coat roofs in reflective paint, and some have experimented with lighter-coloured road surfaces. The approach is cheap and quick, but it is not without drawbacks. Reflected light can increase glare for pedestrians, and in colder climates a reflective roof may increase heating costs in winter." },
          { label: "F", text: "Many specialists believe that the most effective long-term strategy is to bring nature back into the city. Trees provide shade and release water vapour through their leaves, cooling the air around them; a street lined with mature trees can be noticeably cooler than a bare one nearby. Green roofs, covered in plants, both insulate the buildings beneath them and reduce the temperature of the air above. However, vegetation takes time to establish, requires water and maintenance, and competes for space with housing and roads. Planners must also choose species carefully: some trees release chemicals that contribute to air pollution on hot days." },
          { label: "G", text: "Measuring progress is itself a challenge, as temperatures can vary considerably from one street to the next. Traditional weather stations are few and far between, so researchers have turned to new methods. Satellites can map surface temperatures across an entire city, while volunteers have been recruited to drive or cycle along set routes carrying sensors, building detailed maps of the hottest spots. Such data allows city authorities to target their efforts where they are most needed, rather than spreading resources thinly." },
        ],
      },
      groups: [
        {
          id: "r2-g1",
          type: "matching_headings",
          instructions: "Reading Passage 2 has seven paragraphs, A–G. Choose the correct heading for paragraphs B–G from the list of headings below. Write the correct number, i–ix.",
          optionsTitle: "List of Headings",
          options: [
            { key: "i", text: "An old observation that has become an urgent problem" },
            { key: "ii", text: "Why built-up areas retain heat" },
            { key: "iii", text: "The human and financial toll" },
            { key: "iv", text: "A low-cost solution with some disadvantages" },
            { key: "v", text: "New ways of collecting temperature data" },
            { key: "vi", text: "An unequal burden" },
            { key: "vii", text: "Using plants to cool urban spaces" },
            { key: "viii", text: "Why cities are becoming less popular places to live" },
            { key: "ix", text: "The role of international agreements" },
          ],
          questions: [
            { number: 14, text: "Paragraph B", answer: ["ii"], explanation: "Explains why cities absorb, trap and produce heat.", evidence: "Cities, by contrast, are dominated by asphalt, concrete and brick, which absorb solar energy during the day and release it slowly after sunset." },
            { number: 15, text: "Paragraph C", answer: ["iii"], explanation: "Deaths (human) and electricity demand/blackouts (financial).", evidence: "During heatwaves, death rates rise sharply... There is an economic cost too" },
            { number: 16, text: "Paragraph D", answer: ["vi"], explanation: "Poorer neighbourhoods suffer more — the burden is unequal.", evidence: "Not everyone in a city experiences the heat equally." },
            { number: 17, text: "Paragraph E", answer: ["iv"], explanation: "Reflective surfaces are 'cheap and quick' but have 'drawbacks'.", evidence: "The approach is cheap and quick, but it is not without drawbacks." },
            { number: 18, text: "Paragraph F", answer: ["vii"], explanation: "Trees and green roofs.", evidence: "the most effective long-term strategy is to bring nature back into the city" },
            { number: 19, text: "Paragraph G", answer: ["v"], explanation: "Satellites and volunteers with sensors.", evidence: "researchers have turned to new methods. Satellites can map surface temperatures" },
          ],
        },
        {
          id: "r2-g2",
          type: "mcq",
          instructions: "Choose the correct letter, A, B, C or D.",
          questions: [
            {
              number: 20,
              text: "Luke Howard noticed that London was",
              options: [
                { key: "A", text: "warmer than the surrounding area, particularly after dark." },
                { key: "B", text: "becoming warmer every year." },
                { key: "C", text: "at its warmest in the middle of the day." },
                { key: "D", text: "cooler in areas close to the river." },
              ],
              answer: ["A"],
              explanation: "'Consistently warmer, especially at night' = particularly after dark.",
              evidence: "noticed that the city was consistently warmer, especially at night.",
            },
            {
              number: 21,
              text: "According to the writer, air-conditioning makes urban heat worse because it",
              options: [
                { key: "A", text: "uses large amounts of water." },
                { key: "B", text: "releases warm air outside buildings." },
                { key: "C", text: "encourages people to stay indoors." },
                { key: "D", text: "directly increases ozone levels." },
              ],
              answer: ["B"],
              explanation: "Air-conditioning units pump warm air into the streets.",
              evidence: "the air-conditioning units that people install to escape the heat all pump warm air into the streets.",
            },
            {
              number: 22,
              text: "What point does the writer make about reflective surfaces?",
              options: [
                { key: "A", text: "Most city authorities have rejected them." },
                { key: "B", text: "They are more expensive than planting trees." },
                { key: "C", text: "They may be less suitable in places with cold winters." },
                { key: "D", text: "They are only effective when used on roads." },
              ],
              answer: ["C"],
              explanation: "In colder climates reflective roofs may increase winter heating costs.",
              evidence: "in colder climates a reflective roof may increase heating costs in winter.",
            },
          ],
        },
        {
          id: "r2-g3",
          type: "summary_completion",
          instructions: "Complete the summary using the list of words, A–I, below. Write the correct letter, A–I.",
          optionsTitle: "Word list",
          options: [
            { key: "A", text: "temporary" },
            { key: "B", text: "long-term" },
            { key: "C", text: "water vapour" },
            { key: "D", text: "carbon" },
            { key: "E", text: "insulated" },
            { key: "F", text: "space" },
            { key: "G", text: "funding" },
            { key: "H", text: "pollution" },
            { key: "I", text: "heated" },
          ],
          contentTitle: "Trees and green roofs",
          content:
            "Many specialists regard bringing nature back into cities as the most effective [[23]] strategy. Trees lower temperatures by shading streets and by giving off [[24]] through their leaves, while green roofs keep the buildings below them [[25]] as well as cooling the air above. Nevertheless, greenery is slow to establish, needs watering and care, and takes up [[26]] that could otherwise be used for homes and roads.",
          questions: [
            { number: 23, answer: ["B"], explanation: "'the most effective long-term strategy'", evidence: "Many specialists believe that the most effective long-term strategy is to bring nature back into the city." },
            { number: 24, answer: ["C"], explanation: "Trees release water vapour through their leaves.", evidence: "Trees provide shade and release water vapour through their leaves" },
            { number: 25, answer: ["E"], explanation: "Green roofs insulate the buildings beneath them.", evidence: "Green roofs, covered in plants, both insulate the buildings beneath them" },
            { number: 26, answer: ["F"], explanation: "Vegetation competes for space with housing and roads.", evidence: "competes for space with housing and roads." },
          ],
        },
      ],
    },

    // ───────────── PASSAGE 3 ─────────────
    {
      number: 3,
      passage: {
        title: "The Value of Boredom",
        subtitle: "Is boredom simply unpleasant, or does it serve a purpose?",
        paragraphs: [
          { text: "Boredom has a poor reputation. It is associated with idleness, with restless children and unproductive employees, and an entire industry of entertainment and digital technology exists, in part, to ensure that we never have to experience it. Yet over the past two decades, psychologists have begun to take boredom seriously as a subject of research, and some of their conclusions are surprising. Far from being merely an unpleasant absence of stimulation, boredom may serve a purpose — though, as I shall argue, the popular enthusiasm for 'embracing boredom' goes further than the evidence allows." },
          { text: "Part of the difficulty in studying boredom is that it is hard to define. Early researchers treated it simply as a response to monotonous situations: an assembly-line worker repeating the same action, or a student listening to a dull lecture. More recent work, however, suggests that boredom is better understood as a signal about attention. When we are bored, we want to engage with something satisfying but find ourselves unable to do so, either because our surroundings offer too little or because we cannot focus on what is available. On this view, boredom is not the same as having nothing to do; a person can be bored while extremely busy, if the activities in question feel meaningless." },
          { text: "How unpleasant is the experience? A widely reported series of experiments published in 2014 gave one striking answer. Participants were asked to sit alone in a room with nothing to do for between six and fifteen minutes. Many reported finding this unpleasant, and in one version of the study, participants were given the option of giving themselves a mild electric shock during the waiting period. A substantial proportion — around two-thirds of the men and a quarter of the women — chose to do so, even though most of them had earlier said they would pay money to avoid such a shock. The researchers concluded that many people would rather do something, even something painful, than be left alone with their thoughts. I would add a note of caution, however: the participants were students in an unfamiliar laboratory, and it is far from obvious that their behaviour reflects how people respond to boredom in everyday life." },
          { text: "If boredom is so uncomfortable, why should it exist at all? One influential answer is that it functions like pain or hunger: an unpleasant feeling that pushes us to change our behaviour. Hunger tells us to eat; boredom tells us that our current activity is no longer rewarding and that we should look for something else. From an evolutionary perspective, an animal that persisted indefinitely with an unproductive activity would be at a disadvantage, so a mechanism that encouraged it to explore new options would be valuable. This explanation strikes me as persuasive, although it is, of course, difficult to test directly." },
          { text: "A second line of research has focused on creativity. In a well-known study by the British psychologist Sandi Mann, one group of participants spent fifteen minutes copying numbers from a telephone directory — a deliberately tedious task — while another group did not. Both groups were then asked to think of as many uses as possible for a pair of plastic cups. Those who had completed the boring task produced more ideas, and a third group, who had merely read the directory rather than copying it, produced more still. Mann suggested that boredom encourages the mind to wander, and that daydreaming allows unexpected connections to form between ideas." },
          { text: "These findings have been enthusiastically taken up by writers urging us to put down our phones and allow ourselves to be bored, in the belief that this will make us more creative. I have some sympathy with the argument, but the evidence does not support the stronger claims sometimes made. The creativity studies involve small groups of participants and short, artificial tasks, and producing unusual uses for a cup is a long way from writing a novel or solving a scientific problem. Moreover, other research links frequent boredom with a range of negative outcomes, including overeating, risky driving and poor performance at school and work. It would be strange to conclude that a state associated with such problems is something we should actively seek out." },
          { text: "A more defensible position is that what matters is how we respond to boredom. Researchers distinguish between people who are prone to boredom — who experience it often and intensely — and those who rarely feel it. Boredom-prone individuals tend to look for quick external stimulation, whereas others are more likely to find ways of making a situation interesting, for example by setting themselves challenges or reflecting on their own ideas. The difference appears to lie partly in the ability to control attention, which raises the possibility that it can be trained." },
          { text: "If so, the lesson for parents and teachers may not be to eliminate boredom, nor to celebrate it, but to help children develop the skills to deal with it. A child who is constantly entertained has little opportunity to practise generating their own interest; a child who is left bored with no support may simply become frustrated. Somewhere between these extremes lies the possibility of turning an uncomfortable signal into a useful one." },
        ],
      },
      groups: [
        {
          id: "r3-g1",
          type: "mcq",
          instructions: "Choose the correct letter, A, B, C or D.",
          questions: [
            {
              number: 27,
              text: "In the first paragraph, the writer suggests that",
              options: [
                { key: "A", text: "boredom is mainly caused by a lack of things to do." },
                { key: "B", text: "some popular claims about the benefits of boredom are exaggerated." },
                { key: "C", text: "the entertainment industry has made people more easily bored." },
                { key: "D", text: "children experience boredom more often than adults." },
              ],
              answer: ["B"],
              explanation: "The popular enthusiasm 'goes further than the evidence allows' = exaggerated.",
              evidence: "the popular enthusiasm for 'embracing boredom' goes further than the evidence allows.",
            },
            {
              number: 28,
              text: "According to the second paragraph, more recent research sees boredom as",
              options: [
                { key: "A", text: "a reaction to physical tiredness." },
                { key: "B", text: "a problem mainly affecting people in repetitive jobs." },
                { key: "C", text: "an indication of difficulty in engaging attention." },
                { key: "D", text: "a feeling that only occurs when people have no tasks." },
              ],
              answer: ["C"],
              explanation: "'A signal about attention' — wanting to engage but being unable to.",
              evidence: "boredom is better understood as a signal about attention.",
            },
            {
              number: 29,
              text: "What reservation does the writer express about the 2014 experiments?",
              options: [
                { key: "A", text: "Too few people took part." },
                { key: "B", text: "The electric shocks were too strong." },
                { key: "C", text: "The setting may have affected how participants behaved." },
                { key: "D", text: "The researchers misreported their results." },
              ],
              answer: ["C"],
              explanation: "Students in an unfamiliar laboratory may not behave as in everyday life.",
              evidence: "the participants were students in an unfamiliar laboratory, and it is far from obvious that their behaviour reflects how people respond to boredom in everyday life.",
            },
            {
              number: 30,
              text: "How does the writer regard the explanation given in the fourth paragraph?",
              options: [
                { key: "A", text: "convincing but hard to prove" },
                { key: "B", text: "widely rejected by other researchers" },
                { key: "C", text: "supported by experiments on animals" },
                { key: "D", text: "contradicted by the creativity research" },
              ],
              answer: ["A"],
              explanation: "'Persuasive' = convincing; 'difficult to test directly' = hard to prove.",
              evidence: "This explanation strikes me as persuasive, although it is, of course, difficult to test directly.",
            },
          ],
        },
        {
          id: "r3-g2",
          type: "ynng",
          instructions:
            "Do the following statements agree with the claims of the writer in Reading Passage 3? Write YES if the statement agrees with the claims of the writer, NO if the statement contradicts the claims of the writer, NOT GIVEN if it is impossible to say what the writer thinks about this.",
          questions: [
            { number: 31, text: "It is possible to feel bored while having a lot to do.", answer: ["YES"], explanation: "'A person can be bored while extremely busy'.", evidence: "a person can be bored while extremely busy, if the activities in question feel meaningless." },
            { number: 32, text: "The results of the 2014 study can be confidently applied to everyday life.", answer: ["NO"], explanation: "The writer says it is 'far from obvious' that the behaviour reflects everyday life.", evidence: "it is far from obvious that their behaviour reflects how people respond to boredom in everyday life." },
            { number: 33, text: "Sandi Mann's study was the first to investigate a link between boredom and creativity.", answer: ["NOT GIVEN"], explanation: "It is 'well-known', but nothing says it was the first.", evidence: "" },
            { number: 34, text: "Frequent boredom is associated with harmful behaviour.", answer: ["YES"], explanation: "Linked with overeating and risky driving.", evidence: "other research links frequent boredom with a range of negative outcomes, including overeating, risky driving" },
            { number: 35, text: "Smartphones are the main reason people now experience less boredom.", answer: ["NOT GIVEN"], explanation: "Phones are mentioned only in the advice to 'put down our phones'; no claim about them being the main reason.", evidence: "" },
          ],
        },
        {
          id: "r3-g3",
          type: "matching_sentence_endings",
          instructions: "Complete each sentence with the correct ending, A–H, below.",
          optionsTitle: "Endings",
          options: [
            { key: "A", text: "may lead to unexpected links between ideas." },
            { key: "B", text: "encourage a change in behaviour." },
            { key: "C", text: "have few chances to learn to create their own interest." },
            { key: "D", text: "produced the greatest number of ideas." },
            { key: "E", text: "were more likely to give themselves an electric shock." },
            { key: "F", text: "tend to seek immediate stimulation from outside." },
            { key: "G", text: "performed better at school and work." },
            { key: "H", text: "were unable to complete the task." },
          ],
          questions: [
            { number: 36, text: "Hunger and boredom are similar in that both", answer: ["B"], explanation: "Both are unpleasant feelings that push us to change our behaviour.", evidence: "an unpleasant feeling that pushes us to change our behaviour." },
            { number: 37, text: "In Mann's study, the participants who only read the telephone directory", answer: ["D"], explanation: "The third group 'produced more still' — the most ideas.", evidence: "a third group, who had merely read the directory rather than copying it, produced more still." },
            { number: 38, text: "According to Mann, daydreaming", answer: ["A"], explanation: "Allows unexpected connections to form between ideas.", evidence: "daydreaming allows unexpected connections to form between ideas." },
            { number: 39, text: "People who are prone to boredom", answer: ["F"], explanation: "'Quick external stimulation' = immediate stimulation from outside.", evidence: "Boredom-prone individuals tend to look for quick external stimulation" },
            { number: 40, text: "Children who are constantly entertained", answer: ["C"], explanation: "They have little opportunity to practise generating their own interest.", evidence: "A child who is constantly entertained has little opportunity to practise generating their own interest" },
          ],
        },
      ],
    },
  ],
};

export const SEED_READING_1: TestRecord<ReadingContent> = {
  id: "seed-reading-1",
  skill: "reading",
  module: "academic",
  title: "Academic Reading Test 1 · The Pencil / Cooling the City / The Value of Boredom",
  source: "seed",
  purpose: "mock",
  createdAt: "2026-01-01T00:00:00.000Z",
  content,
};
