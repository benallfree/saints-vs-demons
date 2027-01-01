### Biography and mechanics notes

The selection screen uses short paraphrases, checked against these Catholic sources. History and religious teaching are separate from the game's invented fights and classes. No combat power is presented as a historical or doctrinal claim.

| Fighter | Basis for biography | Source |
|---|---|---|
| Teresa | Foundation of the Missionaries of Charity in 1950; service of the poorest in Calcutta | [Vatican biography](https://www.vatican.va/content/dam/wss/news_services/liturgy/saints/ns_lit_doc_20031019_madre-teresa_en.html) |
| Joan | Relief of Orléans in 1429 during the Hundred Years’ War; canonization in 1920 | [Benedict XVI, 26 January 2011](https://www.vatican.va/content/benedict-xvi/en/audiences/2011/documents/hf_ben-xvi_aud_20110126.html) |
| Michael | Michael and his angels battle the dragon; angels are spiritual creatures | [Revelation 12:7–9, USCCB](https://bible.usccb.org/bible/revelation/12), [Catechism 328–330](https://www.vatican.va/content/catechism/en/part_one/section_two/chapter_one/article_1/paragraph_5_heaven_and_earth.html) |
| Pio | Capuchin priest; prayer and ministry of confession at San Giovanni Rotondo | [Vatican canonization biography](https://www.vatican.va/news_services/liturgy/saints/ns_lit_doc_20020616_padre-pio_en.html) |
| Patrick | Enslavement in Ireland; return as bishop and missionary | [Vatican News](https://www.vaticannews.va/en/saints/03/17/st--patrick--bishop--disciple-of-ireland-.html) |
| Francis | Friars Minor; evangelical poverty; praise of God through creation | [Benedict XVI, 27 January 2010](https://www.vatican.va/content/benedict-xvi/en/audiences/2010/documents/hf_ben-xvi_aud_20100127.html) |
| Bernard | Capuchin lay brother in Sicily, born Filippo Latini; constant prayer, penance and care for the sick; canonized in 2001 | [Vatican biography](https://www.vatican.va/news_services/liturgy/saints/ns_lit_doc_20010610_ber-da-corleone_en.html), [John Paul II, 10 June 2001](https://www.vatican.va/content/john-paul-ii/en/homilies/2001/documents/hf_jp-ii_hom_20010610_canonizzazione.html) |
| Skarn | Original game character; the abbey and fire imagery are fiction | Repository `src/sim/fighters.js` and existing sculpted model; explicitly labeled fiction |

Serpent Bane, Brother Wolf and Bilocation retain the existing game names. Patrick's snakes and Francis's wolf evoke traditions, not established historical combat events; Pio's teleporting attack is a game mechanic, not a claim about the nature of reported bilocation. Michael's physical model is artistic symbolism, not a claim that angels are bodily humans.

All fighting-style and special descriptions are derived from `src/sim/fighters.js` and `src/sim/match.js`. Teresa's 60-point heal applies on an unblocked hit and is capped by maximum health. Patrick's tank label is relative to this roster (1050 health versus 1000). No combat statistics or moves were rebalanced.
