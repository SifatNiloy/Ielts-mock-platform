/**
 * Condensed, paraphrased versions of the public IELTS band descriptors
 * (Writing: May 2023 revision; Speaking: public version). Used to anchor the
 * AI examiner so its marks follow the same criteria real examiners use.
 */

export const WRITING_T1_ACADEMIC = `
TASK ACHIEVEMENT (Academic Task 1)
9: All requirements fully and appropriately satisfied; extremely rare lapses.
8: Covers all requirements appropriately, relevantly and sufficiently; key features skilfully selected, clearly presented, highlighted and illustrated; occasional omissions/lapses.
7: Covers the requirements; content relevant and accurate (a few omissions/lapses); clear OVERVIEW of main trends/differences/stages; key features presented and highlighted but could be more fully extended.
6: Focuses on requirements; format appropriate; key features adequately highlighted; a relevant overview is ATTEMPTED; some irrelevant/inappropriate/inaccurate information; details may be missing or excessive.
5: Generally addresses the task; format may be inappropriate in places; key features not adequately covered; recounting of detail is mainly mechanical; NO clear overview; may be a tendency to focus on details; some inaccuracies.
4: Attempts the task but does not cover all key features; format may be inappropriate; key features irrelevant/repetitive/inaccurate; few relevant details.
Under 150 words: under-length responses are penalised in Task Achievement.

COHERENCE AND COHESION
9: Cohesion attracts no attention; paragraphing skilful.
8: Information sequenced logically; manages all aspects of cohesion well; paragraphing sufficient and appropriate.
7: Logically organised with clear progression; range of cohesive devices used flexibly with some inaccuracies or over/under use.
6: Generally coherent arrangement; cohesive devices used effectively but cohesion within/between sentences may be faulty or mechanical; referencing not always clear.
5: Some organisation but lack of overall progression; inadequate, inaccurate or overused cohesive devices; repetitive due to lack of referencing/substitution.
4: Information not arranged coherently; no clear progression; basic cohesive devices inaccurate or repetitive.

LEXICAL RESOURCE
9: Full flexibility and precise use; rare minor slips only.
8: Wide resource used fluently and flexibly to convey precise meanings; skilful use of uncommon items; occasional inaccuracies in word choice/collocation; rare spelling errors.
7: Sufficient range for some flexibility and precision; some less common items with awareness of style and collocation; occasional errors in word choice, spelling, word formation.
6: Adequate range for the task; attempts less common vocabulary with some inaccuracy; some spelling/word-formation errors that do not impede communication.
5: Limited range, minimally adequate; noticeable spelling/word-formation errors that may cause some difficulty for the reader.
4: Basic vocabulary, repetitive or inappropriate; limited control of word formation/spelling; errors may strain the reader.

GRAMMATICAL RANGE AND ACCURACY
9: Wide range with full flexibility and accuracy; rare minor 'slips'.
8: Wide range; majority of sentences error-free; occasional non-systematic errors.
7: Variety of complex structures; frequent error-free sentences; good control of grammar and punctuation with a few errors.
6: Mix of simple and complex forms; some errors in grammar and punctuation but they rarely reduce communication.
5: Limited range; complex sentences attempted but less accurate than simple ones; frequent errors that may cause some difficulty.
4: Very limited range; rare subordinate clauses; errors predominate, punctuation often faulty.
`;

export const WRITING_T1_GENERAL = `
TASK ACHIEVEMENT (General Training Task 1 — letter)
9: All requirements fully satisfied; purpose clear; tone consistent and appropriate.
8: All bullet points covered appropriately and sufficiently; clear purpose; consistent, appropriate tone; occasional lapses.
7: All bullet points covered and clearly highlighted (may be more fully extended); clear purpose; tone consistent and appropriate with possible lapses.
6: All bullet points addressed but some may be more fully covered than others; purpose generally clear; tone may be inconsistent in places; some irrelevant information.
5: Addresses task only partially; bullet points not all covered or are inadequately covered; purpose may be unclear at times; tone may be variable/inappropriate.
4: Attempts the task but does not cover all requirements; purpose unclear; tone inappropriate; format may be inappropriate.
Under 150 words: under-length responses are penalised.
(Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy as for Academic Task 1.)
${WRITING_T1_ACADEMIC.split("COHERENCE AND COHESION")[1] ? "COHERENCE AND COHESION" + WRITING_T1_ACADEMIC.split("COHERENCE AND COHESION")[1] : ""}
`;

