# 042: drop a goal the app called when another restart came before its kick-off?

Raised 27 December 2026 (spec 1740). **Answered 27 December 2026: "Yes".**

Done the same day: a goal the app calls and the club has not is dropped when another restart was read between it and its
kick-off, and the test was changed to say so. On the seven published matches no goal changes, with or without the club's tags.

The owner, on Norton Lindsey v Studley at 42:53: "a goal is determined by both a ball going into the goal and then the next
moment will be a kick-off this is the absolute identification of a real goal".

That is now the rule for a goal only the club's tags have (rule 90, "The kick-off is the very next restart"). For a goal the
app calls itself the older rule stands: a kick-off within 75 s keeps it, whatever restart was read between. A test keeps it
that way on purpose (`goalSettled.test.ts`, "keeps a goal with a kick-off after it, however the restarts between were read"),
so that one misread restart cannot cost a real goal, and the project's rules do not let an agent change a test to suit a change.

**The question:** make it strict for the app's own goals too, and change that test?

**Until answered:** the app's own goals kept the older rule.

**What is known:** on the seven published matches no goal of either kind has a restart read between it and its kick-off, so
neither answer changes a score today. Strict is closer to the owner's words. The risk is on runs where the app's restarts are
read badly (Hudl runs: about a third of moments right), where a wrong goal kick would take a real goal away.
