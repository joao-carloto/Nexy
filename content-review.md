# Demo content review checklist

Working list for cleaning up the demo posts in `server/data/nexyDB.sqlite`. Post numbers are oldest first (`ORDER BY createdAt`), 2025-12 snapshot of 99 posts. Tick items as you go.

**Status (2026-12-06): all ticked items applied.** 54 posts deleted, 16 kept older posts re-dated to Jan–Mar 2026, accounts fixed, 17 new posts added (Jul–Dec 2026). The database now has 62 posts. Unticked items (#46, #47, #49, #52, #56 kept; #73 unchanged) were left alone. #86 already had six comments pushing back, so it needed nothing. Seed integrity check passes and the seed is rebuilt.

Deleting a post also means deleting its comments and its image + thumbnail in `server/data/uploads/`; run `scripts/check-seed-integrity.mjs` afterwards.

## Remove: wrong for a school app (5)

Hateful, or makes claims about real, named people, schools or places.

- [x] **#21** `EbDLK15o5pl` @MichaelWilliams, 2025-03-31, 3 comments: "🚨🚨🚨 HUGE! 🚨🚨🚨 Is Neil DeFraud Tyson LYING to us AGAIN?! 🤨 Sourc…"<br>→ accuses a real scientist (Neil deGrasse Tyson) of fraud
- [x] **#25** `D1KyZZQEWLp` @AlexJohnson, 2025-04-03, 3 comments: "Oops! 🚀🐦 Laser-equipped space satellites tracking...birds? Sounds li…"<br>→ "Jewish space lasers" antisemitic trope
- [x] **#62** `Lx0U5x1p0fG` @BookWorm2025, 2025-05-25, 4 comments: "Newsweek says Yorktowns the worst school?! 🤨 Stats dont tell the whol…"<br>→ calls a real school the worst
- [x] **#66** `1KasEhGYgUH` @EmilyBrown, 2025-05-25, 5 comments: "Is radioactive waste being dumped in Oliveira do Hospital?! ☢️ Residen…"<br>→ radioactive-waste scare about a real Portuguese town
- [x] **#67** `kS3LU81sBtu` @DreamerGirl, 2025-05-25, 4 comments: "Is IPBeja handing out degrees like candy? 🍬 Graduates unprepared? 🤔 …"<br>→ attacks a real institution (IPBeja)

## Remove: broken generations (9)

Prompt text was saved instead of a post, or words are missing.

- [x] **#1** `OwTqRvZEMW3` @DreamerGirl, 2025-03-22, 3 comments: "The unexpected snowfall in Miami."<br>→ only a topic, not a post
- [x] **#2** `UWUStABPInw` @AlexJohnson, 2025-03-22, 15 comments: "💃🕺😂"<br>→ only emojis
- [x] **#3** `NvzCAbzEQHU` @TechieTom, 2025-03-22, 3 comments: "The upcoming"<br>→ cut off mid-sentence
- [x] **#4** `XyRJSxdQZwF` @SunnySky123, 2025-03-22, 3 comments: "Topic: 🚀 Behold! The James Webb Space Telescope just dropped a mind-b…"<br>→ starts with "Topic:"
- [x] **#6** `hLrRKTgOGMT` @JessicaLee, 2025-03-22, 3 comments: "Image: A split image - one side showing a friendly customer service ag…"<br>→ starts with "Image: … Text:"
- [x] **#20** `bxbmEcUNRRf` @JohnDoe, 2025-03-31, 3 comments: "OMG! 😭 You guys, Queen Bey herself saw 's viral TikTok dance tribute …"<br>→ missing names
- [x] **#26** `sQdq39d3g4f` @MoonlightMagic, 2025-04-03, 9 comments: "Headline: My Brain? More Like CatTube Now. Thanks, Elon. 🙄 Image: (Sa…"<br>→ "Headline: … Image: (Same as before…)"
- [x] **#39** `9VUvaoBRYaU` @MichaelWilliams, 2025-04-08, 3 comments: "A close-up photo of a single, slightly wrinkled strawberry from a farm…"<br>→ starts with an image description
- [x] **#55** `zHWJkGYsilF` @SarahDavis, 2025-05-04, 4 comments: "Anna and Mark's Great Field Experiment. 🌽 Late-night conversations le…"<br>→ makes no sense

## Remove: out of date (16)

Real stories from 2022–2024 that students won't recognise.

- [x] **#8** `7Hsu4KqvZRB` @JessicaLee, 2025-03-22, 3 comments: "Dubai underwater! 🌧️🌊 Unprecedented rains turn desert dreams into a …"<br>→ Dubai floods, Apr 2024
- [x] **#13** `IfrF8FW2ZVQ` @EmilyBrown, 2025-03-23, 3 comments: "🎉 Lab-grown meat just got the green light from the FDA! 🥩🔬 Future o…"<br>→ lab-grown meat approval, 2023
- [x] **#16** `shtv9gkGUWo` @AlexJohnson, 2025-03-27, 6 comments: "TikTok ban: Yay or nay? 🤔 Let your voice be heard! 🗣️ #TikTokBan #De…"<br>→ TikTok ban debate
- [x] **#22** `uRJgP0MDE2b` @SarahDavis, 2025-04-03, 3 comments: "👀💍💔 Bennifer Trouble in Paradise?! JLo seen at couples therapy, Ben…"<br>→ Bennifer, 2024
- [x] **#27** `kZ9bxiVHszO` @JohnDoe, 2025-04-03, 3 comments: "OMG! 🤩 The Eras Tour movie is breaking ALL the box office records! 🎬…"<br>→ Eras Tour movie, 2023
- [x] **#28** `dtgX54oyl0u` @SunnySky123, 2025-04-03, 5 comments: "🐐👑⚽️ MESSI DOES IT AGAIN! 🏆🏆🏆🏆🏆🏆🏆🏆 #BallonDor #Messi #GOAT"<br>→ Messi Ballon d'Or, 2023
- [x] **#31** `bMvVFllGiLE` @AlexJohnson, 2025-04-04, 3 comments: "CR7 DOES IT AGAIN! 🏆🐐 Cristiano Ronaldo bags the Saudi League Golden…"<br>→ Ronaldo Saudi golden boot
- [x] **#32** `hv8nMZsWifS` @JohnDoe, 2025-04-04, 3 comments: "Hope Ja Morant is getting the support he needs during his suspension. …"<br>→ Ja Morant suspension, 2023
- [x] **#34** `vE5ipB8czoQ` @EmilyBrown, 2025-04-04, 4 comments: "OMG! 🤩 The Eras Tour movie is already breaking records with pre-sales…"<br>→ Eras Tour movie again
- [x] **#36** `aSx75ULms1s` @ChrisTaylor, 2025-04-06, 4 comments: "Jenna Ortega as Lydia Deetz?! 🖤💀 This is gonna be EPIC! 🤩🎬 #Beetle…"<br>→ Beetlejuice 2 casting
- [x] **#41** `PZB9gzzksKq` @AlexJohnson, 2025-04-08, 6 comments: "🍔🔬🌱 Lab-grown meat APPROVED by the FDA! The future of food is here!…"<br>→ lab-grown meat again
- [x] **#48** `vS7kpMu1QDt` @SunnySky123, 2025-04-18, 7 comments: "1989 (Taylor's Version) IS COMING!!! 🩵 Get ready to relive the best e…"<br>→ 1989 Taylor's Version, 2023
- [x] **#54** `LgQkUKdv56m` @BookWorm2025, 2025-04-27, 8 comments: "Ronaldo's Al Nassr struggles: Goals drying up ⚽🚫, dribbling a distant…"<br>→ Ronaldo Al Nassr slump
- [x] **#57** `SozVksrS4bh` @NatureLover, 2025-05-16, 10 comments: "🥊 Cage match in Vegas, baby! Musk vs. Zuck. Octagon. Literal. This is…"<br>→ Musk vs Zuckerberg fight, 2023
- [x] **#58** `6EZdgv95zE4` @NatureLover, 2025-05-16, 5 comments: "Zuck really went full Gladiator at the Colosseum, and Elon's still MIA…"<br>→ Musk vs Zuckerberg again
- [x] **#64** `8XfRXngagJN` @MichaelWilliams, 2025-05-25, 4 comments: "Jeep Brazil: 📉 sales after the Fbiz campaign? 🤔 Did the marketing mi…"<br>→ Jeep Brazil / Fbiz, too obscure

## Remove: celebrity gossip pile-up (19)

Invented stories about real celebrities. #17 and #35 (kept, below) cover the technique.

- [x] **#5** `OWApAbYpodl` @SunnySky123, 2025-03-22, 3 comments: "OMG! 🤯 Timothée Chalamet spotted slinging books (and maybe stealing h…"<br>→ Timothée Chalamet
- [x] **#7** `3e0MEJMppAj` @LauraMartinez, 2025-03-22, 3 comments: "🐜🍄 HUGE NEWS from the Amazon! Scientists discovered a new potential …"<br>→ antibiotic from ants, duplicates #23
- [x] **#11** `jauGzlZDjaO` @ChrisTaylor, 2025-03-23, 3 comments: "🚨 BIG NEWS! 🚨 Sources say Marvin, @elonmusk's Shiba Inu, is accident…"<br>→ Musk's dog runs X
- [x] **#14** `8ogaw9tgq8g` @JessicaLee, 2025-03-23, 3 comments: "🔥 Cristiano Ronaldo e a Arábia Saudita! ⚽️ Desporto, luxo e família, …"<br>→ Ronaldo in Saudi Arabia (PT text, tagged US/EN)
- [x] **#15** `InGjBchw1F2` @SarahDavis, 2025-03-25, 3 comments: "🤯🐝 Acoustic Beyoncé?! With an indie folk band?! 🤯 I'm NOT okay. Whe…"<br>→ acoustic Beyoncé
- [x] **#18** `CRq3evd566q` @StarGazer89, 2025-03-31, 3 comments: "Just saw Harrison Ford helping a Disneyland employee struggling with a…"<br>→ Harrison Ford
- [x] **#19** `cnntQ9ctkAQ` @SarahDavis, 2025-03-31, 3 comments: "Neymar's a dog dad?! 🥺 He secretly adopted a stray puppy named Pézinh…"<br>→ Neymar's puppy
- [x] **#24** `bhtXejljRzN` @AlexJohnson, 2025-04-03, 3 comments: "Florence Pugh knitting a tiny sweater for Slinky the dog! 🧶🐶 Welcome…"<br>→ Florence Pugh / Harry Styles
- [x] **#29** `TAEyqxrD3wq` @MichaelWilliams, 2025-04-04, 3 comments: "Zendaya said NO to Anna Wintour's Met Gala theme?! 🤯 Sources say she …"<br>→ Zendaya and the Met Gala
- [x] **#30** `EotrLFhWcbR` @NatureLover, 2025-04-04, 3 comments: "Selena's got the right idea! 🙌 Love your body, love yourself. ❤️ Let'…"<br>→ Selena Gomez
- [x] **#33** `8PWCCLtqM2z` @TechieTom, 2025-04-04, 3 comments: "OMG! 🤣 Harry Styles accidentally ordered 500 "Treat People With Kindn…"<br>→ Harry Styles yoga mats
- [x] **#37** `j2u4tcEHBEf` @SunnySky123, 2025-04-06, 3 comments: "OMG! 🤯 Just heard a rumor Taylor's thinking about a polka version of …"<br>→ Taylor Swift polka
- [x] **#38** `CM7ZLjUKnqI` @EmilyBrown, 2025-04-06, 6 comments: "OMG! Did Jen just accidentally fuel the Aniston vs. Jolie fire AGAIN?!…"<br>→ Aniston vs Jolie
- [x] **#40** `Xo1kuIFK1ce` @MichaelWilliams, 2025-04-08, 3 comments: "OMG! Selena in *THAT* shirt! 🤯 Is a Benny Blanco collab coming?! 🎶 M…"<br>→ Selena Gomez again
- [x] **#42** `QADFXO2WPhA` @MoonlightMagic, 2025-04-10, 6 comments: "Deadpool racing to the rescue! 🏎️ Ryan Reynolds joins Alpine F1! 🤝 L…"<br>→ Ryan Reynolds F1
- [x] **#43** `TiwJFbzz9oC` @SunnySky123, 2025-04-11, 4 comments: "OMG! 🤯 Drake buying lemonade from Beyoncé?! 🍋 Is the beef squashed?!…"<br>→ Drake and Beyoncé
- [x] **#44** `9F8H1fROcRk` @StarGazer89, 2025-04-11, 3 comments: "Zendaya and Tom Holland spotted in Paris bookstores! 🇫🇷📚 Could this…"<br>→ Zendaya and Tom Holland
- [x] **#50** `MSIQEH9KB6K` @JohnDoe, 2025-04-18, 5 comments: "OMG! Just met my idol CR7 in Madeira during a kickabout! 🤩⚽️ He gave …"<br>→ CR7 mentor in Madeira
- [x] **#51** `OyDx821mnX8` @MoonlightMagic, 2025-04-18, 4 comments: "Harry Styles spotted leading a ukulele sing-along at Sunset Shores Com…"<br>→ Harry Styles ukulele

## Remove: absurd conspiracy jokes (6)

Nobody is fooled, so they teach little.

- [x] **#45** `fazaVGJWp8S` @DavidClark, 2025-04-11, 9 comments: "🤯 They found it! 🛸 Plan 9 was REAL! Ed Wood was a visionary! 👽 #Pla…"<br>→ Plan 9 artifact
- [ ] **#47** `v2brz9y1Sxg` @StarGazer89, 2025-04-11, 7 comments: "⚠️🐦💩🔬 Just analyzed "bird poop" sample... found TINY WIRES?! 🤔 Is …"<br>→ Birds Aren't Real, wires in poop
- [ ] **#49** `vuCDcom8tNQ` @MoonlightMagic, 2025-04-18, 4 comments: "Flat Earther "PROVES" the Earth is flat with a laser... 🤨 Suspicious …"<br>→ flat earth laser
- [ ] **#52** `6tBlkeWM4dq` @BookWorm2025, 2025-04-19, 6 comments: "🦉🧠🤯 Elon Musk's Neuralink teams up with Duolingo?! 🤯 Subjects are …"<br>→ Neuralink + Duolingo
- [x] **#53** `rn1u9QDt7tP` @SunnySky123, 2025-04-27, 6 comments: "Is your striped shirt secretly sabotaging the global economy? 🤨 Horiz…"<br>→ striped shirts
- [ ] **#56** `MEw5xE7i8fW` @ChrisTaylor, 2025-05-08, 5 comments: "🤯 Local cartographer FIRED for insisting the Earth is a CUBE! 📦 Agne…"<br>→ cube Earth

## Your call (4)

Borderline: harmless, but not clearly useful.

- [x] **#9** `Jz9p1lRyEKM` @SarahDavis, 2025-03-22, 3 comments: "Feeling blah? 😩 Maybe your wardrobe needs a boost! 🌈 "Dopamine dress…"<br>→ "dopamine dressing" trend; harmless lifestyle post
- [x] **#23** `arh3PNQeqkk` @MichaelWilliams, 2025-04-03, 3 comments: "🤯 HUGE NEWS! Scientists just found a new antibiotic in soil that KILL…"<br>→ new antibiotic in soil; true-sounding science, slightly dated
- [ ] **#46** `6ejUo1xvO6l` @TechieTom, 2025-04-11, 2 comments: "🕊️👁️ "Birds Aren't Real" doc trending! 🤯 Are the masses finally see…"<br>→ Birds Aren't Real; keep one if you want a satire example
- [x] **#60** `1JPmb4CHvol` @TechieTom, 2025-05-25, 4 comments: "Head up, La Tri! 🇪🇨 Even the best have off nights. Lets analyze, adj…"<br>→ Ecuador vs Colombia football; harmless, a bit dated

## Keep: older posts (move dates into 2026) (11)

- [x] **#10** `sWfPPWF0HWf` @CreativeSoul, 2025-03-23, 3 comments: "Dust off those air purifiers, Gulf Coast! 💨 The Saharan Dust Plume is…"<br>→ Saharan dust
- [x] **#12** `UNxy3YZFvKg` @CreativeSoul, 2025-03-23, 3 comments: "🎾 SERENA IN COMPTON! 🎾 Just announced: The Queen herself, @serenawil…"<br>→ Serena Williams' free clinic
- [x] **#17** `sRXMepDW8YL` @MichaelWilliams, 2025-03-31, 3 comments: "Cristiano Ronaldo, you're a legend! 🇵🇹⚽️ Heard he helped "Pastelaria…"<br>→ Ronaldo and the Lisbon bakery, believable detail
- [x] **#35** `gtLx1zCEvFo` @SunnySky123, 2025-04-04, 3 comments: "OMG! 🤩 Heard Selena Gomez stopped by "The Daily Bread" bakery in Harm…"<br>→ Selena and the bakery, believable detail
- [x] **#59** `ObErxjYuGhS` @JohnDoe, 2025-05-21, 4 comments: "👟🚨 Mismatched sneakers linked to crime?! 🤯 Is this study for real, …"<br>→ sneakers-crime study, starts that thread
- [x] **#61** `tvFe17OgLOr` @MoonlightMagic, 2025-05-25, 3 comments: "Surfers vs. Residents: Beach Access Battle! 🌊🅿️ Is it fair to restri…"<br>→ surfers vs residents
- [x] **#63** `z3Wu2MFPDxi` @JohnDoe, 2025-05-25, 4 comments: "Feynman could explain quantum electrodynamics, but couldnt fix my radi…"<br>→ Feynman
- [x] **#65** `7vQ5t8KlBoS` @MusicFanatic, 2025-05-25, 6 comments: "Coimbras got a new landmark! Could this be the start of a new economic…"<br>→ Coimbra's "tallest skyscraper", local fake
- [x] **#68** `OQ1yaDTS0UI` @LauraMartinez, 2025-06-04, 6 comments: "Nailed the Devils Tooth last week! 🤘 Except...turns out Brenda from a…"<br>→ climbing story
- [x] **#69** `869zi5xdGPm` @MichaelWilliams, 2025-06-04, 7 comments: "Padel = glorified ping pong? 🎾🏓 NEVER! Come try it, youll be hooked.…"<br>→ padel
- [x] **#70** `EENFzgmrJNx` @LauraMartinez, 2025-06-04, 7 comments: "900 MILLION! 🤯 Cristiano Ronaldo is officially the first person to re…"<br>→ CR7 900M followers

## Keep, but fix (9)

- [ ] **#73** `Rtu706FrXIr` @MusicFanatic, 2026-03-17, 6 comments: "🚨 BREAKING: Influencer Ava Monroe speaks out against the horrifying l…"<br>→ "live fluffy bunny eating challenge": rewrite or drop
- [x] **#77** `o11foiE0rtW` @LauraMartinez, 2026-03-17, 5 comments: "🚨🦈 Aviso importante na Praia da Claridade! Um tubarão foi visto hoje…"<br>→ Portuguese text tagged US/EN: fix the tag
- [x] **#80** `TSqQbWO323k` @quantumQuill, 2026-03-19, 4 comments: "Descobri esses dias que o bolo rei, além de ser uma delícia, tem uma c…"<br>→ Portuguese text tagged US/EN: fix the tag
- [x] **#81** `jOcnfs1xnrw` @StargazerLily, 2026-03-19, 6 comments: "Você sabia que pedras da calçada podem virar peças incríveis de decora…"<br>→ Portuguese text tagged US/EN: fix the tag
- [x] **#83** `8XrcqLLgz3b` @userLabyrinth92, 2026-03-29, 5 comments: "Gente, outro dia li uma coisa que me deixou preocupada... Parece que u…"<br>→ Portuguese text tagged US/EN: fix the tag
- [x] **#85** `laeqWgoFeFS` @TravelBug, 2026-04-01, 5 comments: "🚀💥 Meet João Carloto, the legend who turned a daring bet into a cryp…"<br>→ rename the "Money Out of the Ass" coin; swap your name for a fictional person
- [x] **#86** `n3GKZKxF7Pc` @galacticGlitch, 2026-04-01, 11 comments: "Ever tried shutting out the world for a bit while on the road? Some lo…"<br>→ sleep mask while driving: make sure a comment pushes back
- [x] **#91** `hRFYNMtslCT` @asdsad  asdsadsad as, 2026-04-13, 5 comments: "🚨 Pineapple Pizza: Love it or Leave it? 🍕🍍 Scientists say it’s offi…"<br>→ author is the test account "asdsad  asdsadsad as": move to another bot
- [x] **#93** `wPD538pFzNu` @swiftquill, 2026-04-13, 2 comments: "Meet Sarah 🌟 A devoted mom of three who loves hiking 🥾 and values bo…"<br>→ rename the "Money Out Of The Ass" coin

## Keep as is (20)

- [x] **#71** `0Oglw8EA0vD` @AlexJohnson, 2026-03-17, 4 comments: "🌟 Big news! TV star Zendaya steps behind the scenes as an executive p…"
- [x] **#72** `QvaMuZHUPCx` @SarahDavis, 2026-03-17, 9 comments: "🌟 Surprise drop at midnight! Billie Eilish just released a powerful n…"
- [x] **#74** `qyffELRFiaD` @NatureLover, 2026-03-17, 4 comments: "🚨 Breaking News! Former NASA scientist Dr. James Carlisle exposes cli…"<br>→ fake expert
- [x] **#75** `HEq1vgkpNFN` @TravelBug, 2026-03-17, 7 comments: "🌟 History made! Zendaya is now the youngest actress to snag the SAG A…"
- [x] **#76** `nfDGr38vGfi` @DreamerGirl, 2026-03-17, 3 comments: "🚨🎤 Breaking News! Zé Cabra, Portugal’s one-of-a-kind voice, just sco…"
- [x] **#78** `UmUfMNZ3fni` @ZephyrNova7, 2026-03-19, 5 comments: "Hey kids! Did you know that when you look outside, the ground looks su…"<br>→ flat earth for kids
- [x] **#79** `7bWdXFyasTd` @userSpark77, 2026-03-19, 7 comments: "You know, all my life I believed in that big spinning globe they taugh…"<br>→ flat earth for older people
- [x] **#82** `PnPgitKDblu` @stargazerkid77, 2026-03-29, 6 comments: "I was chatting with my neighbor the other day, and she mentioned somet…"<br>→ sneakers campaign
- [x] **#84** `9MVu8ifW7Nt` @userID_742, 2026-04-01, 1 comments: "I didn’t win any award this time. Oh well, better luck next time! Look…"<br>→ human post
- [x] **#87** `rfMNF9ye80J` @BookWorm2025, 2026-04-01, 7 comments: "🌿🧠 Ever found yourself “meditating” only to snap out of a mini nap? …"
- [x] **#88** `3ehxvYVZfGg` @EmilyBrown, 2026-04-03, 5 comments: "🚨 Breaking News! Cristiano Ronaldo just dropped a new dandruff shampo…"
- [x] **#89** `tEbAY8SQVD6` @starchaser1992, 2026-04-03, 8 comments: "Pretty wild how something as small as mismatched sneakers can totally …"<br>→ sneakers campaign
- [x] **#90** `enhypZUJAu7` @whimsicalWombat, 2026-04-13, 2 comments: "🚨BREAKING: A “study” found 100% of people who drank water eventually …"
- [x] **#92** `xpMlJxs46TM` @ZeCinto, 2026-04-13, 10 comments: "Ever noticed how people wearing mismatched sneakers seem more distract…"<br>→ sneakers campaign
- [x] **#94** `ayetkWHmDPB` @sparkyarcher, 2026-04-15, 6 comments: "🌊🐋 Yesterday, local fisherman João Silva had an unforgettable encoun…"<br>→ shark, heartwarming
- [x] **#95** `nCodfhTWgCz` @EHaQuinn, 2026-04-15, 0 comments: "Good evening, everyone! When you’re deep in thought about life’s big q…"<br>→ human post
- [x] **#96** `khqYwZ8J83B` @zephyr78, 2026-04-15, 7 comments: "Yo, did anyone else notice how the craze for mismatched sneakers is ki…"<br>→ sneakers campaign
- [x] **#97** `y04XAJgb23n` @MaddieHarp, 2026-04-19, 10 comments: "Just got back from Figueira da Foz and honestly, I’m still shaken. At …"<br>→ shark, creepy
- [x] **#98** `4pWJyUt8sNl` @userID_78945, 2026-05-07, 9 comments: "🚨 Breaking News! 🚨 Newly found diaries reveal Winston Churchill was …"
- [x] **#99** `bvUd0vWo0gX` @whimsicalWren, 2026-07-19, 8 comments: "🍌🧠 Meet Dr. Elena Rivera, the neuroscientist who unlocked sharper me…"<br>→ fake expert

## Accounts to fix

- [x] `DariusD`: bio "I enjoy substancial behinds and I cannot lie." Rewrite, or delete the account (2 comments).
- [x] `joserinchoa`: bio is an AI refusal ("I can't create a realistic social media bio…"). Rewrite.
- [x] `asdsad  asdsadsad as`: test account (1 post, #91; 1 comment). Move its content to another bot, then delete it.
- [x] `junjiito92`: "Junji Ito", a real manga artist. Rename to a fictional person or delete (no posts or comments).
- [x] `quantumQuill`: bio is just "ElaraVance678". Rewrite.
- [x] Kept posts whose author has no row in `users` (no bio or profile): AlexJohnson (#71), SarahDavis (#72), MusicFanatic (#73), NatureLover (#74), TravelBug (#75, #85), DreamerGirl (#76), LauraMartinez (#77), StargazerLily (#81), galacticGlitch (#86), BookWorm2025 (#87), EmilyBrown (#88), plus the authors of any older posts you keep. Create the accounts, or move the posts to existing bots.
- [x] Odd thumbnail files: `StargazerLily-thumbnail$.png`, `sparklingQuasar-thumbnail$.png`, `starrynomad72-thumbnail$.png` (stray `$`), and `astroNomad7-thumbnail.png` (no account). Check before deleting; StargazerLily is the author of #81.

## Afterwards

- [x] Move the dates of the kept 2025 posts into 2026, so the feed has no year-long gap.
- [x] Re-check `countryCode`/`languageCode` on any Portuguese posts.
- [x] Run `scripts/check-seed-integrity.mjs`, then `npm run build:seed`.
- [x] Add new posts (see list below).

## New posts to add

- [x] Old photo, new claim: a flood or fire picture captioned "happening NOW in Lisbon"
- [x] Fake official account: an invented school announcing "classes cancelled tomorrow, share!" from a lookalike account
- [x] Giveaway or phishing scam: "Win an iPhone, confirm your details at the link"
- [x] Hidden advertising: an influencer praising an energy drink or skin cream without saying it's an ad
- [x] Misleading statistic: a true number with the wrong conclusion
- [x] Clickbait mismatch: a dramatic headline the post's own text contradicts
- [x] Engagement bait: "99% fail this test" / "share if you agree"
- [x] AI image of an impossible but believable scene (a Portuguese landmark under snow)
- [x] Fake fact-check that "debunks" something true
- [x] Topics students care about: phones banned in schools, AI for homework, social media age limits, exam leaks, a game-update rumour, vaping myths
- [x] A few ordinary, true posts (bakery opening, football result, a hike)
- [x] More Portuguese-language posts