export const WRITING_T2 = `
TASK RESPONSE (Task 2)
9: Prompt appropriately addressed and explored in depth; clear, fully developed position directly answering the question; ideas relevant, fully extended and well supported.
8: Prompt appropriately and sufficiently addressed; clear well-developed position; ideas relevant, well extended and supported; occasional omissions or lapses.
7: Main parts of the prompt appropriately addressed; clear, developed position; main ideas extended and supported but may tend to over-generalise or lack focus/precision in supporting ideas.
6: Main parts addressed though some more fully than others; relevant position though conclusions may be unclear/unjustified/repetitive; main ideas relevant but some insufficiently developed or lacking clarity.
5: Main parts incompletely addressed; format may be inappropriate in places; position expressed but development not always clear; main ideas limited and not sufficiently developed; may be irrelevant detail; some repetition.
4: Prompt tackled minimally or tangentially; position discernible but must be read carefully; main ideas difficult to identify, lacking relevance, clarity or support; large parts repetitive.
Under 250 words: under-length responses are penalised. Memorised or off-topic content is heavily penalised.

COHERENCE AND COHESION
9: Message followed effortlessly; cohesion rarely attracts attention; paragraphing skilfully managed.
8: Message followed with ease; information and ideas logically sequenced; cohesion well managed; occasional lapses; paragraphing used sufficiently and appropriately.
7: Logically organised with clear progression throughout (a few minor lapses); range of cohesive devices including reference and substitution used flexibly with some inaccuracies; paragraphing generally used effectively; each paragraph has a clear central topic.
6: Generally coherent with clear overall progression; cohesive devices used to some good effect but cohesion within/between sentences may be faulty or mechanical; referencing/substitution may be lacking; paragraphing may not always be logical; central topic not always clear.
5: Organisation evident but not wholly logical; may lack overall progression; relationships between ideas can be followed but sentences not fluently linked; limited/overused cohesive devices; paragraphing may be inadequate or missing.
4: Ideas evident but not arranged coherently; no clear progression; relationships unclear; basic cohesive devices inaccurate or repetitive; paragraphing may be missing or confusing.

LEXICAL RESOURCE
9: Full flexibility and precision; wide range used accurately and appropriately with very natural and sophisticated control of lexical features; minor errors extremely rare.
8: Wide resource used fluently and flexibly to convey precise meanings; skilful use of uncommon/idiomatic items when appropriate despite occasional inaccuracies; occasional errors in spelling/word formation with minimal impact.
7: Sufficient range for some flexibility and precision; some ability to use less common/idiomatic items; awareness of style and collocation though inappropriacies occur; a few errors in spelling/word formation that do not detract from clarity.
6: Generally adequate and appropriate range; meaning generally clear despite rather restricted range or lack of precision; risk-taking with some inaccuracy; some spelling/word-formation errors that do not impede communication.
5: Limited but minimally adequate range; simple vocabulary may be used accurately but range does not permit much variation; frequent lapses in appropriacy; noticeable spelling/word-formation errors that may cause some difficulty.
4: Very limited range, basic vocabulary used repetitively; inappropriate use of word formation/chunks; errors may impede meaning.

GRAMMATICAL RANGE AND ACCURACY
9: Wide range of structures with full flexibility and control; punctuation and grammar used appropriately throughout; minor errors extremely rare.
8: Wide range of structures flexibly and accurately used; majority of sentences error-free; punctuation well managed; occasional non-systematic errors.
7: Variety of complex structures with some flexibility and accuracy; grammar and punctuation generally well controlled; error-free sentences are frequent; a few errors persist without impeding communication.
6: Mix of simple and complex sentence forms but flexibility limited; complex structures less accurate than simple ones; errors in grammar and punctuation occur but rarely impede communication.
5: Range of structures limited and rather repetitive; complex sentences attempted but tend to be faulty; grammatical errors frequent and may cause difficulty; punctuation may be faulty.
4: Very limited range; subordinate clauses rare; simple sentences predominate; some structures accurate but errors predominate; punctuation often faulty.
`;

