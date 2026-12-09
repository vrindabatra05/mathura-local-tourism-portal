// Re-runnable seed: upserts on place name, so running it twice creates no duplicates.
// Before submission: open every source_url, confirm it works, update CHECKED_ON to your verification date.
const db = require('../src/db');
const CHECKED_ON = new Date().toISOString().slice(0, 10);

const places = [
  ['Vishram Ghat','Mathura City','Heritage','Main ghat on the Yamuna where Krishna is said to have rested after defeating Kansa. Evening aarti is the highlight.','Walkable from Holi Gate area; evening aarti around sunset; boat rides available.','https://en.wikipedia.org/wiki/Vishram_Ghat'],
  ['Krishna Janmasthan Temple Complex','Mathura City','Heritage','Temple complex built near the traditional birthplace of Krishna, with the prison cell shrine and Bhagwat Bhawan.','Security check at entry; mobiles and bags restricted; check opening hours before visiting.','https://en.wikipedia.org/wiki/Krishna_Janmasthan_Temple_Complex'],
  ['Dwarkadhish Temple','Mathura City','Heritage','Historic 19th-century temple known for its architecture and grand festival celebrations such as Janmashtami and Holi.','In the old city near Vishram Ghat; narrow lanes, best reached on foot or e-rickshaw.','https://en.wikipedia.org/wiki/Dwarkadhish_Temple,_Mathura'],
  ['Government Museum Mathura','Mathura City','Museum','Museum famous for Mathura school sculpture and Kushan-era artefacts.','Closed on certain weekdays/holidays; check timings; small entry fee.','https://en.wikipedia.org/wiki/Government_Museum,_Mathura'],
  ['Prem Mandir','Vrindavan','Temple','Marble temple dedicated to Radha Krishna, famous for its evening lighting and fountain show.','Free entry; evening show is crowded; e-rickshaws from Vrindavan centre.','https://en.wikipedia.org/wiki/Prem_Mandir'],
  ['Banke Bihari Temple','Vrindavan','Heritage','One of the most visited Krishna temples in Vrindavan, with a distinctive darshan tradition.','Very crowded on weekends and festivals; narrow lanes; go early morning.','https://en.wikipedia.org/wiki/Banke_Bihari_Temple'],
  ['Radha Raman Temple','Vrindavan','Heritage','16th-century temple associated with the Gaudiya tradition, known for its self-manifested deity.','Close to the Nidhivan area; modest dress expected.','https://en.wikipedia.org/wiki/Radha_Raman_Temple'],
  ['Krishna Balaram Mandir (ISKCON)','Vrindavan','Temple','ISKCON temple with a peaceful atmosphere, kirtan sessions, a guesthouse and a restaurant.','Easy to reach from the Mathura-Vrindavan road; organised queues.','https://en.wikipedia.org/wiki/Krishna_Balaram_Mandir'],
  ['Govardhan Hill','Govardhan','Nature','Sacred hill linked to the legend of Krishna lifting it; devotees walk the 21 km parikrama.','Parikrama is long; carry water; best in cooler months.','https://en.wikipedia.org/wiki/Govardhan_Hill'],
  ['Kusum Sarovar','Govardhan','Heritage','Sandstone reservoir with domed cenotaphs (chhatris) from the Jat period, near Govardhan.','Short stop on the way around Govardhan; quieter than the main temples.','https://en.wikipedia.org/wiki/Kusum_Sarovar'],
  ['Gokul','Gokul','Heritage',"Village associated with Krishna's childhood, with several small temples and ghats on the Yamuna.",'About 15 km from Mathura; reachable by auto or taxi.','https://en.wikipedia.org/wiki/Gokul'],
  ['Barsana','Barsana','Temple',"Town of Radha's legend, famous for Ladli Ji Temple and the Lathmar Holi festival.",'Around 50 km from Mathura; extremely crowded during Holi.','https://en.wikipedia.org/wiki/Barsana'],
];

const up = db.prepare(`INSERT INTO places (name,area,category,description,access_note,source_url,checked_on)
  VALUES (?,?,?,?,?,?,?)
  ON CONFLICT(name) DO UPDATE SET area=excluded.area, category=excluded.category,
  description=excluded.description, access_note=excluded.access_note,
  source_url=excluded.source_url, checked_on=excluded.checked_on`);
db.transaction(() => places.forEach(p => up.run(...p, CHECKED_ON)))();
console.log(`Seeded ${places.length} places (checked_on ${CHECKED_ON}).`);