export const SPEAKING = `
FLUENCY AND COHERENCE
9: Fluent with only very occasional repetition/self-correction; hesitation is content-related, not to find words or grammar; fully coherent with fully appropriate cohesive features; topics developed fully and appropriately.
8: Fluent with only very occasional repetition/self-correction; hesitation may occasionally be to search for language; topics developed coherently and appropriately.
7: Able to keep going and produce long turns without noticeable effort; some hesitation, repetition and/or self-correction mid-sentence indicating searching for language, without affecting coherence; flexible use of spoken discourse markers, connectives and cohesive features.
6: Able to keep going and demonstrates willingness to produce long turns; coherence may be lost at times due to hesitation, repetition and/or self-correction; uses a range of markers/connectives though not always appropriately.
5: Usually able to keep going but relies on repetition and self-correction to do so, and/or slow speech; hesitations often associated with searching for basic language; overuse of certain discourse markers; more complex speech usually causes disfluency.
4: Unable to keep going without noticeable pauses; speech may be slow with frequent repetition; often self-corrects; can link simple sentences but often with repetitious use of connectives; some breakdowns in coherence.

LEXICAL RESOURCE
9: Total flexibility and precise use in all contexts; sustained use of accurate and idiomatic language.
8: Wide resource readily and flexibly used to discuss all topics and convey precise meaning; skilful use of less common and idiomatic items despite occasional inaccuracies; effective paraphrase as required.
7: Resource flexibly used to discuss a variety of topics; some ability to use less common and idiomatic items and an awareness of style and collocation, though inappropriacies occur; effective use of paraphrase as required.
6: Resource sufficient to discuss topics at length; vocabulary use may be inappropriate but meaning is clear; generally able to paraphrase successfully.
5: Resource sufficient to discuss familiar and unfamiliar topics but limited flexibility; attempts paraphrase but not always with success.
4: Resource sufficient for familiar topics but only basic meaning on unfamiliar topics; frequent inappropriacies and errors in word choice; rarely attempts paraphrase.

GRAMMATICAL RANGE AND ACCURACY
9: Structures precise and accurate at all times, apart from 'mistakes' characteristic of native speaker speech.
8: Wide range of structures, flexibly used; majority of sentences error-free; occasional inappropriacies and non-systematic errors.
7: Range of structures flexibly used; error-free sentences are frequent; both simple and complex sentences used effectively despite some errors; a few basic errors persist.
6: Produces a mix of short and complex sentence forms and a variety of structures with limited flexibility; though errors frequently occur in complex structures, these rarely impede communication.
5: Basic sentence forms fairly well controlled for accuracy; complex structures attempted but limited in range, nearly always contain errors and may lead to the need for reformulation.
4: Can produce basic sentence forms and some short utterances are error-free; subordinate clauses rare; turns are short, structures repetitive and errors frequent.

PRONUNCIATION
9: Full range of phonological features to convey precise/subtle meaning; flexible use of connected speech features sustained throughout; effortlessly understood; accent has no effect on intelligibility.
8: Wide range of phonological features to convey precise/subtle meaning; can sustain appropriate rhythm; flexible use of stress and intonation across long utterances despite occasional lapses; easily understood throughout; accent has minimal effect.
7: Displays all the positive features of band 6 and some, but not all, of band 8.
6: Uses a range of phonological features but control is variable; chunking generally appropriate but rhythm may be affected by lack of stress-timing and/or rapid speech rate; some effective use of intonation and stress but not sustained; individual words or phonemes may be mispronounced but this causes only occasional lack of clarity; can generally be understood throughout without much effort.
5: Displays all the positive features of band 4 and some, but not all, of band 6.
4: Uses some acceptable phonological features but range is limited; produces some acceptable chunking but there are frequent lapses in overall rhythm; attempts to use intonation and stress but control is limited; individual words or phonemes frequently mispronounced, causing lack of clarity; understanding requires some effort and there may be patches of speech that cannot be understood.
`;
